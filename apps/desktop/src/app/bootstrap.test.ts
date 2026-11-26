import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/preferences', () => ({
  savePreferenceQuietly: vi.fn(),
}));

import { applyBootPreferences } from './bootstrap';
import { useUiStore } from '../stores/ui-store';

/** Return the shell to the defaults a fresh launch would see. */
function resetShell(): void {
  useUiStore.setState({ theme: 'dark', locale: 'en', toolbarDock: 'top', uiScale: 'normal' });
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.dataset.uiScale = 'normal';
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';
}

describe('applyBootPreferences', () => {
  beforeEach(resetShell);

  it('hydrates every persisted interface preference before the app renders', () => {
    applyBootPreferences({ theme: 'light', locale: 'ar', toolbarDock: 'bottom', uiScale: 'presentation' });
    const state = useUiStore.getState();
    expect(state.theme).toBe('light');
    expect(state.locale).toBe('ar');
    expect(state.toolbarDock).toBe('bottom');
    expect(state.uiScale).toBe('presentation');
  });

  it('applies direction, language, scale and theme to the document root', () => {
    applyBootPreferences({ theme: 'light', locale: 'ar', toolbarDock: 'top', uiScale: 'presentation' });
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dataset.uiScale).toBe('presentation');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('clears a stale light override when the persisted theme is dark', () => {
    document.documentElement.dataset.theme = 'light';
    applyBootPreferences({ theme: 'dark', locale: 'en', toolbarDock: 'top', uiScale: 'normal' });
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(document.documentElement.dir).toBe('ltr');
  });
});
