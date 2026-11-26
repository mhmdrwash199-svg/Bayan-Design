/**
 * World-space hit testing over the painter order (topmost wins).
 * Shapes respond through their bounds; connectors respond only near their
 * actual route, so a diagonal arrow never steals clicks in its empty bbox.
 */
import type { AnyCanvasEntity, ConnectorEntity } from '@bayan/document-model';
import { connectorSegments } from './connector-router';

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

/** Distance from a point to a segment (world units). */
function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function hitsConnector(
  point: { x: number; y: number },
  connector: ConnectorEntity,
  entitiesById: Record<string, AnyCanvasEntity>,
  tolerance: number,
): boolean {
  for (const route of connectorSegments(connector, entitiesById)) {
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1];
      const b = route[i];
      if (!a || !b) continue;
      if (distanceToSegment(point.x, point.y, a.x, a.y, b.x, b.y) <= tolerance) return true;
    }
  }
  return false;
}

export interface HitTestOptions {
  /** Click tolerance around a connector route, in world units. */
  tolerance?: number;
}

/** Thin shapes (lines, small stamps) get a clickable halo so a precise click still lands. */
const MIN_HIT_SIZE = 14;

function hitBox(entity: AnyCanvasEntity): WorldBox {
  const box = entityBounds(entity);
  const padX = Math.max(0, (MIN_HIT_SIZE - box.width) / 2);
  const padY = Math.max(0, (MIN_HIT_SIZE - box.height) / 2);
  if (padX === 0 && padY === 0) return box;
  return { x: box.x - padX, y: box.y - padY, width: box.width + padX * 2, height: box.height + padY * 2 };
}

/**
 * Hit-test a world point against entities, painter order (topmost last ->
 * iterate reversed so the topmost hit wins). Invisible entities are skipped;
 * locked entities are still returned (callers may show them but not move them).
 */
export function hitTest(
  point: { x: number; y: number },
  entities: AnyCanvasEntity[],
  options: HitTestOptions = {},
): AnyCanvasEntity | null {
  const tolerance = options.tolerance ?? 8;
  const entitiesById: Record<string, AnyCanvasEntity> = {};
  for (const entity of entities) entitiesById[entity.id] = entity;
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    if (!entity || !entity.visible) continue;
    if (entity.type === 'connector') {
      if (hitsConnector(point, entity, entitiesById, tolerance)) return entity;
      continue;
    }
    if (pointInBox(point.x, point.y, hitBox(entity))) return entity;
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
