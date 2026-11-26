/** Corner-radius, polygon sides and star depth ("shape geometry") actions. */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import type { HistoryEngine } from '@bayan/history-engine';
import { updateEntity } from '@bayan/document-model';
import type { AnyCanvasEntity, ShapeEntity } from '@bayan/document-model';
import type { StoreApi } from './doc-store-actions';
import { commitTransition } from './doc-store-actions';

const RECTANGLE_KINDS = new Set(['rect', 'rounded-rect', 'square']);
const POLYGONAL_KINDS = new Set(['polygon', 'star']);
const ROUNDED_RADIUS = 16;
const MIN_SIDES = 3;
const MAX_SIDES = 24;

/**
 * Rounded vs sharp corners. Only rectangular kinds have corners to round, so
 * other shapes are left untouched (the control is hidden for them).
 */
export function applyEdgePatch(
  engine: HistoryEngine,
  pageId: EntityId,
  id: EntityId,
  entity: AnyCanvasEntity,
  edges: 'sharp' | 'rounded',
): void {
  if (entity.type !== 'shape' || !RECTANGLE_KINDS.has(entity.shapeKind)) return;
  // Squares keep their equal-side kind; only the corner radius toggles.
  const shapeKind = entity.shapeKind === 'square' ? 'square' : edges === 'rounded' ? 'rounded-rect' : 'rect';
  const cornerRadius = edges === 'rounded' ? ROUNDED_RADIUS : undefined;
  engine.execute({
    id: `cmd-edge-${createId()}` as EntityId,
    label: 'Toggle edges',
    timestamp: Date.now(),
    apply: (doc) => updateEntity(doc, pageId, id, { shapeKind, cornerRadius }),
    revert: (doc) => updateEntity(doc, pageId, id, { shapeKind: entity.shapeKind, cornerRadius: entity.cornerRadius }),
  });
}

/** Geometry controls shared by the polygon and star tools. */
export interface ShapeGeometryPatch {
  sides?: number;
  innerRadiusRatio?: number;
}

/**
 * Polygon side count / star point depth. Only regular polygon and star kinds
 * respond; fixed silhouettes (diamond, cross, …) keep their canonical outline.
 */
function geometryPatch(shape: ShapeEntity, patch: ShapeGeometryPatch): Partial<ShapeEntity> | null {
  const next: Partial<ShapeEntity> = {};
  if (patch.sides !== undefined) {
    next.sides = Math.min(MAX_SIDES, Math.max(MIN_SIDES, Math.round(patch.sides)));
  }
  if (patch.innerRadiusRatio !== undefined && shape.shapeKind === 'star') {
    next.innerRadiusRatio = Math.min(0.9, Math.max(0.1, patch.innerRadiusRatio));
  }
  return Object.keys(next).length === 0 ? null : next;
}

export function actionUpdateShapeGeometry(api: StoreApi, engine: HistoryEngine, patch: ShapeGeometryPatch): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page || selectedIds.length === 0) return;
  const prev = engine.document;
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (!entity || entity.type !== 'shape' || !POLYGONAL_KINDS.has(entity.shapeKind)) continue;
    const next = geometryPatch(entity, patch);
    if (!next) continue;
    engine.execute({
      id: `cmd-geometry-${createId()}` as EntityId,
      label: 'Shape geometry',
      timestamp: Date.now(),
      mergeKey: `geometry:${id}`,
      apply: (doc) => updateEntity(doc, activePageId, id, next),
      revert: (doc) =>
        updateEntity(doc, activePageId, id, { sides: entity.sides, innerRadiusRatio: entity.innerRadiusRatio }),
    });
  }
  commitTransition(api, engine, prev, activePageId);
}

/**
 * Explicit corner radius for selected rectangles (0 = sharp). Kept separate
 * from the edges toggle so the user can pick how round a box is.
 */
export function actionUpdateCornerRadius(api: StoreApi, engine: HistoryEngine, radius: number): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page || selectedIds.length === 0) return;
  const clamped = Math.max(0, Math.round(radius));
  const prev = engine.document;
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (!entity || entity.type !== 'shape' || !RECTANGLE_KINDS.has(entity.shapeKind)) continue;
    const rounded = clamped > 0;
    const shapeKind = entity.shapeKind === 'square' ? 'square' : rounded ? 'rounded-rect' : 'rect';
    const cornerRadius = rounded ? clamped : undefined;
    engine.execute({
      id: `cmd-radius-${createId()}` as EntityId,
      label: 'Corner radius',
      timestamp: Date.now(),
      mergeKey: `radius:${id}`,
      apply: (doc) => updateEntity(doc, activePageId, id, { shapeKind, cornerRadius }),
      revert: (doc) => updateEntity(doc, activePageId, id, { shapeKind: entity.shapeKind, cornerRadius: entity.cornerRadius }),
    });
  }
  commitTransition(api, engine, prev, activePageId);
}
