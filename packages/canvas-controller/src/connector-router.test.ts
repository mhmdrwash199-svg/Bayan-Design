/** Connector router tests (P3.3): endpoints on anchors, reroute on move. */
import { describe, expect, it } from 'vitest';
import {
  anchorPoint,
  connectorBounds,
  elbowPoints,
  nearestAnchor,
  rerouteBoundConnectors,
  resolveEndpoints,
  routePoints,
} from './connector-router';
import { createProject, newEntityBase, ShapeEntitySchema } from '@bayan/document-model';
import type { WorldPoint } from '@bayan/shared-types';
import { ConnectorEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01CNX${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function rect(layerId: EntityId, x: number, y: number, name = 'rect') {
  return ShapeEntitySchema.parse({
    ...newEntityBase(layerId, 'architect', 42, deps),
    type: 'shape',
    shapeKind: 'rect',
    name,
    transform: { x, y, width: 100, height: 50, rotation: 0, scaleX: 1, scaleY: 1 },
  });
}

function connector(layerId: EntityId, overrides: Record<string, unknown> = {}) {
  return ConnectorEntitySchema.parse({
    ...newEntityBase(layerId, 'architect', 1, deps),
    type: 'connector',
    connectorKind: 'straight',
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 10, y: 10 },
    startBinding: null,
    endBinding: null,
    waypoints: [],
    startArrow: { kind: 'none' },
    endArrow: { kind: 'arrow', size: 8 },
    ...overrides,
  });
}

function bundleWithTwoRects() {
  const bundle = createProject(deps);
  const pageId = bundle.document.pageOrder[0] as EntityId;
  const page = bundle.pages[pageId];
  if (!page) throw new Error('page missing');
  const layerId = page.layerOrder[0] as EntityId;
  const a = rect(layerId, 0, 0, 'A');
  const b = rect(layerId, 300, 200, 'B');
  return { bundle, pageId, layerId, a, b };
}

describe('anchorPoint / nearestAnchor', () => {
  const box = { x: 0, y: 0, width: 100, height: 50 };
  it('returns anchor coordinates on the box perimeter', () => {
    expect(anchorPoint(box, 'top')).toEqual(wp(50, 0));
    expect(anchorPoint(box, 'right')).toEqual(wp(100, 25));
    expect(anchorPoint(box, 'bottom')).toEqual(wp(50, 50));
    expect(anchorPoint(box, 'left')).toEqual(wp(0, 25));
    expect(anchorPoint(box, 'center')).toEqual(wp(50, 25));
  });

  it('nearestAnchor picks the facing side', () => {
    expect(nearestAnchor(box, wp(500, 10))).toBe('right');
    expect(nearestAnchor(box, wp(-500, 10))).toBe('left');
    expect(nearestAnchor(box, wp(50, 900))).toBe('bottom');
    expect(nearestAnchor(box, wp(50, -900))).toBe('top');
  });
});

describe('resolveEndpoints (bindings)', () => {
  it('binds to the nearest anchors of the two entities', () => {
    const { layerId, a, b } = bundleWithTwoRects();
    const conn = connector(layerId, {
      startBinding: { entityId: a.id, anchor: 'right' },
      endBinding: { entityId: b.id, anchor: 'left' },
    });
    const entities: Record<string, typeof a> = { [a.id]: a, [b.id]: b };
    const endpoints = resolveEndpoints(conn, entities);
    expect(endpoints.start).toEqual({ x: 100, y: 25 }); // A right edge
    expect(endpoints.end).toEqual({ x: 300, y: 225 }); // B left edge
  });

  it('keeps stored endpoints for unbound connectors', () => {
    const { layerId } = bundleWithTwoRects();
    const conn = connector(layerId);
    const endpoints = resolveEndpoints(conn, {});
    expect(endpoints.start).toEqual({ x: 0, y: 0 });
    expect(endpoints.end).toEqual({ x: 10, y: 10 });
  });

  it('falls back to stored endpoints when a bound entity is missing', () => {
    const { layerId } = bundleWithTwoRects();
    const conn = connector(layerId, { startBinding: { entityId: '01GONE' as EntityId, anchor: 'right' } });
    const endpoints = resolveEndpoints(conn, {});
    expect(endpoints.start).toEqual({ x: 0, y: 0 });
  });
});

describe('routePoints per kind', () => {
  it('straight returns two points', () => {
    const { layerId } = bundleWithTwoRects();
    const points = routePoints(connector(layerId, { connectorKind: 'straight' }), {});
    expect(points).toHaveLength(2);
  });

  it('curved returns an s-curve with 4 points', () => {
    const { layerId } = bundleWithTwoRects();
    const points = routePoints(connector(layerId, { connectorKind: 'curved' }), {});
    expect(points).toHaveLength(4);
  });

  it('elbow returns an L-route', () => {
    const { layerId } = bundleWithTwoRects();
    const points = routePoints(connector(layerId, { connectorKind: 'elbow' }), {});
    expect(points.length).toBeGreaterThanOrEqual(3);
  });

  it('orthogonal returns a manhattan route', () => {
    const { layerId } = bundleWithTwoRects();
    const points = routePoints(connector(layerId, { connectorKind: 'orthogonal' }), {});
    expect(points.length).toBe(5);
  });
});

describe('elbowPoints directions', () => {
  it('routes horizontally-first from a right anchor', () => {
    const points = elbowPoints(wp(100, 25), wp(300, 225), 'right', 'left');
    expect(points[0]).toEqual(wp(100, 25));
    expect(points[points.length - 1]).toEqual(wp(300, 225));
  });
});

describe('rerouteBoundConnectors (ERR-005)', () => {
  it('updates bound connectors when a bound entity moves', () => {
    const { layerId, a, b } = bundleWithTwoRects();
    const conn = connector(layerId, {
      startBinding: { entityId: a.id, anchor: 'right' },
      endBinding: { entityId: b.id, anchor: 'left' },
    });
    const entities: Record<string, import('@bayan/document-model').AnyCanvasEntity> = {
      [a.id]: a,
      [b.id]: b,
      [conn.id]: conn,
    };
    const movedA = { ...a, transform: { ...a.transform, x: 500, y: 0 } };
    const updated = rerouteBoundConnectors(entities, [a.id], { [a.id]: movedA });
    expect(updated).toHaveLength(1);
    expect(updated[0]!.startPoint).toEqual({ x: 600, y: 25 }); // follows the move
    expect(updated[0]!.endPoint).toEqual({ x: 300, y: 225 });
  });

  it('ignores connectors not bound to moved entities', () => {
    const { layerId, a, b } = bundleWithTwoRects();
    const other = rect(layerId, 10, 10, 'other');
    const conn = connector(layerId, {
      startBinding: { entityId: other.id, anchor: 'right' },
      endBinding: { entityId: b.id, anchor: 'left' },
    });
    const entities: Record<string, typeof a | typeof b | typeof other | typeof conn> = {
      [a.id]: a,
      [b.id]: b,
      [other.id]: other,
      [conn.id]: conn,
    };
    const updated = rerouteBoundConnectors(
      entities as unknown as Record<string, import('@bayan/document-model').AnyCanvasEntity>,
      [a.id],
      { [a.id]: a as unknown as import('@bayan/document-model').AnyCanvasEntity },
    );
    expect(updated).toHaveLength(0);
  });
});

describe('connectorBounds', () => {
  it('derives bounds from transform', () => {
    const { a } = bundleWithTwoRects();
    expect(connectorBounds(a)).toEqual({ x: 0, y: 0, width: 100, height: 50 });
  });
});

function wp(x: number, y: number): WorldPoint {
  return { x, y } as WorldPoint;
}
