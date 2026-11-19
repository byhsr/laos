import { useEffect, useRef, useState } from 'react';
import { ArrowUp, AudioLines, FileText, Mic, Paperclip, Pause, Plus, Square, Trash2, X } from 'lucide-react';
import { IconButton } from '../ui/Button';
import { ContextMenu } from '../ui/ContextMenu';
import { Popover } from '../ui/PopoverPanel';
import { CommandRows, type PaletteItem } from '../summon/CommandRows';
import { ComposerSettings } from './ComposerSettings';
import { resetMicrophonePermission } from '../../runtime';
import { matchCommands, useCommands } from '../../commands';
import type { Attachment, Reasoning } from '../../types';

// The chat composer, shared by the lead agent and every agent window so the two
// can't drift. It floats over the message log as a material pill rather than
// taking an in-flow row, and grows with its content up to a cap.
//
// One action button morphs with state: a mic when there's nothing to send, the
// send arrow when there is, and a stop while a turn is running. The "+" holds
// every per-turn setting (model, reasoning); media can be dropped, pasted, or
// picked with the clip and rides with the turn.
const MAX_FILES = 4;
const MAX_BYTES = 6 * 1024 * 1024;
// A voice note is larger per second than a screenshot, so audio gets its own cap
// (matching the backend's transcriber limit).
const AUDIO_MAX_BYTES = 25 * 1024 * 1024;

function limitFor(mime: string): number { return mime.startsWith('audio/') ? AUDIO_MAX_BYTES : MAX_BYTES; }

