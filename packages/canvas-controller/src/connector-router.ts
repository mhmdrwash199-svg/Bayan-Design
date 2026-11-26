/**
 * ConnectorRouter (P3.3): computes connector geometry per kind
 * (straight/curved/elbow/orthogonal/flowchart/relationship per entity.md §5).
 * Pure functions. Invariant (project.md §11.5): endpoints always lie on the
 * bound entities' anchor points.
 */
import type { EntityId } from '@bayan/shared-types';
import type { WorldPoint } from '@bayan/shared-types';
import { branchAltEnd, branchFork } from '@bayan/document-model';
import type { AnyCanvasEntity, ConnectorEntity } from '@bayan/document-model';
import { boundaryPointFor, outlineForEntity } from './connector-outline';

export interface WorldBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Axis-aligned bounds of an entity (transform-derived). */
export function connectorBounds(entity: AnyCanvasEntity): WorldBox {
  const t = entity.transform;
  return { x: t.x, y: t.y, width: t.width, height: t.height };
}

export type AnchorName = 'top' | 'right' | 'bottom' | 'left' | 'center';

/** Anchor point of a box by name (entity.md §5 AnchorBinding anchors). */
export function anchorPoint(box: WorldBox, anchor: AnchorName): WorldPoint {
  switch (anchor) {
    case 'top':
      return { x: box.x + box.width / 2, y: box.y } as WorldPoint;
    case 'right':
      return { x: box.x + box.width, y: box.y + box.height / 2 } as WorldPoint;
    case 'bottom':
      return { x: box.x + box.width / 2, y: box.y + box.height } as WorldPoint;
    case 'left':
      return { x: box.x, y: box.y + box.height / 2 } as WorldPoint;
    case 'center':
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 } as WorldPoint;
  }
}


/** Nearest anchor (top/right/bottom/left) of a box to a target point. */
export function nearestAnchor(box: WorldBox, target: WorldPoint): AnchorName {
  const center = anchorPoint(box, 'center');
  const dx = target.x - center.x;
  const dy = target.y - center.y;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'bottom' : 'top';
}

export interface BindingEndpoints {
  start: WorldPoint;
  end: WorldPoint;
  startAnchor: AnchorName;
  endAnchor: AnchorName;
}

/**
 * Resolve endpoints for a connector given its bindings and the entity map.
 * Unbound ends keep their stored startPoint/endPoint.
 */
export function resolveEndpoints(
  connector: ConnectorEntity,
  entities: Record<string, AnyCanvasEntity>,
): BindingEndpoints {
  const resolve = (
    binding: ConnectorEntity['startBinding'],
    fallback: WorldPoint,
    fallbackAnchor: AnchorName,
    otherEnd: WorldPoint,
  ): { point: WorldPoint; anchor: AnchorName } => {
    if (!binding) return { point: fallback, anchor: fallbackAnchor };
    const target = entities[binding.entityId];
    if (!target) return { point: fallback, anchor: fallbackAnchor };
    const box = connectorBounds(target);
    if (binding.anchor === 'custom' && binding.offset) {
      // The offset stores a border-relative target; re-project it onto the real
      // outline so polygon shapes keep the arrow on their edge after moves.
      const offsetPoint = { x: box.x + binding.offset.nx * box.width, y: box.y + binding.offset.ny * box.height } as WorldPoint;
      return { point: boundaryPointFor(box, offsetPoint, outlineForEntity(target)), anchor: nearestAnchor(box, otherEnd) };
    }
    // 'custom' without offset still falls back to the nearest facing anchor
    const anchor: AnchorName = binding.anchor === 'custom' ? nearestAnchor(box, otherEnd) : binding.anchor;
    return { point: anchorPoint(box, anchor), anchor };
  };
  const startResolved = resolve(connector.startBinding, connector.startPoint as WorldPoint, 'center', connector.endPoint as WorldPoint);
  const endResolved = resolve(connector.endBinding, connector.endPoint as WorldPoint, 'center', connector.startPoint as WorldPoint);
  return {
    start: startResolved.point,
    end: endResolved.point,
    startAnchor: startResolved.anchor,
    endAnchor: endResolved.anchor,
  };
}

