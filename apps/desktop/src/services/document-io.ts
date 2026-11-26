/**
 * High-level document I/O orchestration (P4.1–P4.5):
 * .bayan Save/Open through native dialogs, local autosave/recovery, page export
 * (PNG/JPG/WebP/SVG/PDF), XLSX export and SVG/Excel import.
 */
import i18next from 'i18next';
import {
  serializeBundleToEntries,
  deserializeEntriesToBundle,
  sheetToTableEntity,
} from '@bayan/file-engine';
import { importSvg } from '@bayan/vector-exporter';
import type { DocumentBundle } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';
import { useDocStore } from '../stores/doc-store';
import { useUiStore } from '../stores/ui-store';
import { idDeps } from '../stores/doc-store-actions';
import { saveBayan, openBayan, importExcel, autosaveSnapshot, restoreAutosave } from './files';
import { isTauriAvailable } from './preferences';
import { ensureExtension, pickOpenPath, pickSavePath, safeFileName } from './native-dialogs';
import { readFileBase64 } from './files';
import { base64ToBytes } from './base64';
import { exportActivePage, exportSelectedTable } from './export-service';
import type { ExportOutcome } from './export-service';
import { hasProjectContent, saveProjectSnapshot } from './projects';
import { logger } from './logger';

const RECOVERY_STORAGE_KEY = 'bayan:autosave:latest';
let currentFilePath: string | null = null;

export type FileOutcome = 'saved' | 'cancelled' | 'failed';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function pickLocalFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

function toast(kind: 'info' | 'success' | 'warning' | 'error', message: string): void {
  useUiStore.getState().pushToast({ kind, message });
}

function reportExport(outcome: ExportOutcome): void {
  if (outcome.status === 'saved') toast('success', i18next.t('app.export.savedToast'));
  else if (outcome.status === 'failed') toast('error', outcome.message ?? i18next.t('app.export.failedToast'));
}

/** Path currently backing Ctrl+S (null until Save As / Open). */
export function getCurrentFilePath(): string | null {
  return currentFilePath;
}

/** Adopt an opened project bundle and register it in the local registry. */
export function adoptBundle(bundle: DocumentBundle, path: string | null = null): void {
  const store = useDocStore.getState();
  if (hasProjectContent(store.bundle)) saveProjectSnapshot(store.bundle);
  currentFilePath = path;
  store.loadBundle(bundle);
  saveProjectSnapshot(useDocStore.getState().bundle);
  useUiStore.getState().setStartScreenOpen(false);
}

function entriesFromBundle(bundle: DocumentBundle): Array<{ name: string; data: number[] }> {
  return serializeBundleToEntries(bundle);
}

async function saveToPath(path: string): Promise<FileOutcome> {
  const { bundle } = useDocStore.getState();
  const res = await saveBayan(path, entriesFromBundle(bundle));
  if (!res.ok) {
    logger.error(`save_bayan failed for ${path}: ${res.error.message}`, res.error);
    toast('error', i18next.t('app.file.saveFailed', { message: res.error.message }));
    return 'failed';
  }
  currentFilePath = path;
  useUiStore.getState().setSaveStatus('saved');
  saveProjectSnapshot(bundle);
  toast('success', i18next.t('app.file.savedToast', { name: bundle.project.name }));
  return 'saved';
}

/** Save the current project as a `.bayan` container (native dialog in Tauri). */
export async function saveCurrentProject(forcePrompt = false): Promise<FileOutcome> {
  const { bundle } = useDocStore.getState();
  if (!isTauriAvailable()) {
    const jsonPayload = JSON.stringify({ format: 'bayan-entries-v1', entries: entriesFromBundle(bundle) });
    downloadBlob(new Blob([jsonPayload], { type: 'application/json' }), `${bundle.project.name || 'project'}.bayan`);
    useUiStore.getState().setSaveStatus('saved');
    toast('success', i18next.t('app.file.savedToast', { name: bundle.project.name }));
    return 'saved';
  }
  const previousStatus = useUiStore.getState().saveStatus;
  useUiStore.getState().setSaveStatus('saving');
  let target = currentFilePath;
  if (forcePrompt || !target) {
    const picked = await pickSavePath({
      title: i18next.t('app.file.save'),
      filters: [{ name: 'Bayan Design project', extensions: ['bayan'] }],
      defaultPath: `${safeFileName(bundle.project.name, 'project')}.bayan`,
    });
    if (!picked) {
      useUiStore.getState().setSaveStatus(previousStatus);
      return 'cancelled';
    }
    target = ensureExtension(picked, '.bayan');
  }
  const outcome = await saveToPath(target);
  if (outcome !== 'saved') useUiStore.getState().setSaveStatus('unsaved');
  return outcome;
}

