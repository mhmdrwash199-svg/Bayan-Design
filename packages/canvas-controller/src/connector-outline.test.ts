/** Exact arrow attachment geometry: real shape outlines, not bounding boxes. */
import { describe, expect, it } from 'vitest';
import { boundaryPointFor, edgeBindingAt, outlineForEntity } from './connector-outline';
import type { EdgeBindingHit } from './connector-outline';
import type { OutlineBox } from './connector-outline';
import { createProject, newEntityBase, ShapeEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity, ShapeEntity } from '@bayan/document-model';
import type { EntityId, WorldPoint } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01OUT${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-25T00:00:00.000Z',
};

function shape(kind: ShapeEntity['shapeKind'], box: OutlineBox): AnyCanvasEntity {
  const bundle = createProject(deps);
  const page = bundle.pages[bundle.document.pageOrder[0] as EntityId];
  if (!page) throw new Error('page missing');
  const layerId = page.layerOrder[0] as EntityId;
  return ShapeEntitySchema.parse({
    ...newEntityBase(layerId, 'architect', 7, deps),
    type: 'shape',
    shapeKind: kind,
    name: kind,
    transform: { x: box.x, y: box.y, width: box.width, height: box.height, rotation: 0, scaleX: 1, scaleY: 1 },
  });
}

function wp(x: number, y: number): WorldPoint {
  return { x, y } as WorldPoint;
}

const RECT: OutlineBox = { x: 0, y: 0, width: 100, height: 50 };
const SQUARE: OutlineBox = { x: 0, y: 0, width: 100, height: 100 };

function expectPoint(actual: WorldPoint, x: number, y: number): void {
  expect(actual.x).toBeCloseTo(x, 4);
  expect(actual.y).toBeCloseTo(y, 4);
}

describe('boundaryPointFor (rect)', () => {
  it('lands on the facing edge', () => {
    expectPoint(boundaryPointFor(RECT, wp(500, 25)), 100, 25);
    expectPoint(boundaryPointFor(RECT, wp(-500, 25)), 0, 25);
    expectPoint(boundaryPointFor(RECT, wp(50, -500)), 50, 0);
  });

  it('lands on the corner when the ray points at it', () => {
    expectPoint(boundaryPointFor(RECT, wp(200, 100)), 100, 50);
  });

  it('returns the right edge for a target at the centre', () => {
    expectPoint(boundaryPointFor(RECT, wp(50, 25)), 100, 25);
  });

  it('stays on the boundary for a far-away target', () => {
    const hit = boundaryPointFor(RECT, wp(50, -1000));
    expectPoint(hit, 50, 0);
    expect(hit.x).toBeGreaterThanOrEqual(0);
    expect(hit.x).toBeLessThanOrEqual(100);
  });
});

describe('boundaryPointFor (ellipse)', () => {
  it('follows the circle, not the box corner', () => {
    const hit = boundaryPointFor(SQUARE, wp(150, 150), 'ellipse');
    expectPoint(hit, 85.3553, 85.3553);
  });

  it('hits the right edge for a centre point', () => {
    expectPoint(boundaryPointFor(SQUARE, wp(50, 50), 'ellipse'), 100, 50);
  });
});

describe('boundaryPointFor (polygons)', () => {
  const diamond = shape('diamond', SQUARE);
  const triangle = shape('triangle', SQUARE);
  const cloud = shape('cloud', SQUARE);

  it('outlineForEntity picks the real outline per shape kind', () => {
    expect(Array.isArray(outlineForEntity(diamond))).toBe(true);
    expect(outlineForEntity(triangle)).toHaveLength(3);
    expect(outlineForEntity(shape('circle', SQUARE))).toBe('ellipse');
    expect(outlineForEntity(shape('rect', SQUARE))).toBe('rect');
  });

  it('diamond lands on its vertices', () => {
    expectPoint(boundaryPointFor(SQUARE, wp(200, 50), outlineForEntity(diamond)), 100, 50);
    expectPoint(boundaryPointFor(SQUARE, wp(50, -200), outlineForEntity(diamond)), 50, 0);
  });

  it('diamond clamps an inside point to the slanted edge', () => {
    // Bounding-box maths would return (100, 66.7); the diamond edge is at (87.5, 62.5).
    expectPoint(boundaryPointFor(SQUARE, wp(80, 60), outlineForEntity(diamond)), 87.5, 62.5);
  });

  it('triangle lands on the base', () => {
    expectPoint(boundaryPointFor(SQUARE, wp(50, 500), outlineForEntity(triangle)), 50, 100);
  });

  it('cloud lands on its curved outline, inside the box', () => {
    const hit = boundaryPointFor(SQUARE, wp(200, 50), outlineForEntity(cloud));
    expect(hit.x).toBeGreaterThan(90);
    expect(hit.x).toBeLessThan(100);
    expect(hit.y).toBeCloseTo(50, 0);
  });
});

function hitOrThrow(hit: EdgeBindingHit | null): EdgeBindingHit {
  if (!hit) throw new Error('expected a binding hit');
  return hit;
}

describe('edgeBindingAt', () => {
  it('binds a rectangle point to its edge with a relative offset', () => {
    const rect = shape('rect', RECT);
    const hit = hitOrThrow(edgeBindingAt(wp(95, 25), { [rect.id]: rect }));
    expectPoint(hit.point, 100, 25);
    expect(hit.binding.offset).toEqual({ nx: 1, ny: 0.5 });
  });

  it('binds a diamond point to the diamond edge (not the box edge)', () => {
    const diamond = shape('diamond', SQUARE);
    expectPoint(hitOrThrow(edgeBindingAt(wp(80, 60), { [diamond.id]: diamond })).point, 87.5, 62.5);
  });

  it('binds a near-corner point on the slanted edge', () => {
    const diamond = shape('diamond', SQUARE);
    expectPoint(hitOrThrow(edgeBindingAt(wp(105, 5), { [diamond.id]: diamond })).point, 77.5, 27.5);
  });

  it('binds a cloud point to its outline', () => {
    const cloud = shape('cloud', SQUARE);
    const hit = hitOrThrow(edgeBindingAt(wp(105, 50), { [cloud.id]: cloud }));
    expect(hit.point.x).toBeLessThan(100);
    expect(hit.point.x).toBeGreaterThan(85);
  });

  it('returns null far from every entity', () => {
    const rect = shape('rect', RECT);
    expect(edgeBindingAt(wp(900, 900), { [rect.id]: rect })).toBeNull();
  });

  it('does not bind a point deep inside a large shape', () => {
    const big = shape('rect', { x: 0, y: 0, width: 300, height: 200 });
    expect(edgeBindingAt(wp(150, 100), { [big.id]: big })).toBeNull();
  });

  it('still binds a point close to the inside edge', () => {
    const big = shape('rect', { x: 0, y: 0, width: 300, height: 200 });
    expectPoint(hitOrThrow(edgeBindingAt(wp(150, 195), { [big.id]: big })).point, 150, 200);
  });
});
