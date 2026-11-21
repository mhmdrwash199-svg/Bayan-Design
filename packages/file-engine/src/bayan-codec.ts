/**
 * Pure `.bayan` container codec (P4.1, entity.md §8) + Excel-to-Table converter (P4.4).
 * Zero Tauri/DOM imports — Rust handles ZIP I/O while this package validates schemas
 * and invariants on every load (ERR-013: treat all imports as untrusted).
 */
import { err, ok } from '@bayan/shared-types';
import type { AppResult, EntityId } from '@bayan/shared-types';
import {
  ProjectEntitySchema,
  DocumentEntitySchema,
  PageEntitySchema,
  TableEntitySchema,
  validateProject,
  newEntityBase,
  defaultTransform,
} from '@bayan/document-model';
import type { DocumentBundle, DrawingStylePreset, IdTimeDeps, PageEntity, TableEntity } from '@bayan/document-model';

export interface BayanFileEntry {
  name: string;
  data: number[];
}

export interface ImportedSheet {
  sheet_name: string;
  headers: string[];
  rows: string[][];
}

const MAX_ENTRIES = 2_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function jsonEntry(name: string, value: unknown): BayanFileEntry {
  return { name, data: Array.from(encoder.encode(JSON.stringify(value, null, 2))) };
}

/** Serialize a canonical DocumentBundle into `.bayan` ZIP entries (entity.md §8). */
export function serializeBundleToEntries(bundle: DocumentBundle): BayanFileEntry[] {
  const entries: BayanFileEntry[] = [
    jsonEntry('manifest.json', bundle.project),
    jsonEntry('document.json', bundle.document),
  ];
  for (const pageId of bundle.document.pageOrder) {
    const page = bundle.pages[pageId];
    if (page) entries.push(jsonEntry(`pages/${pageId}.json`, page));
  }
  return entries;
}

function isUnsafeEntryName(name: string): boolean {
  return name.includes('..') || name.startsWith('/') || name.startsWith('\\') || name.includes(':');
}

function parseJsonEntry(entry: BayanFileEntry): AppResult<unknown> {
  try {
    return ok(JSON.parse(decoder.decode(Uint8Array.from(entry.data))) as unknown);
  } catch (e: unknown) {
    return err({ code: 'ParseError', message: `Invalid JSON in ${entry.name}: ${String(e)}` });
  }
}

function indexEntries(entries: BayanFileEntry[]): AppResult<Map<string, BayanFileEntry>> {
  if (entries.length === 0 || entries.length > MAX_ENTRIES) {
    return err({ code: 'ValidationError', message: `Invalid .bayan entry count: ${entries.length}` });
  }
  const byName = new Map<string, BayanFileEntry>();
  for (const entry of entries) {
    if (isUnsafeEntryName(entry.name)) {
      return err({ code: 'ValidationError', message: `Unsafe .bayan entry path: ${entry.name}` });
    }
    byName.set(entry.name, entry);
  }
  return ok(byName);
}

function parsePages(byName: Map<string, BayanFileEntry>, pageOrder: EntityId[]): AppResult<Record<EntityId, PageEntity>> {
  const pages: Record<EntityId, PageEntity> = {};
  for (const pageId of pageOrder) {
    const pageEntry = byName.get(`pages/${pageId}.json`);
    if (!pageEntry) return err({ code: 'ValidationError', message: `Missing page file pages/${pageId}.json` });
    const rawPage = parseJsonEntry(pageEntry);
    if (!rawPage.ok) return rawPage;
    const parsed = PageEntitySchema.safeParse(rawPage.value);
    if (!parsed.success) return err({ code: 'ValidationError', message: `Invalid page ${pageId}: ${parsed.error.message}` });
    pages[pageId] = parsed.data;
  }
  return ok(pages);
}

