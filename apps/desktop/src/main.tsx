// Bootstrap only (project.md §9.3).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerAppCommands } from './app/commands/command-source';
import { initI18n } from './i18n/i18n';
import { App } from './app/app';
import { AppErrorBoundary } from './app/error-boundary';
import './styles.css';

const container = document.getElementById('root');
if (!container) {
  throw new Error('Bootstrap failed: #root container missing from index.html');
}

registerAppCommands();
void initI18n().then(() => {
  createRoot(container).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>,
  );
});
