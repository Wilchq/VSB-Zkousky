import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { requestPersistentStorage } from './lib/storage';
import { applyTheme, useThemeStore, watchSystemTheme } from './store/theme';
import './index.css';

applyTheme(useThemeStore.getState().theme);
watchSystemTheme();
void requestPersistentStorage();

const root = document.getElementById('root');
if (!root) throw new Error('Chybí element #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
