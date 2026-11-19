import { useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { BookmarkPlus, Copy, FileText, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Markdown } from '../ui/Markdown';
import { StreamIndicator } from '../ui/StreamIndicator';
import { IconButton } from '../ui/Button';
import { Bubble } from '../ui/Bubble';
import { ResultCard } from './cards/Cards';
import { toast } from '../../hooks/useToast';
import { fadeUp } from '../../motion';
import type { Attachment, ChatStep } from '../../types';

// One message shape for both chat surfaces. Your own turn is a filled bubble; the
// agent's prose is quiet — the content plane, unboxed — so the two read apart
// without a second colour. An assistant reply can carry a good/bad signal that
// feeds the agent's memory.
const fmtMs = (ms: number) => (ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`);

// A turn that produced no text must never read as a blank bubble. Shared with the
// send paths so the stored entry isn't empty either.
export const EMPTY_REPLY = '(empty reply)';

// Attachments ride with the turn, shown as they were sent — images as the same
// picture back (a media card), everything else as a filename chip.
function Attachments({ items, align = 'start' }: { items: Attachment[]; align?: 'start' | 'end' }) {
  if (items.length === 0) return null;
  const images = items.filter((a) => a.mime.startsWith('image/'));
  const files = items.filter((a) => !a.mime.startsWith('image/'));
  return (
    <div className={`mb-1.5 flex flex-col gap-1.5 ${align === 'end' ? 'items-end' : 'items-start'}`}>
      {images.length > 0 && <ResultCard items={images} />}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {files.map((a, i) => (
            <span key={i} className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 font-mono text-[10px] text-muted">
              <FileText size={11} className="shrink-0" />{a.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function MessageBubble({ role, content, attachments, streaming, steps, meta, time, durationMs, ttftMs, onRate, onKeep }: {
  role: 'user' | 'assistant';
  content: string;
  attachments?: Attachment[];
  streaming?: boolean;
  steps?: ChatStep[];
  meta?: string;
  time?: string;
  durationMs?: number;
  ttftMs?: number;
  onRate?: (signal: 'up' | 'down') => void;
  onKeep?: () => void;
}) {
  const mine = role === 'user';
  const [rated, setRated] = useState<'up' | 'down' | null>(null);
  // Send time, and for a reply how long it took / how long to the first token.
  const timing = [time, durationMs != null ? fmtMs(durationMs) : '', ttftMs != null ? `${fmtMs(ttftMs)} first token` : '']
    .filter(Boolean).join(' · ');

  const rate = (signal: 'up' | 'down') => {
    if (rated) return;
    setRated(signal);
    onRate?.(signal);
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(content); toast('copied', 'success'); }
    catch { toast('could not copy', 'error'); }
  };

  const actions = !streaming && content ? (
    <div className={`mt-1 flex items-center gap-0.5 transition-opacity ${rated ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
      <IconButton label="copy" className="h-6 w-6" onClick={() => void copy()}><Copy size={11} /></IconButton>
      {!mine && onKeep && (
        <IconButton label="keep as artifact" className="h-6 w-6" onClick={onKeep}><BookmarkPlus size={11} /></IconButton>
      )}
      {!mine && onRate && (
        <>
          <IconButton label="good reply" className="h-6 w-6" disabled={rated !== null} onClick={() => rate('up')}>
            <ThumbsUp size={11} className={rated === 'up' ? 'text-foreground' : ''} />
          </IconButton>
          <IconButton label="bad reply" className="h-6 w-6" disabled={rated !== null} onClick={() => rate('down')}>
            <ThumbsDown size={11} className={rated === 'down' ? 'text-foreground' : ''} />
          </IconButton>
        </>
      )}
    </div>
  ) : null;

  const timingLine = !streaming && timing
    ? <span className={`mt-1 px-1 font-mono text-[9px] text-muted/70 ${mine ? 'text-right' : ''}`}>{timing}</span>
    : null;

  if (mine) {
    return (
      <motion.div variants={fadeUp} initial="hidden" animate="show" className="group flex justify-end">
        <div className="flex min-w-0 max-w-[80%] flex-col items-end">
          <Bubble variant="user" tail>
            <Attachments items={attachments ?? []} align="end" />
            {meta && <span className="mb-1 block font-mono text-[10px] text-muted">{meta}</span>}
            {content}
          </Bubble>
          {timingLine}
          {actions}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div variants={fadeUp} initial="hidden" animate="show" className="group flex justify-start">
      <div className="flex min-w-0 max-w-[80%] flex-col items-start">
        <div aria-live={streaming ? 'polite' : undefined} className="min-w-0 text-[13.5px] leading-[1.65] break-words text-foreground">
          {meta && <span className="mb-1 block font-mono text-[10px] text-muted">{meta}</span>}
          <Attachments items={attachments ?? []} />
          {content.trim() || streaming
            ? <Markdown>{content}</Markdown>
            : <span className="text-muted">{EMPTY_REPLY}</span>}
          {streaming && (content
            ? <span className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-foreground/50 align-middle" />
            : <StreamIndicator streaming steps={steps} />)}
        </div>
        {timingLine}
        {actions}
      </div>
    </motion.div>
  );
}
