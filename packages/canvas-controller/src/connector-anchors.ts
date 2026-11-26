/**
 * Discrete connection points around bindable shapes (edges + corners).
 * Connector endpoints and arrow heads snap to these points, which makes the
 * attachment predictable on classroom boards and planning canvases alike.
 */
import type { EntityId, WorldPoint } from '@bayan/shared-types';
import type { AnchorBinding, AnyCanvasEntity } from '@bayan/document-model';
import { boundaryPointFor, outlineForEntity } from './connector-outline';

export interface ShapeAnchor {
  entityId: EntityId;
  /** Named anchors resolve to exact box edges; corners use a custom offset. */
  anchor: AnchorBinding['anchor'];
  offset?: { nx: number; ny: number };
  point: WorldPoint;
}

interface UnitAnchor {
  anchor: 'top' | 'right' | 'bottom' | 'left';
  nx: number;
  ny: number;
}

const EDGE_ANCHORS: readonly UnitAnchor[] = [
  { anchor: 'top', nx: 0.5, ny: 0 },
  { anchor: 'right', nx: 1, ny: 0.5 },
  { anchor: 'bottom', nx: 0.5, ny: 1 },
  { anchor: 'left', nx: 0, ny: 0.5 },
];

const CORNER_POINTS: ReadonlyArray<{ nx: number; ny: number }> = [
  { nx: 0, ny: 0 },
  { nx: 1, ny: 0 },
  { nx: 1, ny: 1 },
  { nx: 0, ny: 1 },
];

const BINDABLE_TYPES: ReadonlySet<AnyCanvasEntity['type']> = new Set([
  'shape',
  'frame',
  'table',
  'image',
  'group',
]);

const MIN_SIZE = 1e-6;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function isBindableEntity(entity: AnyCanvasEntity, excludeId?: EntityId): boolean {
  return entity.visible && entity.id !== excludeId && BINDABLE_TYPES.has(entity.type);
}

/** Whether the outline follows the bounding box for every cardinal midpoint. */
function hasRectangularAnchors(entity: AnyCanvasEntity): boolean {
  if (entity.type !== 'shape') return true;
  return entity.shapeKind === 'rect' || entity.shapeKind === 'rounded-rect' || entity.shapeKind === 'square' ||
    entity.shapeKind === 'circle' || entity.shapeKind === 'ellipse';
}

function samePoint(a: WorldPoint, b: WorldPoint): boolean {
  return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1;
}

function customAnchor(entity: AnyCanvasEntity, point: WorldPoint): ShapeAnchor {
  const t = entity.transform;
  return {
    entityId: entity.id,
    anchor: 'custom',
    offset: {
      nx: clamp01(t.width <= MIN_SIZE ? 0 : (point.x - t.x) / t.width),
      ny: clamp01(t.height <= MIN_SIZE ? 0 : (point.y - t.y) / t.height),
    },
    point,
  };
}

/** All connection points of one entity (empty for non-bindable types). */
export function anchorsForEntity(entity: AnyCanvasEntity): ShapeAnchor[] {
  if (!isBindableEntity(entity)) return [];
  const box = {
    x: entity.transform.x,
    y: entity.transform.y,
    width: entity.transform.width,
    height: entity.transform.height,
  };
  if (box.width <= MIN_SIZE || box.height <= MIN_SIZE) return [];
  const outline = outlineForEntity(entity);
  const rectangular = hasRectangularAnchors(entity);
  const candidates: ShapeAnchor[] = [];
  const add = (candidate: ShapeAnchor): void => {
    if (candidates.some((existing) => samePoint(existing.point, candidate.point))) return;
    candidates.push(candidate);
  };
  for (const edge of EDGE_ANCHORS) {
    const target = { x: box.x + edge.nx * box.width, y: box.y + edge.ny * box.height } as WorldPoint;
    const point = boundaryPointFor(box, target, outline);
    add(rectangular ? { entityId: entity.id, anchor: edge.anchor, point } : customAnchor(entity, point));
  }
  for (const corner of CORNER_POINTS) {
    const target = { x: box.x + corner.nx * box.width, y: box.y + corner.ny * box.height } as WorldPoint;
    add(customAnchor(entity, boundaryPointFor(box, target, outline)));
  }
  return candidates;
}

/** Every visible anchor dot, topmost entities first. */
export function anchorPointsFor(
  entities: Record<string, AnyCanvasEntity>,
  excludeId?: EntityId,
): ShapeAnchor[] {
  const points: ShapeAnchor[] = [];
  for (const entity of Object.values(entities)) {
    if (!isBindableEntity(entity, excludeId)) continue;
    points.push(...anchorsForEntity(entity));
  }
  return points;
}

/**
 * Nearest anchor within `tolerance` world units. Edge midpoints win ties so a
 * drag toward the middle of a side prefers the clean named anchor.
 */
export function nearestAnchorPoint(
  point: WorldPoint,
  entities: Record<string, AnyCanvasEntity>,
  tolerance: number,
  excludeId?: EntityId,
): ShapeAnchor | null {
  let best: ShapeAnchor | null = null;
  let bestDistance = tolerance;
  for (const candidate of anchorPointsFor(entities, excludeId)) {
    const distance = Math.hypot(candidate.point.x - point.x, candidate.point.y - point.y);
    if (distance > tolerance || (best !== null && distance >= bestDistance)) continue;
    best = candidate;
    bestDistance = distance;
  }
  return best;
}

/** Stored binding for a chosen anchor dot. */
export function bindingForAnchor(anchor: ShapeAnchor): AnchorBinding {
  if (anchor.anchor === 'custom') {
    return { entityId: anchor.entityId, anchor: 'custom', offset: anchor.offset };
  }
  return { entityId: anchor.entityId, anchor: anchor.anchor };
}
