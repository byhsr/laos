import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { Kit } from './components/Kit';
import { initTheme } from './theme';
import { initThemeColors } from './hooks/useThemeColors';
import { initGlass } from './hooks/useGlass';

// Restore the saved theme, its colour overrides, and the glass look before first
// paint so none of them flash.
initTheme();
initThemeColors();
initGlass();

// `?kit=1` opens the dev-only primitive gallery instead of the app.
const kit = import.meta.env.DEV && new URLSearchParams(window.location.search).has('kit');

createRoot(document.getElementById('root')!).render(<StrictMode>{kit ? <Kit /> : <App />}</StrictMode>);

