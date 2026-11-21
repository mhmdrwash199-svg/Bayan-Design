import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { TooltipProvider, applyTheme } from '@bayan/ui-kit';
import { useUiStore } from '../stores/ui-store';
import { useDocStore } from '../stores/doc-store';
import { MenuBar } from '../features/menu-bar/menu-bar';
import { Toolbar } from '../features/toolbar/toolbar';
import { CanvasView } from '../features/canvas-view/canvas-view';
import { LayersPanel } from '../features/layers/layers-panel';
import { InspectorPanel } from '../features/inspector/inspector-panel';
import { PagesPanel } from '../features/pages-panel/pages-panel';
import { StatusBar } from '../features/status-bar/status-bar';
import { DevOverlay } from '../features/dev-tools/dev-overlay';
import { SettingsDialog } from '../features/settings/settings-dialog';
import { CommandPalette } from '../features/command-palette/command-palette';
import { attachGlobalShortcuts } from './commands/global-shortcuts';
import { loadPreferences } from '../services/preferences';
import { runAutosave } from '../services/document-io';
import { logger } from '../services/logger';

function useAppLifecycle(): void {
  const { i18n } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const locale = useUiStore((s) => s.locale);
  const hydrate = useUiStore((s) => s.hydrate);
  const revision = useDocStore((s) => s.revision);

  useEffect(() => {
    const started = Date.now();
    void loadPreferences().then((prefs) => {
      hydrate(prefs);
      applyTheme(prefs.theme);
      void i18n.changeLanguage(prefs.locale);
      logger.info(`preferences hydrated in ${Date.now() - started}ms`);
    });
  }, [hydrate, i18n]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [locale, i18n]);

  useEffect(() => attachGlobalShortcuts(), []);

  useEffect(() => {
    if (revision === 0) return;
    useUiStore.getState().setSaveStatus('unsaved');
    const timer = window.setTimeout(() => {
      useUiStore.getState().setSaveStatus('saving');
      void runAutosave(useDocStore.getState().bundle).then(() => {
        useUiStore.getState().setSaveStatus('saved');
      });
    }, 1_500);
    return () => window.clearTimeout(timer);
  }, [revision]);
}

function FloatingChrome() {
  const toolbarDock = useUiStore((s) => s.toolbarDock);
  const layersCollapsed = useUiStore((s) => s.layersCollapsed);
  const pagesCollapsed = useUiStore((s) => s.pagesCollapsed);
  const showSideDrawer = !layersCollapsed || !pagesCollapsed;

  return (
    <>
      <div className="pointer-events-none fixed start-3 top-3 z-[var(--z-panels)]">
        <MenuBar />
      </div>
      <div
        className={`pointer-events-none fixed inset-x-0 z-[var(--z-toolbar)] flex justify-center px-16 ${
          toolbarDock === 'top' ? 'top-3' : 'bottom-14'
        }`}
      >
        <Toolbar />
      </div>
      <div className="pointer-events-none fixed start-3 top-16 z-[var(--z-panels)]">
        <InspectorPanel />
      </div>
      {showSideDrawer ? (
        <aside className="pointer-events-auto fixed end-3 top-16 z-[var(--z-panels)] flex max-h-[calc(100vh-140px)] w-[var(--panel-layers-width)] flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)]">
          <LayersPanel />
          <PagesPanel />
        </aside>
      ) : null}
    </>
  );
}

/** Excalidraw-inspired Full-Bleed Infinite Canvas Shell. */
export function App() {
  useAppLifecycle();
  return (
    <TooltipProvider>
      <div className="relative h-screen w-screen overflow-hidden bg-app text-[var(--text-primary)]">
        <main className="relative h-full w-full">
          <CanvasView />
          <DevOverlay />
        </main>
        <FloatingChrome />
        <StatusBar />
        <SettingsDialog />
        <CommandPalette />
      </div>
    </TooltipProvider>
  );
}
