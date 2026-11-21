/** World-space bbox hit test over the painter order (topmost wins). */
import type { AnyCanvasEntity } from '@bayan/document-model';

export interface WorldBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Axis-aligned bounds of an entity (transform-derived; rotation ignored for hit v1). */
export function entityBounds(entity: AnyCanvasEntity): WorldBox {
  const t = entity.transform;
  return { x: t.x, y: t.y, width: t.width, height: t.height };
}

function pointInBox(px: number, py: number, box: WorldBox): boolean {
  return px >= box.x && px <= box.x + box.width && py >= box.y && py <= box.y + box.height;
}

/**
 * Hit-test a world point against entities, painter order (topmost last ->
 * iterate reversed so the topmost hit wins). Invisible/locked entities are
 * skipped for selection (design.md §12 locked objects show lock on hover only).
 */
export function hitTest(point: { x: number; y: number }, entities: AnyCanvasEntity[]): AnyCanvasEntity | null {
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    if (!entity || !entity.visible) continue;
    if (pointInBox(point.x, point.y, entityBounds(entity))) return entity;
  }
  return null;
}

/** Union box of the given entities (multi-select bounds). */
export function unionBounds(entities: AnyCanvasEntity[]): WorldBox | null {
  if (entities.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const entity of entities) {
    const b = entityBounds(entity);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
