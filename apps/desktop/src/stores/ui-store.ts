import { create } from 'zustand';
import type { Theme } from '@bayan/ui-kit';
import type { Locale } from '../i18n/i18n';
import { savePreferenceQuietly } from '../services/preferences';

export type ToolbarDock = 'top' | 'bottom';
export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'recovery';
export type ToolId = string;

/**
 * UI-only state (entity.md §11: preferences live in SQLite; document truth will
 * live in document-model). Persistence side effects happen here at the edge so
 * components stay presentational (agent.md §11 React rules).
 */
export interface UiState {
  theme: Theme;
  locale: Locale;
  toolbarDock: ToolbarDock;
  layersCollapsed: boolean;
  inspectorCollapsed: boolean;
  pagesCollapsed: boolean;
  settingsOpen: boolean;
  paletteOpen: boolean;
  activeTool: ToolId;
  zoom: number;
  cursor: { x: number; y: number };
  selectionCount: number;
  saveStatus: SaveStatus;
  devOverlayVisible: boolean;
  gridVisible: boolean;
  snapEnabled: boolean;
  setTheme: (theme: Theme) => void;
  setLocale: (locale: Locale) => void;
  setToolbarDock: (dock: ToolbarDock) => void;
  toggleLayers: () => void;
  toggleInspector: () => void;
  togglePages: () => void;
  setSettingsOpen: (open: boolean) => void;
  setPaletteOpen: (open: boolean) => void;
  setActiveTool: (tool: ToolId) => void;
  setZoom: (zoom: number) => void;
  setCursor: (x: number, y: number) => void;
  setSelectionCount: (count: number) => void;
  setSaveStatus: (status: SaveStatus) => void;
  toggleDevOverlay: () => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  /** Hydrate from the preferences service at startup (validate-on-load). */
  hydrate: (prefs: { theme: Theme; locale: Locale; toolbarDock: ToolbarDock }) => void;
}

export const useUiStore = create<UiState>((set) => ({
  theme: 'dark',
  locale: 'en',
  toolbarDock: 'top',
  layersCollapsed: false,
  inspectorCollapsed: false,
  pagesCollapsed: true,
  settingsOpen: false,
  paletteOpen: false,
  activeTool: 'select',
  zoom: 1,
  cursor: { x: 0, y: 0 },
  selectionCount: 0,
  saveStatus: 'saved',
  devOverlayVisible: false,
  gridVisible: true,
  snapEnabled: true,
  setTheme: (theme) => {
    set({ theme });
    savePreferenceQuietly('theme', theme);
  },
  setLocale: (locale) => {
    set({ locale });
    savePreferenceQuietly('locale', locale);
  },
  setToolbarDock: (toolbarDock) => {
    set({ toolbarDock });
    savePreferenceQuietly('toolbarDock', toolbarDock);
  },
  toggleLayers: () => set((s) => ({ layersCollapsed: !s.layersCollapsed })),
  toggleInspector: () => set((s) => ({ inspectorCollapsed: !s.inspectorCollapsed })),
  togglePages: () => set((s) => ({ pagesCollapsed: !s.pagesCollapsed })),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setActiveTool: (activeTool) => set({ activeTool }),
  setZoom: (zoom) => set({ zoom }),
  setCursor: (x, y) => set({ cursor: { x, y } }),
  setSelectionCount: (selectionCount) => set({ selectionCount }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  toggleDevOverlay: () => set((s) => ({ devOverlayVisible: !s.devOverlayVisible })),
  toggleGrid: () => set((s) => ({ gridVisible: !s.gridVisible })),
  toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
  hydrate: (prefs) => set(prefs),
}));
