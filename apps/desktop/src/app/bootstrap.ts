/**
 * Startup preference application: runs once before React mounts so the first
 * paint already has the persisted theme, language/direction and interface size.
 * Doing this in an effect caused a flash of English/LTR chrome and let a slow
 * backend reply overwrite a choice the user had just made.
 */
import { applyTheme } from '@bayan/ui-kit';
import { applyLocale } from '../i18n/i18n';
import type { PreferencesSnapshot } from '../services/preferences';
import { useUiStore } from '../stores/ui-store';

export function applyBootPreferences(prefs: PreferencesSnapshot, doc: Document = document): void {
  useUiStore.getState().hydrate(prefs);
  applyTheme(prefs.theme, doc);
  applyLocale(prefs.locale, doc);
  doc.documentElement.dataset.uiScale = prefs.uiScale;
}
