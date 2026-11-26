import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from './ui-store';

/**
 * UI store behaviour (design.md §2.5 persistence, §7 docking). Persistence
 * calls are mocked here — the service itself is exercised by integration tests
 * against the real backend (agent.md ERR-020: mock only true external bounds).
 */
vi.mock('../services/preferences', () => ({
  savePreferenceQuietly: vi.fn(),
  loadPreferences: vi.fn(),
  isTauriAvailable: () => false,
  getPreference: vi.fn(),
  setPreference: vi.fn(),
  getAppInfo: vi.fn(),
}));

import { savePreferenceQuietly } from '../services/preferences';

describe('ui-store', () => {
  beforeEach(() => {
    useUiStore.setState({
      theme: 'dark',
      locale: 'en',
      toolbarDock: 'top',
      activeTool: 'select',
      zoom: 1,
      gridVisible: true,
      snapEnabled: true,
      devOverlayVisible: false,
      settingsOpen: false,
      paletteOpen: false,
      layersCollapsed: false,
      inspectorCollapsed: false,
      pagesCollapsed: true,
    });
    vi.clearAllMocks();
  });

  it('setTheme updates theme and persists', () => {
    useUiStore.getState().setTheme('light');
    expect(useUiStore.getState().theme).toBe('light');
    expect(savePreferenceQuietly).toHaveBeenCalledWith('theme', 'light');
  });

  it('setLocale updates locale and persists', () => {
    useUiStore.getState().setLocale('ar');
    expect(useUiStore.getState().locale).toBe('ar');
    expect(savePreferenceQuietly).toHaveBeenCalledWith('locale', 'ar');
  });

  it('toolbar dock switches top/bottom and persists (design.md §7.1)', () => {
    useUiStore.getState().setToolbarDock('bottom');
    expect(useUiStore.getState().toolbarDock).toBe('bottom');
    expect(savePreferenceQuietly).toHaveBeenCalledWith('toolbarDock', 'bottom');
  });

  it('hydrate applies the validated preference snapshot', () => {
    useUiStore.getState().hydrate({ theme: 'light', locale: 'ar', toolbarDock: 'bottom', uiScale: 'normal' });
    expect(useUiStore.getState().theme).toBe('light');
    expect(useUiStore.getState().locale).toBe('ar');
    expect(useUiStore.getState().toolbarDock).toBe('bottom');
  });

  it('setActiveTool changes the active tool id', () => {
    useUiStore.getState().setActiveTool('rect');
    expect(useUiStore.getState().activeTool).toBe('rect');
  });

  it('toggles flip panel visibility flags', () => {
    useUiStore.getState().toggleLayers();
    expect(useUiStore.getState().layersCollapsed).toBe(true);
    useUiStore.getState().toggleInspector();
    expect(useUiStore.getState().inspectorCollapsed).toBe(true);
  });
});
