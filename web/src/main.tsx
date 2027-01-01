import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyTheme, loadTheme } from './app/settings';
import './index.css';

// Before the first paint, so that no page is drawn in the colours of another theme.
applyTheme(loadTheme());

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