/** Polyline points for a connector kind (renderer draws polylines/curves). */
export function routePoints(connector: ConnectorEntity, entities: Record<string, AnyCanvasEntity>): WorldPoint[] {
  const { start, end } = resolveEndpoints(connector, entities);
  switch (connector.connectorKind) {
    case 'straight':
    case 'double-arrow':
    case 'relationship':
      return [start, end];
    case 'branch':
      return [start, branchFork(start, end) as WorldPoint, end];
    case 'curved':
      return curvedPoints(start, end);
    case 'elbow':
    case 'flowchart':
      return elbowPoints(start, end, nearestAnchor(bboxOf(start), end), nearestAnchor(bboxOf(end), start));
    case 'orthogonal':
      return orthogonalPoints(start, end);
  }
}

/** Second arm endpoint of a branch arrow (stored waypoint or default mirror). */
export function branchAltPoint(connector: ConnectorEntity, entities: Record<string, AnyCanvasEntity>): WorldPoint {
  const stored = connector.waypoints[0];
  if (stored) return stored as WorldPoint;
  const { start, end } = resolveEndpoints(connector, entities);
  return branchAltEnd(start, end) as WorldPoint;
}

/** Every stroked polyline of a connector (a branch arrow has two arms). */
export function connectorSegments(connector: ConnectorEntity, entities: Record<string, AnyCanvasEntity>): WorldPoint[][] {
  const route = routePoints(connector, entities);
  if (connector.connectorKind !== 'branch') return [route];
  const fork = route[1] ?? route[0];
  return fork ? [route, [fork, branchAltPoint(connector, entities)]] : [route];
}

function bboxOf(point: WorldPoint): WorldBox {
  return { x: point.x, y: point.y, width: 0, height: 0 };
}

/** S-curve control midpoint (renderer draws quadratic through it). */
function curvedPoints(start: WorldPoint, end: WorldPoint): WorldPoint[] {
  const midX = (start.x + end.x) / 2;
  return [start, { x: midX, y: start.y } as WorldPoint, { x: midX, y: end.y } as WorldPoint, end];
}

/** L-shaped elbow through the two anchors' common axis. */
export function elbowPoints(start: WorldPoint, end: WorldPoint, startAnchor: AnchorName, endAnchor: AnchorName): WorldPoint[] {
  const horizontalFirst = startAnchor === 'left' || startAnchor === 'right';
  if (horizontalFirst) {
    const midX = startAnchor === 'right' ? Math.max(start.x, end.x) + 20 : Math.min(start.x, end.x) - 20;
    if (endAnchor === 'left' || endAnchor === 'right') {
      return [start, { x: midX, y: start.y } as WorldPoint, { x: midX, y: end.y } as WorldPoint, end];
    }
    return [start, { x: midX, y: start.y } as WorldPoint, { x: midX, y: end.y } as WorldPoint, { x: end.x, y: end.y } as WorldPoint, end];
  }
  const midY = startAnchor === 'bottom' ? Math.max(start.y, end.y) + 20 : Math.min(start.y, end.y) - 20;
  if (endAnchor === 'top' || endAnchor === 'bottom') {
    return [start, { x: start.x, y: midY } as WorldPoint, { x: end.x, y: midY } as WorldPoint, end];
  }
  return [start, { x: start.x, y: midY } as WorldPoint, { x: end.x, y: midY } as WorldPoint, end];
}

/** Fully orthogonal 3-segment route (manhattan). */
export function orthogonalPoints(start: WorldPoint, end: WorldPoint): WorldPoint[] {
  const midX = (start.x + end.x) / 2;
  return [
    start,
    { x: midX, y: start.y } as WorldPoint,
    { x: midX, y: end.y } as WorldPoint,
    { x: end.x, y: end.y } as WorldPoint,
    end,
  ];
}

/**
 * Recompute all connectors bound to the moved entities (ERR-005 fix inside the
 * transform pipeline): returns updated connector entities with refreshed
 * endpoints. Pure — the caller commits via one history command.
 */
export function rerouteBoundConnectors(
  entities: Record<string, AnyCanvasEntity>,
  movedIds: readonly EntityId[],
  movedMap: Record<string, AnyCanvasEntity>,
): ConnectorEntity[] {
  const world = { ...entities, ...movedMap };
  const moved = new Set<string>(movedIds);
  const updated: ConnectorEntity[] = [];
  for (const entity of Object.values(world)) {
    if (entity.type !== 'connector') continue;
    const touchesMoved =
      (entity.startBinding !== null && moved.has(entity.startBinding.entityId)) ||
      (entity.endBinding !== null && moved.has(entity.endBinding.entityId));
    if (!touchesMoved) continue;
    const endpoints = resolveEndpoints(entity, world);
    updated.push({ ...entity, startPoint: endpoints.start, endPoint: endpoints.end });
  }
  return updated;
}
