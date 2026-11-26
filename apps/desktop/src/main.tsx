// Bootstrap only (project.md §9.3).
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerAppCommands } from './app/commands/command-source';
import { applyBootPreferences } from './app/bootstrap';
import { DEFAULT_LOCALE, initI18n } from './i18n/i18n';
import { App } from './app/app';
import { AppErrorBoundary } from './app/error-boundary';
import { loadPreferences } from './services/preferences';
import { startupProjectPath } from './services/files';
import { openProjectPath } from './services/document-io';
import { logger } from './services/logger';
import './styles.css';

function renderApp(): void {
  const container = document.getElementById('root');
  if (!container) {
    throw new Error('Bootstrap failed: #root container missing from index.html');
  }
  registerAppCommands();
  createRoot(container).render(
    <StrictMode>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </StrictMode>,
  );
}

/**
 * Preferences are startup configuration: hydrating them in a React effect made
 * the first paint flash English/LTR and allowed a late backend reply to
 * overwrite a language/theme change made while loading. Apply them first.
 */
async function bootstrap(): Promise<void> {
  const started = Date.now();
  const prefs = await loadPreferences();
  applyBootPreferences(prefs);
  try {
    await initI18n(prefs.locale);
  } catch (error: unknown) {
    logger.error('translation initialisation failed; using the default locale', error);
    await initI18n(DEFAULT_LOCALE);
  }
  logger.info(`preferences hydrated in ${Date.now() - started}ms`);
  await openStartupProject();
  renderApp();
}

/** File-association launch: open the .bayan path passed by the OS before paint. */
async function openStartupProject(): Promise<void> {
  const result = await startupProjectPath();
  if (!result.ok || !result.value) return;
  const opened = await openProjectPath(result.value);
  if (!opened) logger.warn(`could not open startup project: ${result.value}`);
}

void bootstrap().catch((error: unknown) => {
  logger.error('application bootstrap failed', error);
  const container = document.getElementById('root');
  if (!container) return;
  const message = document.createElement('p');
  message.setAttribute('role', 'alert');
  message.textContent = 'Bayan Design could not start. Please restart the application.';
  container.replaceChildren(message);
});
