import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { Kit } from './components/Kit';
import { initTheme } from './theme';
import { initThemeColors } from './hooks/useThemeColors';
import { initGlass } from './hooks/useGlass';

// If the bundle fails before React paints — a module-eval error, a rejected
// promise during boot — the window would otherwise sit blank with nothing to go
// on. Render whatever went wrong into the (still empty) root instead. Once the
// app has mounted, a later error must NOT wipe a working UI, so this only fires
// while #root is still empty.
function reportFatal(message: string) {
  const root = document.getElementById('root');
  if (!root || root.childElementCount > 0) return;
  root.innerHTML = '';
  const pre = document.createElement('pre');
  pre.style.cssText = "margin:0;padding:24px;background:#191919;color:#f0efed;font:12px/1.6 'Geist Mono',monospace;white-space:pre-wrap;word-break:break-word";
  pre.textContent = `lup failed to start:\n\n${message}`;
  root.appendChild(pre);
}
window.addEventListener('error', (e) => {
  const err = e.error as Error | undefined;
  reportFatal(`${e.message}${err?.stack ? `\n\n${err.stack}` : ''}`);
});
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason as { stack?: string; message?: string } | undefined;
  reportFatal(`unhandled rejection: ${r?.stack ?? r?.message ?? String(e.reason)}`);
});

// Restore the saved theme, its colour overrides, and the glass look before first
// paint so none of them flash.
initTheme();
initThemeColors();
initGlass();

// `?kit=1` opens the dev-only primitive gallery instead of the app.
const kit = import.meta.env.DEV && new URLSearchParams(window.location.search).has('kit');

createRoot(document.getElementById('root')!).render(<StrictMode>{kit ? <Kit /> : <App />}</StrictMode>);
