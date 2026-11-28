import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { runContentSync } from './components/actions';
import { captureInstallPrompt } from './components/install';
import { requestPersistentStorage } from './lib/storage';
import { useSettingsStore } from './store/settings';
import { applyTheme, watchSystemTheme } from './store/theme';
import './index.css';

captureInstallPrompt();
applyTheme(useSettingsStore.getState().settings.theme);
watchSystemTheme(() => useSettingsStore.getState().settings.theme);
void useSettingsStore.getState().load().then(() => runContentSync());
void requestPersistentStorage();

const root = document.getElementById('root');
if (!root) throw new Error('Chybí element #root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
