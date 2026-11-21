/**
 * Typed wrappers around Tauri `invoke` — the ONLY module allowed to import
 * @tauri-apps/api (project.md §9.3, dependency-cruiser rule).
 * Every command returns AppResult<T> (ERR-006: no swallowed errors).
 */
import { invoke } from '@tauri-apps/api/core';
import { err, ok } from '@bayan/shared-types';
import type { AppError, AppResult } from '@bayan/shared-types';
import type { Theme } from '@bayan/ui-kit';
import type { Locale } from '../i18n/i18n';
import { logger } from './logger';

/** Preference payload the shell loads at startup (entity.md §11). */
export interface PreferencesSnapshot {
  theme: Theme;
  locale: Locale;
  toolbarDock: 'top' | 'bottom';
}

/** True when running inside the Tauri WebView (vs plain browser dev). */
export function isTauriAvailable(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<AppResult<T>> {
  if (!isTauriAvailable()) {
    return err<T>({
      code: 'InternalError',
      message: `Tauri backend unavailable for command ${cmd}`,
    });
  }
  try {
    const value = await invoke<T>(cmd, args);
    return ok(value);
  } catch (e: unknown) {
    // Rust AppError serializes as { code, message, cause?, context? } (ADR-014)
    const appError =
      typeof e === 'object' && e !== null && 'code' in e && 'message' in e
        ? (e as AppError)
        : { code: 'InternalError' as const, message: String(e) };
    return err<T>(appError);
  }
}

/** Read one preference. Returns null when unset. */
export function getPreference<T>(key: string): Promise<AppResult<T | null>> {
  return call<T | null>('get_preference', { key });
}

/** Write one preference. */
export function setPreference(key: string, value: unknown): Promise<AppResult<null>> {
  return call<null>('set_preference', { key, value });
}

export interface AppInfoPayload {
  name: string;
  version: string;
}

/** App name/version for the About area and diagnostics. */
export function getAppInfo(): Promise<AppResult<AppInfoPayload>> {
  return call<AppInfoPayload>('app_info');
}

/**
 * Load the shell's preference snapshot with safe defaults (dark theme, en, top dock).
 * Values are validated before use; anything invalid falls back to the default
 * rather than crashing the shell (entity.md §9 — validate on every load).
 */
export async function loadPreferences(): Promise<PreferencesSnapshot> {
  const snapshot: PreferencesSnapshot = { theme: 'dark', locale: 'en', toolbarDock: 'top' };
  const all = await call<Record<string, unknown>>('get_all_preferences');
  if (all.ok) {
    const v = all.value;
    if (v['theme'] === 'light' || v['theme'] === 'dark') snapshot.theme = v['theme'];
    if (v['locale'] === 'ar' || v['locale'] === 'en') snapshot.locale = v['locale'];
    if (v['toolbarDock'] === 'bottom' || v['toolbarDock'] === 'top') snapshot.toolbarDock = v['toolbarDock'];
  }
  return snapshot;
}

/** Fire-and-forget preference write that logs failures instead of surfacing toasts. */
export function savePreferenceQuietly(key: string, value: unknown): void {
  void setPreference(key, value).then((r) => {
    if (!r.ok) {
      // Preference persistence failure must be visible in logs (ERR-006), not silent.
      logger.error(`failed to persist preference "${key}": ${r.error.message}`, r.error);
    }
  });
}
