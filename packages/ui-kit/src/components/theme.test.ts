import { describe, expect, it, beforeEach } from 'vitest';
import { applyTheme, currentTheme, toggleTheme, DEFAULT_THEME } from './theme';

describe('theme engine (design.md §2.5)', () => {
  beforeEach(() => {
    document.documentElement.removeAttribute('data-theme');
  });

  it('defaults to dark with no data-theme attribute', () => {
    expect(DEFAULT_THEME).toBe('dark');
    applyTheme('dark');
    expect(currentTheme()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('applies light via data-theme attribute', () => {
    applyTheme('light');
    expect(currentTheme()).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('round-trips back to dark', () => {
    applyTheme('light');
    applyTheme('dark');
    expect(currentTheme()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('toggleTheme flips between themes', () => {
    expect(toggleTheme('dark')).toBe('light');
    expect(toggleTheme('light')).toBe('dark');
  });
});
