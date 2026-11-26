/**
 * Exact arrow attachment geometry. An arrow endpoint snaps to the point where
 * the ray from the shape's centre crosses its REAL outline — polygon edges for
 * diamonds/triangles/clouds, an ellipse for circles — never the bounding box.
 */
import type { EntityId, WorldPoint } from '@bayan/shared-types';
import { isPolygonalShape, polygonPointsFor } from '@bayan/document-model';
import type { AnchorBinding, AnyCanvasEntity } from '@bayan/document-model';

export interface OutlineBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface UnitPoint {
  x: number;
  y: number;
}

/** rect, an ellipse, or an explicit outline in unit space (0..1). */
export type BoundaryOutline = 'rect' | 'ellipse' | UnitPoint[];

const RECT_UNIT: UnitPoint[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

/** Fabric's Triangle spans the full box: apex top-centre, base along the bottom. */
const TRIANGLE_UNIT: UnitPoint[] = [
  { x: 0.5, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

/** Real outline of an entity (polygonal shapes use their drawn points). */
export function outlineForEntity(entity: AnyCanvasEntity): BoundaryOutline {
  if (entity.type !== 'shape') return 'rect';
  if (entity.shapeKind === 'circle' || entity.shapeKind === 'ellipse') return 'ellipse';
  if (entity.shapeKind === 'triangle') return TRIANGLE_UNIT;
  return isPolygonalShape(entity.shapeKind) ? polygonPointsFor(entity) : 'rect';
}

function entityBox(entity: AnyCanvasEntity): OutlineBox {
  const t = entity.transform;
  return { x: t.x, y: t.y, width: t.width, height: t.height };
}

/** Farthest ray/segment crossing along +t (concave outlines like clouds). */
function polygonBoundary(box: OutlineBox, dx: number, dy: number, points: UnitPoint[]): WorldPoint | null {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const world = points.map((p) => ({ x: box.x + p.x * box.width, y: box.y + p.y * box.height }));
  let best = -1;
  for (let i = 0; i < world.length; i++) {
    const a = world[i];
    const b = world[(i + 1) % world.length];
    if (!a || !b) continue;
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const denom = dx * ey - dy * ex;
    if (Math.abs(denom) < 1e-9) continue;
    const t = ((a.x - cx) * ey - (a.y - cy) * ex) / denom;
    const u = ((a.x - cx) * dy - (a.y - cy) * dx) / denom;
    if (t > best && u >= -1e-9 && u <= 1 + 1e-9) best = t;
  }
  return best < 0 ? null : ({ x: cx + best * dx, y: cy + best * dy } as WorldPoint);
}

/**
 * Point where the ray from the box centre toward `target` crosses the outline.
 * Falls back to the bounding box when the outline is degenerate.
 */
export function boundaryPointFor(box: OutlineBox, target: WorldPoint, outline: BoundaryOutline = 'rect'): WorldPoint {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const halfW = Math.max(box.width / 2, 1e-6);
  const halfH = Math.max(box.height / 2, 1e-6);
  const dx = target.x - cx;
  const dy = target.y - cy;
  if (dx === 0 && dy === 0) return { x: cx + halfW, y: cy } as WorldPoint;
  if (outline === 'ellipse') {
    const t = 1 / Math.sqrt((dx / halfW) ** 2 + (dy / halfH) ** 2);
    return { x: cx + t * dx, y: cy + t * dy } as WorldPoint;
  }
  const points = Array.isArray(outline) ? outline : RECT_UNIT;
  const hit = polygonBoundary(box, dx, dy, points);
  return hit ?? ({ x: cx + halfW, y: cy + halfH } as WorldPoint);
}

/** Entity types an arrow may attach to (edges only make sense on these). */
const BINDABLE_TYPES = new Set<AnyCanvasEntity['type']>(['shape', 'frame', 'table', 'image', 'group']);

export interface EdgeBindingHit {
  entityId: EntityId;
  /** Exact point on the target's outline, in world space. */
  point: WorldPoint;
  /** Stored binding: relative border position so it survives moves/resizes. */
  binding: AnchorBinding;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function pointInBox(point: WorldPoint, box: OutlineBox): boolean {
  return point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height;
}

function distanceBetween(a: WorldPoint, b: WorldPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Find the topmost bindable entity under (or within `pad` of) `point` and bind
 * to the exact point on its outline. Used when drawing or dragging an arrow
 * endpoint so arrows stick to real shape edges instead of floating.
 */
export function edgeBindingAt(
  point: WorldPoint,
  entities: Record<string, AnyCanvasEntity>,
  pad = 12,
  excludeId?: EntityId,
): EdgeBindingHit | null {
  const candidates = Object.values(entities)
    .filter((e) => e.visible && e.id !== excludeId && BINDABLE_TYPES.has(e.type))
    .reverse();
  for (const candidate of candidates) {
    const box = entityBox(candidate);
    const inflated = { x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 };
    if (!pointInBox(point, inflated)) continue;
    const edge = boundaryPointFor(box, point, outlineForEntity(candidate));
    // A point deep inside a large shape is not touching its border: binding it
    // would yank an arrow drawn across the shape onto the far edge.
    if (pointInBox(point, box) && distanceBetween(point, edge) > pad) continue;
    const nx = box.width === 0 ? 0 : (edge.x - box.x) / box.width;
    const ny = box.height === 0 ? 0 : (edge.y - box.y) / box.height;
    return {
      entityId: candidate.id,
      point: edge,
      binding: { entityId: candidate.id, anchor: 'custom', offset: { nx: clamp01(nx), ny: clamp01(ny) } },
    };
  }
  return null;
}
