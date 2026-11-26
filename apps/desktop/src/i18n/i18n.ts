import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import ar from './ar.json';

export type Locale = 'en' | 'ar';
export const DEFAULT_LOCALE: Locale = 'ar';

export const LOCALE_RESOURCES = {
  en: { translation: en },
  ar: { translation: ar },
} as const;

/** direction for a locale (design.md §14). */
export function localeDirection(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

/**
 * Initialize i18next. Locale persistence is handled by the app store (SQLite);
 * this call is idempotent and safe in tests.
 */
export async function initI18n(initialLocale: Locale = DEFAULT_LOCALE): Promise<void> {
  await i18next.use(initReactI18next).init({
    resources: LOCALE_RESOURCES,
    lng: initialLocale,
    fallbackLng: DEFAULT_LOCALE,
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

/** Apply locale to the document: lang + dir (UI chrome mirrors in RTL, design.md §14). */
export function applyLocale(locale: Locale, doc: Document = document): void {
  doc.documentElement.lang = locale;
  doc.documentElement.dir = localeDirection(locale);
}
