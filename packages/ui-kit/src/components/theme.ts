/**
 * Theme engine — pure DOM application + persistence contract (design.md §2.5).
 * Persistence itself goes through the preferences service (SQLite) in
 * apps/desktop/src/services; this module only mutates `data-theme` so both the
 * app shell and tests can drive it.
 */

export type Theme = 'dark' | 'light';
export const DEFAULT_THEME: Theme = 'dark';

/** Apply a theme to a document root (injectable target keeps tests DOM-free). */
export function applyTheme(theme: Theme, root: Pick<Document, 'documentElement'> = document): void {
  if (theme === DEFAULT_THEME) {
    delete root.documentElement.dataset.theme;
  } else {
    root.documentElement.dataset.theme = theme;
  }
}

/** Read the currently applied theme from a document root. */
export function currentTheme(root: Pick<Document, 'documentElement'> = document): Theme {
  return root.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

/** Toggle between themes. */
export function toggleTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}
