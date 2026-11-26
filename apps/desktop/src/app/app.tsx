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
import { ProjectsDialog } from '../features/projects/projects-dialog';
import { StartScreen } from '../features/start-screen/start-screen';
import { ExportDialog } from '../features/export/export-dialog';
import { Toaster } from '../features/toasts/toaster';
import { UpdateWatcher } from '../features/updates/update-watcher';
import { attachGlobalShortcuts } from './commands/global-shortcuts';
import { runAutosave } from '../services/document-io';
import { hasProjectContent, saveProjectSnapshot } from '../services/projects';

function useAppLifecycle(): void {
  const { i18n } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const locale = useUiStore((s) => s.locale);
  const uiScale = useUiStore((s) => s.uiScale);
  const revision = useDocStore((s) => s.revision);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [locale, i18n]);

  useEffect(() => {
    document.documentElement.dataset.uiScale = uiScale;
  }, [uiScale]);

  useEffect(() => attachGlobalShortcuts(), []);

  useEffect(() => {
    if (revision === 0) return;
    useUiStore.getState().setSaveStatus('unsaved');
    const timer = window.setTimeout(() => {
      useUiStore.getState().setSaveStatus('saving');
      const bundle = useDocStore.getState().bundle;
      void runAutosave(bundle).then(() => {
        if (hasProjectContent(bundle)) saveProjectSnapshot(bundle);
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
        className={`pointer-events-none fixed inset-x-0 z-[var(--z-toolbar)] flex justify-center px-6 ${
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
        <StartScreen />
        <SettingsDialog />
        <ProjectsDialog />
        <ExportDialog />
        <CommandPalette />
        <Toaster />
        <UpdateWatcher />
      </div>
    </TooltipProvider>
  );
}
