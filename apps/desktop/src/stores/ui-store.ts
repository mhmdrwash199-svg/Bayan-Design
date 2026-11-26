import { create } from 'zustand';
import type { EntityId } from '@bayan/shared-types';
import type { Theme } from '@bayan/ui-kit';
import type { Locale } from '../i18n/i18n';
import { savePreferenceQuietly } from '../services/preferences';
import type { UiScale } from '../services/preferences';

export type { UiScale } from '../services/preferences';

export type ToolbarDock = 'top' | 'bottom';
export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'recovery';
export type ToolId = string;
export type ExportFormat = 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf';
export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface ToastAction {
  labelKey: string;
  run: () => void;
}

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  titleKey?: string;
  message: string;
  action?: ToastAction;
}

let toastCounter = 0;

/**
 * UI-only state (entity.md §11: preferences live in SQLite; document truth will
 * live in document-model). Persistence side effects happen here at the edge so
 * components stay presentational (agent.md §11 React rules).
 */
export interface UiState {
  theme: Theme;
  locale: Locale;
  toolbarDock: ToolbarDock;
  uiScale: UiScale;
  layersCollapsed: boolean;
  inspectorCollapsed: boolean;
  pagesCollapsed: boolean;
  settingsOpen: boolean;
  paletteOpen: boolean;
  projectsOpen: boolean;
  startScreenOpen: boolean;
  exportDialogOpen: boolean;
  exportFormat: ExportFormat;
  toasts: ToastMessage[];
  activeTool: ToolId;
  zoom: number;
  cursor: { x: number; y: number };
  selectionCount: number;
  saveStatus: SaveStatus;
  devOverlayVisible: boolean;
  gridVisible: boolean;
  snapEnabled: boolean;
  minimapVisible: boolean;
  /** Entity id currently being edited in the canvas text overlay (null = none). */
  editingTextId: EntityId | null;
  setTheme: (theme: Theme) => void;
  setLocale: (locale: Locale) => void;
  setToolbarDock: (dock: ToolbarDock) => void;
  setUiScale: (scale: UiScale) => void;
  toggleLayers: () => void;
  toggleInspector: () => void;
  togglePages: () => void;
  setSettingsOpen: (open: boolean) => void;
  setPaletteOpen: (open: boolean) => void;
  setProjectsOpen: (open: boolean) => void;
  setStartScreenOpen: (open: boolean) => void;
  setExportDialogOpen: (open: boolean) => void;
  openExportDialog: (format: ExportFormat) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => string;
  dismissToast: (id: string) => void;
  setActiveTool: (tool: ToolId) => void;
  setZoom: (zoom: number) => void;
  setCursor: (x: number, y: number) => void;
  setSelectionCount: (count: number) => void;
  setSaveStatus: (status: SaveStatus) => void;
  toggleDevOverlay: () => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  toggleMinimap: () => void;
  setEditingTextId: (id: EntityId | null) => void;
  /** Hydrate from the preferences service at startup (validate-on-load). */
  hydrate: (prefs: { theme: Theme; locale: Locale; toolbarDock: ToolbarDock; uiScale: UiScale }) => void;
}

type UiSet = (partial: Partial<UiState> | ((state: UiState) => Partial<UiState>)) => void;

/** Persisted preferences: each setter writes through the preferences service. */
function preferenceActions(set: UiSet): Pick<UiState, 'setTheme' | 'setLocale' | 'setToolbarDock' | 'setUiScale'> {
  return {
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
    setUiScale: (uiScale) => {
      set({ uiScale });
      savePreferenceQuietly('uiScale', uiScale);
    },
  };
}

type ToggleKey = 'toggleLayers' | 'toggleInspector' | 'togglePages' | 'toggleDevOverlay' | 'toggleGrid' | 'toggleSnap' | 'toggleMinimap';

/** Panel/overlay visibility toggles. */
function toggleActions(set: UiSet): Pick<UiState, ToggleKey> {
  return {
    toggleLayers: () => set((s) => ({ layersCollapsed: !s.layersCollapsed })),
    toggleInspector: () => set((s) => ({ inspectorCollapsed: !s.inspectorCollapsed })),
    togglePages: () => set((s) => ({ pagesCollapsed: !s.pagesCollapsed })),
    toggleDevOverlay: () => set((s) => ({ devOverlayVisible: !s.devOverlayVisible })),
    toggleGrid: () => set((s) => ({ gridVisible: !s.gridVisible })),
    toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
    toggleMinimap: () => set((s) => ({ minimapVisible: !s.minimapVisible })),
  };
}

export const useUiStore = create<UiState>((set) => ({
  theme: 'dark',
  locale: 'ar',
  toolbarDock: 'top',
  uiScale: 'normal',
  layersCollapsed: true,
  inspectorCollapsed: false,
  pagesCollapsed: true,
  settingsOpen: false,
  paletteOpen: false,
  projectsOpen: false,
  startScreenOpen: true,
  exportDialogOpen: false,
  exportFormat: 'png',
  toasts: [],
  activeTool: 'select',
  zoom: 1,
  cursor: { x: 0, y: 0 },
  selectionCount: 0,
  saveStatus: 'saved',
  devOverlayVisible: false,
  gridVisible: true,
  snapEnabled: true,
  minimapVisible: true,
  editingTextId: null,
  ...preferenceActions(set),
  ...toggleActions(set),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  setProjectsOpen: (projectsOpen) => set({ projectsOpen }),
  setStartScreenOpen: (startScreenOpen) => set({ startScreenOpen }),
  setExportDialogOpen: (exportDialogOpen) => set({ exportDialogOpen }),
  openExportDialog: (exportFormat) => set({ exportFormat, exportDialogOpen: true }),
  pushToast: (toast) => {
    toastCounter += 1;
    const id = `toast-${toastCounter}`;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...toast, id }] }));
    return id;
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((toast) => toast.id !== id) })),
  setActiveTool: (activeTool) => set({ activeTool }),
  setZoom: (zoom) => set({ zoom }),
  setCursor: (x, y) => set({ cursor: { x, y } }),
  setSelectionCount: (selectionCount) => set({ selectionCount }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
  setEditingTextId: (editingTextId) => set({ editingTextId }),
  hydrate: (prefs) => set(prefs),
}));
