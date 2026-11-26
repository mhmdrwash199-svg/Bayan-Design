/**
 * Native OS open/save dialogs (project.md §9.3 — Tauri imports stay in services).
 * Returns plain paths; cancellation is `null`, never an exception. Browser dev
 * builds fall back to the existing download/file-input paths in callers.
 */
import { open, save } from '@tauri-apps/plugin-dialog';
import { logger } from './logger';
import { isTauriAvailable } from './preferences';

export interface NativeFilter {
  name: string;
  extensions: string[];
}

export interface OpenPathOptions {
  title: string;
  filters: NativeFilter[];
  defaultPath?: string;
}

export interface SavePathOptions {
  title: string;
  filters: NativeFilter[];
  defaultPath?: string;
}

/** Ask the OS for one existing file; null when cancelled or unavailable. */
export async function pickOpenPath(options: OpenPathOptions): Promise<string | null> {
  if (!isTauriAvailable()) return null;
  try {
    const selected = await open({
      title: options.title,
      filters: options.filters,
      multiple: false,
      directory: false,
      defaultPath: options.defaultPath,
    });
    return selected;
  } catch (error: unknown) {
    logger.error('native open dialog failed', error);
    return null;
  }
}

/** Ask the OS for a destination file; null when cancelled or unavailable. */
export async function pickSavePath(options: SavePathOptions): Promise<string | null> {
  if (!isTauriAvailable()) return null;
  try {
    return await save({
      title: options.title,
      filters: options.filters,
      defaultPath: options.defaultPath,
    });
  } catch (error: unknown) {
    logger.error('native save dialog failed', error);
    return null;
  }
}

/** Ensure a user-chosen save path ends with the expected extension. */
export function ensureExtension(path: string, extension: string): string {
  const suffix = extension.startsWith('.') ? extension : `.${extension}`;
  return path.toLowerCase().endsWith(suffix.toLowerCase()) ? path : `${path}${suffix}`;
}

/** Strip characters Windows forbids in file names. */
export function safeFileName(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\p{Cc}/gu, '_')
    .replace(/[. ]+$/g, '')
    .trim();
  return cleaned.length > 0 ? cleaned.slice(0, 80) : fallback;
}
