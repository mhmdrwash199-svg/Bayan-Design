/**
 * Document file services (P4): .bayan save/open, Excel import/export, autosave.
 * The ONLY place importing @tauri-apps/api (project.md §9.3).
 */
import { invoke } from '@tauri-apps/api/core';
import { err, ok } from '@bayan/shared-types';
import type { AppResult } from '@bayan/shared-types';
import { isTauriAvailable } from './preferences';

export interface FileEntry {
  name: string;
  data: number[];
}

export interface SheetDataPayload {
  sheet_name: string;
  headers: string[];
  rows: string[][];
}

async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<AppResult<T>> {
  if (!isTauriAvailable()) {
    return err<T>({ code: 'InternalError', message: `Tauri backend unavailable for ${cmd}` });
  }
  try {
    return ok(await invoke<T>(cmd, args));
  } catch (e: unknown) {
    const appError =
      typeof e === 'object' && e !== null && 'code' in e && 'message' in e
        ? (e as { code: string; message: string })
        : { code: 'InternalError', message: String(e) };
    return err({ code: appError.code as never, message: appError.message });
  }
}

/** Save the current document as a `.bayan` container (P4.1). */
export function saveBayan(path: string, files: FileEntry[]): Promise<AppResult<null>> {
  return call<null>('save_bayan', { path, files });
}

/** Open a `.bayan` container (P4.1). */
export function openBayan(path: string): Promise<AppResult<FileEntry[]>> {
  return call<FileEntry[]>('open_bayan', { path });
}

/** Write an exported image/PDF/SVG atomically to a user-chosen path. */
export function writeFileBase64(path: string, dataBase64: string): Promise<AppResult<number>> {
  return call<number>('write_file_base64', { path, dataBase64 });
}

/** Read an imported file as base64 bytes. */
export function readFileBase64(path: string): Promise<AppResult<string>> {
  return call<string>('read_file_base64', { path });
}

/** Import the first sheet of an xlsx (P4.4). */
export function importExcel(path: string): Promise<AppResult<SheetDataPayload>> {
  return call<SheetDataPayload>('import_excel', { path });
}

/** Export headers/rows to xlsx (P4.4). */
export function exportXlsx(path: string, headers: string[], rows: string[][]): Promise<AppResult<null>> {
  return call<null>('export_xlsx', { path, headers, rows });
}

/** Autosave the serialized document to SQLite (P4.2). */
export function autosaveSnapshot(projectName: string, payload: string): Promise<AppResult<number>> {
  return call<number>('autosave_snapshot', { projectName, payload });
}

/** Restore the latest autosave payload for a project (P4.2). */
export function restoreAutosave(projectName: string): Promise<AppResult<string | null>> {
  return call<string | null>('restore_autosave', { projectName });
}

/** `.bayan` path passed by the OS file association, if any. */
export function startupProjectPath(): Promise<AppResult<string | null>> {
  return call<string | null>('startup_project_path');
}
