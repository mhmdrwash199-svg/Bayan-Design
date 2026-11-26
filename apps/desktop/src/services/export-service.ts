/**
 * Page export orchestration: full-content PNG/JPG/WebP via the mounted Fabric
 * adapter, SVG via the pure exporter, and Arabic-safe PDF via a raster page
 * wrapped by pdf-lib. Files go through the native save dialog + atomic Rust
 * write when running in Tauri.
 */
import i18next from 'i18next';
import { exportPdfFromBitmap, exportSvgPage, pageExportBounds } from '@bayan/vector-exporter';
import { tableEntityToSheet } from '@bayan/file-engine';
import type { AnyCanvasEntity, PageEntity, TableEntity } from '@bayan/document-model';
import { useDocStore } from '../stores/doc-store';
import type { ExportFormat } from '../stores/ui-store';
import { exportXlsx } from './files';
import { getActiveRenderer } from './renderer-bridge';
import { safeFileName, ensureExtension, pickSavePath } from './native-dialogs';
import { saveBlob } from './save-blob';
import { isTauriAvailable } from './preferences';
import { errorMessage } from './app-errors';

export type ExportBackground = 'transparent' | 'white';

export interface ExportPageOptions {
  format: ExportFormat;
  scale: number;
  background: ExportBackground;
}

export interface ExportOutcome {
  status: 'saved' | 'cancelled' | 'failed';
  message?: string;
}

const IMAGE_FORMATS = new Set<ExportFormat>(['png', 'jpeg', 'webp']);
const EXTENSION: Record<ExportFormat, 'png' | 'jpg' | 'webp' | 'svg' | 'pdf'> = {
  png: 'png',
  jpeg: 'jpg',
  webp: 'webp',
  svg: 'svg',
  pdf: 'pdf',
};

function activePage(): PageEntity | null {
  const { bundle, activePageId } = useDocStore.getState();
  return bundle.pages[activePageId] ?? null;
}

/** Visible page entities in painter order. */
export function activePageEntities(): AnyCanvasEntity[] {
  const page = activePage();
  if (!page) return [];
  return page.layerOrder
    .flatMap((layerId) => page.layers[layerId]?.entityOrder ?? [])
    .map((id) => page.entities[id])
    .filter((entity): entity is AnyCanvasEntity => entity !== undefined && entity.visible);
}

/** Estimated exported pixel size for the dialog (tight bounds, 32px padding). */
export function estimateExportSize(scale: number): { width: number; height: number } {
  const bounds = pageExportBounds(activePageEntities(), 32);
  return { width: Math.round(bounds.width * scale), height: Math.round(bounds.height * scale) };
}

function baseName(): string {
  const name = useDocStore.getState().bundle.project.name;
  return safeFileName(name, i18next.t('app.export.defaultName'));
}

function backgroundValue(background: ExportBackground): string | null {
  return background === 'white' ? 'white' : null;
}

async function exportRaster(options: ExportPageOptions): Promise<ExportOutcome> {
  const renderer = getActiveRenderer();
  if (!renderer) return { status: 'failed', message: i18next.t('app.export.canvasNotReady') };
  const format = options.format === 'jpeg' ? 'jpeg' : options.format === 'webp' ? 'webp' : 'png';
  const bitmap = await renderer.exportBitmap({
    format,
    multiplier: options.scale,
    padding: 32,
    quality: 0.94,
    background: backgroundValue(options.background),
  });
  const status = await saveBlob(bitmap.blob, `${baseName()}.${EXTENSION[options.format]}`, EXTENSION[options.format]);
  return { status };
}

async function exportSvg(options: ExportPageOptions): Promise<ExportOutcome> {
  const result = exportSvgPage(activePageEntities(), {
    padding: 32,
    background: backgroundValue(options.background),
  });
  const blob = new Blob([result.svg], { type: 'image/svg+xml;charset=utf-8' });
  return { status: await saveBlob(blob, `${baseName()}.svg`, 'svg') };
}

async function exportPdf(options: ExportPageOptions): Promise<ExportOutcome> {
  const renderer = getActiveRenderer();
  if (!renderer) return { status: 'failed', message: i18next.t('app.export.canvasNotReady') };
  const bitmap = await renderer.exportBitmap({
    format: 'png',
    multiplier: options.scale,
    padding: 32,
    background: backgroundValue(options.background),
  });
  const png = new Uint8Array(await bitmap.blob.arrayBuffer());
  const pdf = await exportPdfFromBitmap(png, bitmap.width, bitmap.height);
  const bytes = new Uint8Array(pdf.byteLength);
  bytes.set(pdf);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  return { status: await saveBlob(blob, `${baseName()}.pdf`, 'pdf') };
}

/** Export the active page; catches rendering/encoding failures into an outcome. */
export async function exportActivePage(options: ExportPageOptions): Promise<ExportOutcome> {
  try {
    if (IMAGE_FORMATS.has(options.format)) return await exportRaster(options);
    if (options.format === 'svg') return await exportSvg(options);
    return await exportPdf(options);
  } catch (error: unknown) {
    return { status: 'failed', message: errorMessage(error) };
  }
}

/** Export the first selected table to .xlsx (Tauri) or CSV (browser dev). */
export async function exportSelectedTable(): Promise<ExportOutcome> {
  const { bundle, activePageId, selectedIds } = useDocStore.getState();
  const page = bundle.pages[activePageId];
  const table = selectedIds
    .map((id) => page?.entities[id])
    .find((entity): entity is TableEntity => entity !== undefined && entity.type === 'table');
  if (!table) return { status: 'failed', message: i18next.t('app.export.selectTable') };
  const { headers, rows } = tableEntityToSheet(table);
  if (isTauriAvailable()) {
    const path = await pickSavePath({
      title: i18next.t('app.export.saveTitle'),
      filters: [{ name: 'Excel workbook', extensions: ['xlsx'] }],
      defaultPath: `${safeFileName(table.name, 'table')}.xlsx`,
    });
    if (!path) return { status: 'cancelled' };
    const result = await exportXlsx(ensureExtension(path, '.xlsx'), headers, rows);
    return result.ok ? { status: 'saved' } : { status: 'failed', message: result.error.message };
  }
  const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  return { status: await saveBlob(blob, `${table.name || 'table'}.csv`, 'csv') };
}