// Reads a dropped, pasted or chosen file into the shape the backend wants: base64
// without the `data:` prefix. Returns null when it is too big to send.
function readAttachment(file: File): Promise<Attachment | null> {
  return new Promise((resolve) => {
    if (file.size > limitFor(file.type)) { resolve(null); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result ?? '');
      const comma = url.indexOf(',');
      if (comma < 0) { resolve(null); return; }
      const meta = url.slice(5, url.indexOf(';') > 0 ? url.indexOf(';') : comma);
      const mime = meta && !meta.startsWith(';') ? meta : (file.type || 'application/octet-stream');
      resolve({ name: file.name || 'pasted-image', mime, data: url.slice(comma + 1) });
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

export function ChatComposer({ placeholder, busy, modelId, reasoning, onSend, onModelChange, onReasoningChange, onCancel }: {
  placeholder: string;
  busy: boolean;
  modelId: string;
  reasoning: Reasoning;
  onSend: (text: string, attachments: Attachment[]) => void | Promise<void>;
  onModelChange: (modelId: string) => void;
  onReasoningChange: (reasoning: Reasoning) => void;
  onCancel?: (action: 'pause' | 'delete') => void;
}) {
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | undefined>(undefined);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  // The `+` action menu, and the inline `/` command menu.
  const [actionsOpen, setActionsOpen] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const actionsAnchor = useRef<HTMLButtonElement>(null);
  const ctx = useCommands();

  // Auto-grow to the content, capped so a long message scrolls instead.
  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    setSlashIndex(0);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
  };

  // Anything that couldn't be read is named in the notice rather than silently
  // ignored — a drop that does nothing is the worst outcome.
  const addFiles = async (list: File[]) => {
    if (list.length === 0) return;
    const room = MAX_FILES - files.length;
    if (room <= 0) { setNotice(`up to ${MAX_FILES} files per message`); return; }
    const considered = list.slice(0, room);
    const read = (await Promise.all(considered.map(readAttachment))).filter((a): a is Attachment => a !== null);
    const skipped = considered.length - read.length;
    if (read.length > 0) setFiles((prev) => [...prev, ...read]);
    setNotice(skipped > 0 ? `${skipped} file${skipped === 1 ? '' : 's'} skipped — too large` : undefined);
  };

  // Asks for the microphone. The webview remembers a denied permission per
  // origin, so a refusal is cleared once (restoring the prompt) and retried; a
  // second refusal is reported instead of leaving the button dead.
  const openMicrophone = async (): Promise<MediaStream | null> => {
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      if ((e as DOMException)?.name !== 'NotAllowedError') { setNotice('microphone unavailable'); return null; }
      await resetMicrophonePermission();
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        setNotice('microphone blocked — allow it in Windows Settings → Privacy → Microphone');
        return null;
      }
    }
  };

  // A voice note is captured with MediaRecorder and attached like any file, so it
  // flows through the same transcription path. The mic is released on unmount.
  const startRecording = async () => {
    if (busy || files.length >= MAX_FILES) return;
    const stream = await openMicrophone();
    if (!stream) return;
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      if (blob.size > 0) void addFiles([new File([blob], 'voice-note.webm', { type: blob.type })]);
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  };

  // Release the microphone if the composer goes away mid-recording.
  useEffect(() => () => {
    const rec = recorderRef.current;
    if (rec) { rec.onstop = null; rec.stop(); }
  }, []);

  const submit = async () => {
    const text = input.trim();
    if (busy || (!text && files.length === 0)) return;
    const sending = files;
    setInput(''); setFiles([]); setNotice(undefined);
    if (ref.current) ref.current.style.height = 'auto';
    await onSend(text, sending);
  };

  const canSend = !busy && (input.trim().length > 0 || files.length > 0);
  const hint = recording ? 'recording — press stop to attach' : (notice ?? (dragging ? 'drop to attach' : ''));

  // The inline `/` command menu: opens while the draft is a `/word`, filters the
  // shared registry, and runs the picked command.
  const slashItems: PaletteItem[] = input.startsWith('/')
    ? matchCommands(input).map((c) => ({
        id: c.id, label: c.label, hint: c.hint,
        run: () => { setInput(''); if (ref.current) ref.current.style.height = 'auto'; if (ctx) c.run(ctx); },
      }))
    : [];
  const slashOpen = input.startsWith('/') && slashItems.length > 0;

  // The `+` menu: attach first (it must open this composer's file picker), then
  // the shared commands as destinations.
  const actionItems: PaletteItem[] = [
    { id: 'attach', label: 'attach', hint: 'add a file to this turn', icon: <Paperclip size={13} />, run: () => fileRef.current?.click() },
    ...matchCommands('').filter((c) => c.id !== 'attach').map((c) => ({
      id: c.id, label: c.label, hint: c.hint, run: () => { if (ctx) c.run(ctx); },
    })),
  ];

  // The one action button. Busy → stop (with pause/delete), recording → stop
  // recording, something to send → send, otherwise a mic.
  const action = busy && onCancel ? (
    <ContextMenu
      title="cancel request"
      trigger={<Square size={14} />}
      triggerClassName="control icon-btn accent-chat h-9 w-9"
      items={[
        { key: 'pause', label: 'pause', icon: <Pause size={13} />, onSelect: () => onCancel?.('pause') },
        { key: 'delete', label: 'delete', icon: <Trash2 size={13} />, danger: true, dividerBefore: true, onSelect: () => onCancel?.('delete') },
      ]}
    />
  ) : recording ? (
    <IconButton label="stop recording" className="accent-chat h-9 w-9" onClick={stopRecording}><Square size={14} /></IconButton>
  ) : canSend ? (
    <IconButton label="send" className="accent-chat h-9 w-9" onClick={submit}><ArrowUp size={16} /></IconButton>
  ) : (
    <IconButton label="record a voice note" className="h-9 w-9" onClick={() => void startRecording()}><Mic size={15} /></IconButton>
  );

  return (
    <div
      className="absolute right-0 bottom-0 left-0 z-30 px-3 pb-3 pt-6"
      onDragOver={(e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const dropped = Array.from(e.dataTransfer?.files ?? []);
        if (dropped.length) void addFiles(dropped);
      }}
    >
      <div className="mx-auto w-full max-w-[var(--chat-max)]">
        <div className="relative">
          {slashOpen && (
            <div className="material-strong anim-pop absolute inset-x-0 bottom-full z-40 mb-2 overflow-hidden rounded-2xl border border-border shadow-soft">
              <CommandRows items={slashItems} active={slashIndex} onRun={(it) => it.run()} onHover={setSlashIndex} />
            </div>
          )}
        </div>
        <div className={`material-strong flex flex-col rounded-2xl border shadow-soft transition-colors ${dragging ? 'border-dashed border-foreground/60' : 'border-border focus-within:border-foreground/30'}`}>
          <input
            ref={fileRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => { const chosen = Array.from(e.target.files ?? []); e.target.value = ''; void addFiles(chosen); }}
          />

          {files.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-3 pt-3">
              {files.map((f, i) => (
                <span key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-full border border-border bg-background py-1 pr-2 pl-1 font-mono text-[10px] text-muted">
                  {f.mime.startsWith('image/')
                    ? <img src={`data:${f.mime};base64,${f.data}`} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
                    : f.mime.startsWith('audio/')
                      ? <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface"><AudioLines size={12} /></span>
                      : <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface"><FileText size={12} /></span>}
                  <span className="max-w-[150px] truncate">{f.name}</span>
                  <button
                    type="button"
                    aria-label={`remove ${f.name}`}
                    className="focus-ring cursor-pointer rounded-full border-0 bg-transparent p-0 text-muted hover:text-foreground"
                    onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}

          <textarea
            ref={ref}
            rows={1}
            value={input}
            onChange={onChange}
            onPaste={(e) => {
              // Pasted images (a screenshot straight from the clipboard) arrive as
              // files, not text; take them here instead of dumping a path.
              const pasted = Array.from(e.clipboardData?.items ?? [])
                .filter((i) => i.kind === 'file')
                .map((i) => i.getAsFile())
                .filter((f): f is File => f !== null);
              if (pasted.length) { e.preventDefault(); void addFiles(pasted); }
            }}
            onKeyDown={(e) => {
              // The `/` menu owns the arrows, Enter/Tab and Escape while it is up.
              if (slashOpen) {
                if (e.key === 'ArrowDown') { e.preventDefault(); setSlashIndex((i) => Math.min(i + 1, slashItems.length - 1)); return; }
                if (e.key === 'ArrowUp') { e.preventDefault(); setSlashIndex((i) => Math.max(i - 1, 0)); return; }
                if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); slashItems[slashIndex]?.run(); return; }
                if (e.key === 'Escape') { e.preventDefault(); setInput(''); return; }
              }
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(); }
            }}
            placeholder={placeholder}
            className="max-h-[160px] min-h-[42px] w-full resize-none border-0 bg-transparent px-3.5 pt-3 pb-1 text-[14px] leading-relaxed text-foreground outline-none placeholder:text-muted/60"
          />

          <div className="flex items-center justify-between gap-2 px-2 pt-1 pb-2">
            <div className="flex min-w-0 items-center gap-1">
              <button
                ref={actionsAnchor}
                type="button"
                aria-label="add"
                aria-haspopup="menu"
                aria-expanded={actionsOpen}
                onClick={() => setActionsOpen((v) => !v)}
                className={`focus-ring grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border transition-colors ${actionsOpen ? 'border-border bg-background text-foreground' : 'border-transparent text-muted hover:bg-background hover:text-foreground'}`}
              >
                <Plus size={16} />
              </button>
              <Popover open={actionsOpen} anchor={actionsAnchor} onClose={() => setActionsOpen(false)} minWidth={240}>
                <CommandRows items={actionItems} active={-1} onRun={(it) => { setActionsOpen(false); it.run(); }} onHover={() => {}} />
              </Popover>
              <ComposerSettings modelId={modelId} reasoning={reasoning} onModelChange={onModelChange} onReasoningChange={onReasoningChange} />
              <span className="truncate px-1 font-mono text-[10px] text-muted">{hint}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">{action}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
