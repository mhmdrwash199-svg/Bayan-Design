/**
 * Pure diff computation between document snapshots (project.md §2.1: the
 * adapter mirrors document state; diffs drive minimal scene updates).
 */
import type { AnyCanvasEntity } from '@bayan/document-model';
import type { RenderDiff, RenderOp } from './types';

/** Entity fields that require a full object rebuild (vs simple set). */
const REBUILD_FIELDS = new Set([
  'shapeKind',
  'type',
  'points',
  'customPathData',
  'childIds',
  'connectorKind',
  'startArrow',
  'endArrow',
  'content',
  // typography: the Fabric Textbox must be rebuilt to pick up new metrics
  'fontFamily',
  'fontSize',
  'fontWeight',
  'textAlign',
  'lineHeight',
]);

/** Options-style comparison: returns changed top-level field names. */
export function changedFields(before: AnyCanvasEntity, after: AnyCanvasEntity): string[] {
  const changed: string[] = [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const key of keys) {
    if (key === 'id' || key === 'type') continue;
    const a = (before as unknown as Record<string, unknown>)[key];
    const b = (after as unknown as Record<string, unknown>)[key];
    if (!deepEqual(a, b)) changed.push(key);
  }
  return changed;
}

/** Structural equality for plain JSON-like values (order-sensitive arrays). */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false; // arrays never equal objects
  const aRec = a as Record<string, unknown>;
  const bRec = b as Record<string, unknown>;
  const aKeys = Object.keys(aRec).filter((k) => aRec[k] !== undefined);
  const bKeys = Object.keys(bRec).filter((k) => bRec[k] !== undefined);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((k) => deepEqual(aRec[k], bRec[k]));
}

/**
 * Compute ops mapping `before` -> `after` entity maps. Stable order: removals,
 * additions, updates (update includes the changed field names).
 */
export function computeRenderDiff(
  before: Record<string, AnyCanvasEntity>,
  after: Record<string, AnyCanvasEntity>,
): RenderDiff {
  const ops: RenderOp[] = [];

  for (const id of Object.keys(before)) {
    if (after[id] === undefined) ops.push({ kind: 'remove', entityId: id });
  }
  for (const [id, entity] of Object.entries(after)) {
    if (before[id] === undefined) ops.push({ kind: 'add', entityId: id, entity });
  }
  for (const [id, entity] of Object.entries(after)) {
    const prev = before[id];
    if (!prev) continue;
    const changed = changedFields(prev, entity);
    if (changed.length === 0) continue;
    ops.push({ kind: 'update', entityId: id, entity, changed });
  }

  return { ops };
}

/** True when an update op needs object rebuild instead of in-place set. */
export function needsRebuild(changed: readonly string[]): boolean {
  return changed.some((field) => {
    if (REBUILD_FIELDS.has(field)) return true;
    // nested geometry buckets
    return field === 'transform' || field === 'startPoint' || field === 'endPoint' || field === 'waypoints';
  });
}

/** Ordered entity list for rendering (layerOrder then zIndex-free painter order). */
export function painterOrder(
  entities: Record<string, AnyCanvasEntity>,
  layerEntityOrders: readonly string[][],
): AnyCanvasEntity[] {
  const ordered: AnyCanvasEntity[] = [];
  for (const order of layerEntityOrders) {
    for (const id of order) {
      const entity = entities[id];
      if (entity) ordered.push(entity);
    }
  }
  return ordered;
}
