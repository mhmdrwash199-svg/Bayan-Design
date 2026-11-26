/**
 * Local project registry: keeps several Bayan projects on this machine so the
 * user can switch between them without losing work. Browser/Tauri WebView
 * storage only — the `.bayan` file stays the portable format (File > Save).
 */
import type { DocumentBundle } from '@bayan/document-model';
import { logger } from './logger';

const STORAGE_KEY = 'bayan:projects:v1';
const MAX_PROJECTS = 50;

export interface ProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  entityCount: number;
  pageCount: number;
}

function storageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function isBundle(value: unknown): value is DocumentBundle {
  const bundle = value as Partial<DocumentBundle> | null;
  if (!bundle || typeof bundle !== 'object') return false;
  return typeof bundle.project?.id === 'string' && Boolean(bundle.document) && Boolean(bundle.pages);
}

function readAll(): DocumentBundle[] {
  if (!storageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isBundle) : [];
  } catch (error) {
    logger.error('failed to read the project registry', error);
    return [];
  }
}

function writeAll(bundles: DocumentBundle[]): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bundles.slice(0, MAX_PROJECTS)));
  } catch (error) {
    // Quota exceeded must be visible in diagnostics, not silent (ERR-006).
    logger.error('failed to persist the project registry (storage quota?)', error);
  }
}

function countEntities(bundle: DocumentBundle): number {
  return Object.values(bundle.pages).reduce((sum, page) => sum + Object.keys(page.entities).length, 0);
}

/** True when a bundle has any entities worth keeping in the recent list. */
export function hasProjectContent(bundle: DocumentBundle): boolean {
  return countEntities(bundle) > 0;
}

/** Saved projects, most recently edited first. */
export function listProjects(): ProjectSummary[] {
  return readAll()
    .map((bundle) => ({
      id: bundle.project.id,
      name: bundle.project.name,
      updatedAt: bundle.project.updatedAt,
      entityCount: countEntities(bundle),
      pageCount: Object.keys(bundle.pages).length,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function readProject(id: string): DocumentBundle | null {
  return readAll().find((bundle) => bundle.project.id === id) ?? null;
}

/** Insert or refresh one project snapshot (called on autosave and on switch). */
export function saveProjectSnapshot(bundle: DocumentBundle): void {
  const updated: DocumentBundle = {
    ...bundle,
    project: { ...bundle.project, updatedAt: new Date().toISOString() },
  };
  const others = readAll().filter((item) => item.project.id !== updated.project.id);
  writeAll([updated, ...others]);
}

export function renameProject(id: string, name: string): void {
  const next = readAll().map((bundle) =>
    bundle.project.id === id
      ? { ...bundle, project: { ...bundle.project, name, updatedAt: new Date().toISOString() } }
      : bundle,
  );
  writeAll(next);
}

export function deleteProject(id: string): void {
  writeAll(readAll().filter((bundle) => bundle.project.id !== id));
}