/** Open a known `.bayan` path (file association / recent list). */
export async function openProjectPath(path: string): Promise<boolean> {
  const res = await openBayan(path);
  if (!res.ok) {
    toast('error', i18next.t('app.file.openFailed', { message: res.error.message }));
    return false;
  }
  const loaded = deserializeEntriesToBundle(res.value);
  if (!loaded.ok) {
    toast('error', i18next.t('app.file.openFailed', { message: loaded.error.message }));
    return false;
  }
  adoptBundle(loaded.value, path);
  return true;
}

/** Open a `.bayan` file using the OS dialog (Tauri) or a browser file picker. */
export async function openProjectFile(): Promise<boolean> {
  if (isTauriAvailable()) {
    const path = await pickOpenPath({
      title: i18next.t('app.file.open'),
      filters: [{ name: 'Bayan Design project', extensions: ['bayan'] }],
    });
    if (!path) return false;
    return openProjectPath(path);
  }
  const file = await pickLocalFile('.bayan,.json');
  if (!file) return false;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as { entries?: Array<{ name: string; data: number[] }> };
    if (!Array.isArray(parsed.entries)) throw new Error('missing entries');
    const loaded = deserializeEntriesToBundle(parsed.entries);
    if (!loaded.ok) throw new Error(loaded.error.message);
    adoptBundle(loaded.value, null);
    return true;
  } catch (error: unknown) {
    logger.error('browser open failed', error);
    toast('error', i18next.t('app.file.openFailed', { message: error instanceof Error ? error.message : String(error) }));
    return false;
  }
}

/** Start a fresh project, snapshotting the current one first. */
export function newProject(name: string): void {
  const store = useDocStore.getState();
  if (hasProjectContent(store.bundle)) saveProjectSnapshot(store.bundle);
  currentFilePath = null;
  store.newProject(name);
  saveProjectSnapshot(useDocStore.getState().bundle);
  useUiStore.getState().setStartScreenOpen(false);
}

/** Export the active page through the dialog defaults (used by menu shortcuts). */
export function exportCurrentSvg(): void {
  void exportActivePage({ format: 'svg', scale: 1, background: 'transparent' }).then(reportExport);
}

export function exportCurrentPng(): void {
  void exportActivePage({ format: 'png', scale: 2, background: 'transparent' }).then(reportExport);
}

export function exportCurrentPdf(): void {
  void exportActivePage({ format: 'pdf', scale: 2, background: 'white' }).then(reportExport);
}

/** Export first selected TableEntity to `.xlsx` via Rust `rust_xlsxwriter` (P4.4). */
export async function exportSelectedTableXlsx(): Promise<void> {
  reportExport(await exportSelectedTable());
}

/** Import sanitized SVG file into the active page (ERR-013). */
export async function importSvgFile(): Promise<void> {
  try {
    const text = isTauriAvailable()
      ? await readSvgViaNativeDialog()
      : await pickLocalFile('.svg').then((file) => file?.text() ?? null);
    if (!text) return;
    const { bundle, activePageId } = useDocStore.getState();
    const page = bundle.pages[activePageId];
    const layerId = page?.layerOrder[0];
    if (!page || !layerId) return;
    const res = importSvg(text);
    if (res.entities.length > 0) {
      const bound = res.entities.map((entity) => ({ ...entity, layerId }));
      useDocStore.getState().addBatchEntities(bound);
      toast('success', i18next.t('app.file.importedSvg', { count: res.entities.length }));
    } else {
      toast('warning', i18next.t('app.file.importEmpty'));
    }
  } catch (error: unknown) {
    logger.error('SVG import failed', error);
    toast('error', i18next.t('app.file.importFailed', { message: error instanceof Error ? error.message : String(error) }));
  }
}

