import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Copy, FileText, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Markdown } from '../ui/Markdown';
import { StreamIndicator } from '../ui/StreamIndicator';
import { IconButton } from '../ui/Button';
import { Bubble } from '../ui/Bubble';
import { ResultCard } from './cards/Cards';
import { WidgetFrame } from './WidgetFrame';
import { useWidgets } from '../../hooks/useWidgets';
import { splitParts } from '../../widgets';
import { toast } from '../../hooks/useToast';
import { fadeUp } from '../../motion';
import type { Attachment, ChatStep } from '../../types';

// One message shape for both chat surfaces. Your own turn is a filled bubble; the
// agent's prose is quiet — the content plane, unboxed — so the two read apart
// without a second colour. An assistant reply can carry a good/bad signal that
// feed the agent's memory.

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

export function MessageBubble({ role, content, attachments, streaming, steps, meta, agentId, onPrompt, onRate }: {
  role: 'user' | 'assistant';
  content: string;
  attachments?: Attachment[];
  streaming?: boolean;
  steps?: ChatStep[];
  meta?: string;
  // The agent the reply belongs to — used to pin a widget to that chat's canvas.
  agentId?: string;
  // A widget calling sendPrompt() continues the conversation as if the user typed.
  onPrompt?: (text: string) => void;
  onRate?: (signal: 'up' | 'down') => void;
}) {
  const mine = role === 'user';
  const [rated, setRated] = useState<'up' | 'down' | null>(null);
  // The reply's parts (text + widgets). Derived from content; a text-only reply
  // yields a single text part.
  const parts = useMemo(() => (content ? splitParts(content) : []), [content]);
  const liveEnabled = useWidgets((s) => s.liveEnabled);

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

  if (mine) {
    return (
      <motion.div variants={fadeUp} initial="hidden" animate="show" className="group flex justify-end">
        <div className="flex min-w-0 max-w-[80%] flex-col items-end">
          <Bubble variant="user" tail>
            <Attachments items={attachments ?? []} align="end" />
            {meta && <span className="mb-1 block font-mono text-[10px] text-muted">{meta}</span>}
            {content}
          </Bubble>
          {actions}
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div variants={fadeUp} initial="hidden" animate="show" className="group flex justify-start">
      <div className="flex min-w-0 max-w-[82%] flex-col items-start">
        <Bubble variant="assistant" tail>
          <div aria-live={streaming ? 'polite' : undefined} className="min-w-0 break-words text-foreground">
            {meta && <span className="mb-1 block font-mono text-[10px] text-muted">{meta}</span>}
            <Attachments items={attachments ?? []} />
            {content.trim() || streaming ? (
              <>
                {parts.map((p, i) => p.type === 'text'
                  ? <Markdown key={i}>{p.text}</Markdown>
                  : (
                    <WidgetFrame
                      key={i}
                      html={p.html}
                      title={p.title}
                      live={liveEnabled}
                      onPrompt={onPrompt}
                      onPin={() => { if (agentId) useWidgets.getState().pin(agentId, { title: p.title, html: p.html }); }}
                    />
                  ))}
                {streaming && (content
                  ? <span className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-foreground/50 align-middle" />
                  : <StreamIndicator streaming steps={steps} />)}
              </>
            ) : <span className="text-muted">{EMPTY_REPLY}</span>}
          </div>
        </Bubble>
        {actions}
      </div>
    </motion.div>
  );
}
