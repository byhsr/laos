import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Pin, PinOff } from 'lucide-react';
import { fadeUp } from '../../motion';

// Read the app's live colour tokens so a widget matches the theme. WebGL-ish: the
// iframe can't see our CSS variables, so we read real colours and hand them in.
function readTokens(): Record<string, string> {
  const cs = getComputedStyle(document.documentElement);
  const get = (n: string, fb: string) => cs.getPropertyValue(n).trim() || fb;
  return {
    '--bg': get('--color-background', '#191919'),
    '--surface': get('--color-surface', '#202020'),
    '--ink': get('--color-foreground', '#f0efed'),
    '--muted': get('--color-muted', '#8a8a8a'),
    '--ac': get('--color-accent', '#d7ff38'),
    '--border': get('--color-border', '#2a2a2a'),
  };
}

// A widget's HTML is wrapped with the theme tokens and a tiny bridge that reports
// its height, forwards sendPrompt()/pin() to the app, and accepts theme updates.
// The iframe is sandboxed with allow-scripts only: no same-origin, no network.
function dress(html: string, tokens: Record<string, string>): string {
  const vars = Object.entries(tokens).map(([k, v]) => `${k}:${v}`).join(';');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
:root{${vars}}
*{box-sizing:border-box}
html,body{margin:0;background:transparent;color:var(--ink);
  font-family:'Geist Mono',ui-monospace,SFMono-Regular,monospace;font-size:12px;line-height:1.5}
a{color:var(--ac)}
</style></head><body>${html}
<script>(function(){
  var root=document.documentElement;
  function post(m){try{parent.postMessage(m,'*')}catch(e){}}
  function fit(){post({type:'resize',height:Math.ceil(document.documentElement.scrollHeight)})}
  window.sendPrompt=function(t){post({type:'prompt',text:String(t)})};
  window.pin=function(){post({type:'pin'})};
  window.addEventListener('message',function(e){var d=e.data;if(d&&d.type==='theme'&&d.vars){for(var k in d.vars){root.style.setProperty(k,d.vars[k])}fit()}});
  if(window.ResizeObserver){try{new ResizeObserver(fit).observe(document.body)}catch(e){}}
  window.addEventListener('load',fit);setTimeout(fit,60);setTimeout(fit,300);
})();</script></body></html>`;
}

// A widget rendered from an agent reply — inline in the thread or pinned to the
// canvas. Chrome (title + pin) lives on the app side; the body is the sandbox.
export function WidgetFrame({ html, title, live, onPrompt, onPin }: {
  html: string;
  title?: string;
  live: boolean;
  onPrompt?: (text: string) => void;
  onPin?: () => void;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(180);
  const [pinned, setPinned] = useState(false);
  const [tokens, setTokens] = useState(readTokens);

  // Re-read the tokens whenever the theme attribute changes.
  useEffect(() => {
    const obs = new MutationObserver(() => setTokens(readTokens()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const srcDoc = useMemo(() => dress(html, tokens), [html, tokens]);

  // Bridge: same-origin is off, so only messages whose source is this iframe count.
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      const d = e.data as { type?: string; height?: number; text?: string } | null;
      if (!d || typeof d.type !== 'string') return;
      if (d.type === 'resize' && typeof d.height === 'number') setHeight(Math.max(80, Math.min(1200, d.height)));
      else if (d.type === 'prompt' && typeof d.text === 'string') onPrompt?.(d.text);
      else if (d.type === 'pin') { setPinned(true); onPin?.(); }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [onPrompt, onPin]);

  // Push a theme change into the live frame.
  useEffect(() => {
    ref.current?.contentWindow?.postMessage({ type: 'theme', vars: tokens }, '*');
  }, [tokens]);

  // Live widgets off → fall back to plain code, never a live frame.
  if (!live) {
    return (
      <pre className="my-2 overflow-x-auto rounded-lg border border-border bg-background p-3 font-mono text-[11px] text-muted">
        {html}
      </pre>
    );
  }

  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="show"
      className="my-2 overflow-hidden rounded-xl border border-border bg-surface"
    >
      <div className="flex items-center gap-2 border-b border-border px-2.5 py-1">
        <span className="font-mono text-[9px] tracking-wider text-muted uppercase">widget</span>
        {title && <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-foreground">{title}</span>}
        {!title && <span className="min-w-0 flex-1" />}
        <button
          type="button"
          aria-label={pinned ? 'pinned' : 'pin to canvas'}
          onClick={() => { setPinned((p) => !p); if (!pinned) onPin?.(); }}
          className="focus-ring grid h-5 w-5 cursor-pointer place-items-center rounded border-0 bg-transparent p-0 text-muted/70 transition-colors hover:text-foreground"
        >
          {pinned ? <PinOff size={11} /> : <Pin size={11} />}
        </button>
      </div>
      <iframe
        ref={ref}
        title={title ?? 'widget'}
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        style={{ width: '100%', height, border: 0, display: 'block', background: 'transparent' }}
      />
    </motion.div>
  );
}
