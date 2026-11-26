/** Connection points used by arrow endpoint snapping (feedback round 3). */
import { describe, expect, it } from 'vitest';
import { anchorsForEntity, bindingForAnchor, nearestAnchorPoint } from './connector-anchors';
import { newEntityBase, ShapeEntitySchema, ConnectorEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity } from '@bayan/document-model';
import type { EntityId, WorldPoint } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01ANC${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-26T00:00:00.000Z',
};

function shape(kind: 'rect' | 'ellipse' | 'triangle', overrides: Record<string, unknown> = {}) {
  return ShapeEntitySchema.parse({
    ...newEntityBase('01LAYER000000000000000000' as EntityId, 'architect', 42, deps),
    type: 'shape',
    shapeKind: kind,
    transform: { x: 0, y: 0, width: 100, height: 50, rotation: 0, scaleX: 1, scaleY: 1 },
    ...overrides,
  });
}

function connector(): AnyCanvasEntity {
  return ConnectorEntitySchema.parse({
    ...newEntityBase('01LAYER000000000000000000' as EntityId, 'architect', 1, deps),
    type: 'connector',
    connectorKind: 'straight',
    startPoint: { x: 0, y: 0 },
    endPoint: { x: 10, y: 10 },
    startBinding: null,
    endBinding: null,
    waypoints: [],
    startArrow: { kind: 'none' },
    endArrow: { kind: 'arrow' },
  });
}

function near(actual: WorldPoint, x: number, y: number): boolean {
  return Math.abs(actual.x - x) < 0.01 && Math.abs(actual.y - y) < 0.01;
}

describe('anchorsForEntity', () => {
  it('offers four edge midpoints and four corners on a rectangle', () => {
    const anchors = anchorsForEntity(shape('rect'));
    expect(anchors).toHaveLength(8);
    const byName = Object.fromEntries(anchors.map((a) => [a.anchor, a.point]));
    expect(byName['top']).toEqual({ x: 50, y: 0 });
    expect(byName['right']).toEqual({ x: 100, y: 25 });
    expect(byName['bottom']).toEqual({ x: 50, y: 50 });
    expect(byName['left']).toEqual({ x: 0, y: 25 });
    expect(anchors.filter((a) => a.anchor === 'custom')).toHaveLength(4);
  });

  it('keeps ellipse corner dots on the real outline', () => {
    const corners = anchorsForEntity(shape('ellipse')).filter((a) => a.anchor === 'custom');
    expect(corners).toHaveLength(4);
    expect(corners.some((c) => near(c.point, 50 + 50 / Math.SQRT2, 25 + 25 / Math.SQRT2))).toBe(true);
    for (const corner of corners) {
      const nx = (corner.point.x - 50) / 50;
      const ny = (corner.point.y - 25) / 25;
      expect(nx * nx + ny * ny).toBeCloseTo(1, 5);
    }
  });

  it('uses custom offsets for polygon midpoints (no floating named anchors)', () => {
    const anchors = anchorsForEntity(shape('triangle'));
    expect(anchors.length).toBeGreaterThanOrEqual(6);
    expect(anchors.every((a) => a.anchor === 'custom')).toBe(true);
  });

  it('skips hidden entities and non-bindable connectors', () => {
    expect(anchorsForEntity(shape('rect', { visible: false }))).toEqual([]);
    expect(anchorsForEntity(connector())).toEqual([]);
  });
});

describe('nearestAnchorPoint', () => {
  const entity = shape('rect');
  const entities = { [entity.id]: entity };

  it('snaps to the top midpoint inside the tolerance', () => {
    const hit = nearestAnchorPoint({ x: 53, y: 3 } as WorldPoint, entities, 12);
    expect(hit?.anchor).toBe('top');
    expect(hit?.point).toEqual({ x: 50, y: 0 });
    if (!hit) throw new Error('expected anchor');
    expect(bindingForAnchor(hit)).toEqual({ entityId: entity.id, anchor: 'top' });
  });

  it('returns a custom binding on a corner', () => {
    const hit = nearestAnchorPoint({ x: 2, y: 2 } as WorldPoint, entities, 12);
    expect(hit?.anchor).toBe('custom');
    expect(hit?.offset).toEqual({ nx: 0, ny: 0 });
  });

  it('returns null beyond the tolerance or for an excluded entity', () => {
    expect(nearestAnchorPoint({ x: 50, y: 25 } as WorldPoint, entities, 12)).toBeNull();
    expect(nearestAnchorPoint({ x: 50, y: 0 } as WorldPoint, entities, 12, entity.id)).toBeNull();
  });
});
