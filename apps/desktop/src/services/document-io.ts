/**
 * High-level document I/O orchestration (P4.1–P4.5):
 * .bayan Save/Open, SQLite/local Autosave & Recovery, SVG/PNG/PDF/XLSX Export,
 * and SVG/Excel Import. Uses @bayan/file-engine + @bayan/vector-exporter + Rust services.
 */
import {
  serializeBundleToEntries,
  deserializeEntriesToBundle,
  sheetToTableEntity,
  tableEntityToSheet,
} from '@bayan/file-engine';
import { exportSvg, importSvg, exportPdf } from '@bayan/vector-exporter';
import type { AnyCanvasEntity, DocumentBundle, TableEntity } from '@bayan/document-model';
import { useDocStore } from '../stores/doc-store';
import { useUiStore } from '../stores/ui-store';
import { idDeps } from '../stores/doc-store-actions';
import { saveBayan, openBayan, importExcel, exportXlsx, autosaveSnapshot, restoreAutosave } from './files';
import { isTauriAvailable } from './preferences';
import { logger } from './logger';

const RECOVERY_STORAGE_KEY = 'bayan:autosave:latest';
let currentFilePath: string | null = null;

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

/** Save current project as `.bayan` (Tauri ZIP or JSON fallback download). */
export async function saveCurrentProject(forcePrompt = false): Promise<void> {
  const { bundle } = useDocStore.getState();
  const entries = serializeBundleToEntries(bundle);
  useUiStore.getState().setSaveStatus('saving');
  if (isTauriAvailable()) {
    const target = !forcePrompt && currentFilePath ? currentFilePath : `${bundle.project.name.replace(/[^\w-]/g, '_')}.bayan`;
    const res = await saveBayan(target, entries);
    if (res.ok) {
      currentFilePath = target;
      useUiStore.getState().setSaveStatus('saved');
      return;
    }
    logger.warn(`Tauri save_bayan fallback: ${res.error.message}`);
  }
  const jsonPayload = JSON.stringify({ format: 'bayan-entries-v1', entries });
  downloadBlob(new Blob([jsonPayload], { type: 'application/json' }), `${bundle.project.name || 'project'}.bayan`);
  useUiStore.getState().setSaveStatus('saved');
}

/** Open a `.bayan` file (entries JSON or Tauri ZIP path). */
export async function openProjectFile(): Promise<void> {
  const file = await pickLocalFile('.bayan,.json');
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text) as { entries?: Array<{ name: string; data: number[] }> };
    if (Array.isArray(parsed.entries)) {
      const loaded = deserializeEntriesToBundle(parsed.entries);
      if (loaded.ok) {
        useDocStore.getState().loadBundle(loaded.value);
        return;
      }
      logger.error(`Invalid .bayan bundle: ${loaded.error.message}`);
    }
  } catch {
    if (isTauriAvailable()) {
      const res = await openBayan(file.name);
      if (res.ok) {
        const loaded = deserializeEntriesToBundle(res.value);
        if (loaded.ok) useDocStore.getState().loadBundle(loaded.value);
      }
    }
  }
}

/** Export active page as clean SVG (P4.5). */
export function exportCurrentSvg(): void {
  const { bundle, activePageId } = useDocStore.getState();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const order = page.layerOrder.flatMap((l) => page.layers[l]?.entityOrder ?? []);
  const entities = order.map((id) => page.entities[id]).filter((e): e is AnyCanvasEntity => e !== undefined);
  const result = exportSvg(entities);
  downloadBlob(new Blob([result.svg], { type: 'image/svg+xml;charset=utf-8' }), `${bundle.project.name || 'bayan'}.svg`);
}

/** Export active page as high-DPI PNG (P4.5). */
export function exportCurrentPng(): void {
  const canvasEl = document.querySelector<HTMLCanvasElement>('[data-testid="bayan-canvas"] canvas');
  if (!canvasEl) return;
  canvasEl.toBlob((blob) => {
    if (!blob) return;
    const { bundle } = useDocStore.getState();
    downloadBlob(blob, `${bundle.project.name || 'bayan'}.png`);
  }, 'image/png');
}

/** Export active page as vector PDF via pdf-lib (P4.5, ADR-011). */
export async function exportCurrentPdf(): Promise<void> {
  const { bundle, activePageId } = useDocStore.getState();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const bytes = await exportPdf(page);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlob(new Blob([copy], { type: 'application/pdf' }), `${bundle.project.name || 'bayan'}.pdf`);
}

/** Export first selected TableEntity to `.xlsx` via Rust `rust_xlsxwriter` (P4.4). */
export async function exportSelectedTableXlsx(): Promise<void> {
  const { bundle, activePageId, selectedIds } = useDocStore.getState();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const table = selectedIds
    .map((id) => page.entities[id])
    .find((e): e is TableEntity => e !== undefined && e.type === 'table');
  if (!table) return;
  const { headers, rows } = tableEntityToSheet(table);
  if (isTauriAvailable()) {
    await exportXlsx(`${table.name || 'table'}.xlsx`, headers, rows);
    return;
  }
  const csv = [headers, ...rows].map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${table.name || 'table'}.csv`);
}

/** Import sanitized SVG file into the active page (ERR-013). */
export async function importSvgFile(): Promise<void> {
  const file = await pickLocalFile('.svg');
  if (!file) return;
  const text = await file.text();
  const { bundle, activePageId } = useDocStore.getState();
  const page = bundle.pages[activePageId];
  const layerId = page?.layerOrder[0];
  if (!page || !layerId) return;
  const res = importSvg(text);
  if (res.entities.length > 0) {
    const bound = res.entities.map((e) => ({ ...e, layerId }));
    useDocStore.getState().addBatchEntities(bound);
  }
}

/** Import Excel `.xlsx` (via Rust `calamine`) or `.csv` into a TableEntity (P4.4). */
export async function importExcelFile(): Promise<void> {
  const file = await pickLocalFile('.xlsx,.csv');
  if (!file) return;
  const { bundle, activePageId } = useDocStore.getState();
  const page = bundle.pages[activePageId];
  const layerId = page?.layerOrder[0];
  if (!page || !layerId) return;

  if (file.name.endsWith('.csv')) {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const parsed = lines.map((line) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
    const [headers = [], ...rows] = parsed;
    const table = sheetToTableEntity({ sheet_name: file.name, headers, rows }, layerId, bundle.document.defaultDrawingStyle, idDeps);
    useDocStore.getState().addBatchEntities([table]);
    return;
  }
  if (isTauriAvailable()) {
    const res = await importExcel(file.name);
    if (res.ok) {
      const table = sheetToTableEntity(res.value, layerId, bundle.document.defaultDrawingStyle, idDeps);
      useDocStore.getState().addBatchEntities([table]);
    }
  }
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
