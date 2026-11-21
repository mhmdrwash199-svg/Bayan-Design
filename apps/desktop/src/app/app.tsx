import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { TooltipProvider, applyTheme } from '@bayan/ui-kit';
import { useUiStore } from '../stores/ui-store';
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
import { logger } from '../services/logger';

/**
 * Workspace shell — the 9 regions of design.md §8.2:
 * 1 Application Menu + 2 Quick Actions (MenuBar) · 3 dockable Toolbar (top/bottom)
 * 4 Canvas · 5 Inspector (right) · 6 Layers (left) · 7 Pages drawer ·
 * 8 Contextual toolbar (Phase 3, floating near selection) · 9 Status bar.
 * Theme + locale application happens here at the shell edge.
 */
export function App() {
  const { i18n } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const locale = useUiStore((s) => s.locale);
  const toolbarDock = useUiStore((s) => s.toolbarDock);
  const hydrate = useUiStore((s) => s.hydrate);

  // Startup: hydrate preferences (validated in services) + apply them.
  useEffect(() => {
    const started = Date.now();
    void loadPreferences().then((prefs) => {
      hydrate(prefs);
      applyTheme(prefs.theme);
      void i18n.changeLanguage(prefs.locale);
      // Cold-start budget metric for the Phase 1 report (project.md §11.4).
      logger.info(`preferences hydrated in ${Date.now() - started}ms`);
    });
  }, [hydrate, i18n]);

  // Theme changes apply instantly (design.md §2.5) and persist via the store.
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Locale drives document direction (UI chrome mirrors in RTL — design.md §14).
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [locale, i18n]);

  // Global shortcuts from the CommandRegistry; letter keys suppressed while typing.
  useEffect(() => attachGlobalShortcuts(), []);

  return (
    <TooltipProvider>
      <div className="flex h-screen flex-col overflow-hidden bg-app text-[var(--text-primary)]">
        <MenuBar />
        {toolbarDock === 'top' ? <Toolbar /> : null}
        <div className="flex min-h-0 flex-1">
          <aside className="flex w-[var(--panel-layers-width)] flex-col border-e border-[var(--border-default)]">
            <LayersPanel />
            <PagesPanel />
          </aside>
          <main className="relative flex min-w-0 flex-1">
            <CanvasView />
            <DevOverlay />
          </main>
          <aside className="w-[var(--panel-inspector-width)] border-s border-[var(--border-default)]">
            <InspectorPanel />
          </aside>
        </div>
        {toolbarDock === 'bottom' ? <Toolbar /> : null}
        <StatusBar />
        <SettingsDialog />
        <CommandPalette />
      </div>
    </TooltipProvider>
  );
}