function parseManifestAndDoc(byName: Map<string, BayanFileEntry>): AppResult<{ project: DocumentBundle['project']; document: DocumentBundle['document'] }> {
  const manifestEntry = byName.get('manifest.json');
  const docEntry = byName.get('document.json');
  if (!manifestEntry || !docEntry) {
    return err({ code: 'ValidationError', message: 'Missing manifest.json or document.json in .bayan container' });
  }
  const rawManifest = parseJsonEntry(manifestEntry);
  if (!rawManifest.ok) return rawManifest;
  const rawDoc = parseJsonEntry(docEntry);
  if (!rawDoc.ok) return rawDoc;
  const projectParsed = ProjectEntitySchema.safeParse(rawManifest.value);
  if (!projectParsed.success) return err({ code: 'ValidationError', message: `Invalid manifest: ${projectParsed.error.message}` });
  const docParsed = DocumentEntitySchema.safeParse(rawDoc.value);
  if (!docParsed.success) return err({ code: 'ValidationError', message: `Invalid document: ${docParsed.error.message}` });
  return ok({ project: projectParsed.data, document: docParsed.data });
}

/** Validate and deserialize `.bayan` ZIP entries back into a DocumentBundle (ERR-013). */
export function deserializeEntriesToBundle(entries: BayanFileEntry[]): AppResult<DocumentBundle> {
  const indexed = indexEntries(entries);
  if (!indexed.ok) return indexed;
  const meta = parseManifestAndDoc(indexed.value);
  if (!meta.ok) return meta;
  const pagesRes = parsePages(indexed.value, meta.value.document.pageOrder);
  if (!pagesRes.ok) return pagesRes;
  const validation = validateProject(meta.value.project, meta.value.document, Object.values(pagesRes.value));
  if (!validation.ok) {
    return err({ code: 'ValidationError', message: `Document invariant failure: ${validation.issues[0]?.message ?? 'unknown'}` });
  }
  return ok({ project: meta.value.project, document: meta.value.document, pages: pagesRes.value });
}

const DEFAULT_COL_WIDTH = 120;
const DEFAULT_ROW_HEIGHT = 32;

/** Convert an imported Excel sheet into a canonical TableEntity (P4.4). */
export function sheetToTableEntity(
  sheet: ImportedSheet,
  layerId: EntityId,
  drawingStyle: DrawingStylePreset,
  deps: IdTimeDeps,
  position: { x: number; y: number } = { x: 80, y: 80 },
): TableEntity {
  const allRows = sheet.headers.length > 0 ? [sheet.headers, ...sheet.rows] : sheet.rows;
  const rowCount = Math.max(1, allRows.length);
  const colCount = Math.max(1, ...allRows.map((r) => r.length));
  const cells: Record<string, { value: string; align: 'start' | 'center' | 'end' }> = {};
  for (let r = 0; r < allRows.length; r++) {
    const row = allRows[r] ?? [];
    for (let c = 0; c < colCount; c++) {
      cells[`${r}:${c}`] = { value: row[c] ?? '', align: 'start' };
    }
  }
  const base = newEntityBase(layerId, drawingStyle, 1, deps);
  return TableEntitySchema.parse({
    ...base,
    name: sheet.sheet_name || 'Table',
    type: 'table',
    rows: rowCount,
    columns: colCount,
    colWidths: Array.from({ length: colCount }, () => DEFAULT_COL_WIDTH),
    rowHeights: Array.from({ length: rowCount }, () => DEFAULT_ROW_HEIGHT),
    cells,
    transform: {
      ...defaultTransform(),
      x: position.x,
      y: position.y,
      width: colCount * DEFAULT_COL_WIDTH,
      height: rowCount * DEFAULT_ROW_HEIGHT,
    },
  });
}

/** Extract headers and data rows from a TableEntity for XLSX export (P4.4). */
export function tableEntityToSheet(table: TableEntity): { headers: string[]; rows: string[][] } {
  const headers: string[] = [];
  for (let c = 0; c < table.columns; c++) {
    const v = table.cells[`0:${c}`]?.value;
    headers.push(v !== undefined && v !== null ? String(v) : '');
  }
  const rows: string[][] = [];
  for (let r = 1; r < table.rows; r++) {
    const row: string[] = [];
    for (let c = 0; c < table.columns; c++) {
      const v = table.cells[`${r}:${c}`]?.value;
      row.push(v !== undefined && v !== null ? String(v) : '');
    }
    rows.push(row);
  }
  return { headers, rows };
}