async function readSvgViaNativeDialog(): Promise<string | null> {
  const path = await pickOpenPath({
    title: i18next.t('app.file.importSvg'),
    filters: [{ name: 'SVG image', extensions: ['svg'] }],
  });
  if (!path) return null;
  const result = await readFileBase64(path);
  if (!result.ok) throw new Error(result.error.message);
  return new TextDecoder().decode(base64ToBytes(result.value));
}

/** Import Excel `.xlsx` (via Rust `calamine`) or `.csv` into a TableEntity (P4.4). */
export async function importExcelFile(): Promise<void> {
  try {
    if (isTauriAvailable()) {
      const path = await pickOpenPath({
        title: i18next.t('app.file.importExcel'),
        filters: [{ name: 'Spreadsheet', extensions: ['xlsx', 'csv'] }],
      });
      if (!path) return;
      if (path.toLowerCase().endsWith('.csv')) {
        const bytes = await readFileBase64(path);
        if (!bytes.ok) throw new Error(bytes.error.message);
        addTableFromCsv(new TextDecoder().decode(base64ToBytes(bytes.value)), path);
        return;
      }
      const res = await importExcel(path);
      if (!res.ok) throw new Error(res.error.message);
      addSheet(res.value);
      return;
    }
    const file = await pickLocalFile('.xlsx,.csv');
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.csv')) {
      addTableFromCsv(await file.text(), file.name);
      return;
    }
    toast('warning', i18next.t('app.file.importNeedsDesktop'));
  } catch (error: unknown) {
    logger.error('spreadsheet import failed', error);
    toast('error', i18next.t('app.file.importFailed', { message: error instanceof Error ? error.message : String(error) }));
  }
}

function activeLayerId(): EntityId | null {
  const { bundle, activePageId } = useDocStore.getState();
  return bundle.pages[activePageId]?.layerOrder[0] ?? null;
}

function addSheet(sheet: { sheet_name: string; headers: string[]; rows: string[][] }): void {
  const layerId = activeLayerId();
  if (!layerId) return;
  const table = sheetToTableEntity(
    sheet,
    layerId,
    useDocStore.getState().bundle.document.defaultDrawingStyle,
    idDeps,
  );
  useDocStore.getState().addBatchEntities([table]);
  toast('success', i18next.t('app.file.importedTable', { name: sheet.sheet_name }));
}

function addTableFromCsv(text: string, name: string): void {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  const parsed = lines.map((line) => line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, '')));
  const [headers = [], ...rows] = parsed;
  addSheet({ sheet_name: name, headers, rows });
}

/** Persist crash-recovery autosave snapshot (SQLite in Tauri, localStorage fallback). */
export async function runAutosave(bundle: DocumentBundle): Promise<void> {
  const entries = serializeBundleToEntries(bundle);
  const payload = JSON.stringify(entries);
  if (isTauriAvailable()) {
    await autosaveSnapshot(bundle.project.name, payload);
    return;
  }
  try {
    localStorage.setItem(RECOVERY_STORAGE_KEY, payload);
  } catch {
    logger.warn('localStorage autosave quota exceeded');
  }
}

/** Check if a crash-recovery snapshot exists on startup. */
export async function loadRecoverySnapshot(projectName: string): Promise<DocumentBundle | null> {
  let payload: string | null = null;
  if (isTauriAvailable()) {
    const res = await restoreAutosave(projectName);
    if (res.ok) payload = res.value;
  } else {
    try {
      payload = localStorage.getItem(RECOVERY_STORAGE_KEY);
    } catch {
      payload = null;
    }
  }
  if (!payload) return null;
  try {
    const entries = JSON.parse(payload) as Array<{ name: string; data: number[] }>;
    const loaded = deserializeEntriesToBundle(entries);
    return loaded.ok ? loaded.value : null;
  } catch {
    return null;
  }
}
