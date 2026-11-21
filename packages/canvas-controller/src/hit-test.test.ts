import { describe, expect, it } from 'vitest';
import { entityBounds, hitTest, unionBounds } from './hit-test';
import { worldCenter, centerOnRect } from './camera';
import { createProject, newEntityBase, createLayer, ShapeEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01HIT${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function shape(layerId: EntityId, overrides: Record<string, unknown> = {}) {
  return ShapeEntitySchema.parse({
    ...newEntityBase(layerId, 'architect', 42, deps),
    type: 'shape',
    shapeKind: 'rect',
    transform: { x: 0, y: 0, width: 100, height: 50, rotation: 0, scaleX: 1, scaleY: 1 },
    ...overrides,
  });
}

describe('hitTest (P2.4 selection)', () => {
  it('returns the topmost (last in painter order) hit', () => {
    const layer = createLayer(deps);
    const a = shape(layer.id, { name: 'a' });
    const b = shape(layer.id, { name: 'b' });
    const hit = hitTest({ x: 50, y: 25 }, [a, b]);
    expect(hit?.id).toBe(b.id);
  });

  it('misses outside bounds and skips invisible entities', () => {
    const layer = createLayer(deps);
    const visible = shape(layer.id, { name: 'v' });
    const hidden = shape(layer.id, { name: 'h', visible: false });
    expect(hitTest({ x: 200, y: 200 }, [visible, hidden])).toBeNull();
    expect(hitTest({ x: 50, y: 25 }, [visible, hidden])?.id).toBe(visible.id);
  });

  it('entityBounds derives from transform', () => {
    const layer = createLayer(deps);
    const s = shape(layer.id);
    expect(entityBounds(s)).toEqual({ x: 0, y: 0, width: 100, height: 50 });
  });
});

describe('unionBounds', () => {
  it('unions multiple entity bounds', () => {
    const layer = createLayer(deps);
    const a = shape(layer.id);
    const b = shape(layer.id, { transform: { x: 150, y: 75, width: 50, height: 50, rotation: 0, scaleX: 1, scaleY: 1 } });
    const union = unionBounds([a, b]);
    expect(union).toEqual({ x: 0, y: 0, width: 200, height: 125 });
  });

  it('returns null for an empty selection', () => {
    expect(unionBounds([])).toBeNull();
  });
});

describe('camera helpers', () => {
  it('worldCenter returns the camera position', () => {
    expect(worldCenter({ x: 5, y: 7, zoom: 2 })).toEqual({ x: 5, y: 7 });
  });

  it('centerOnRect centers on the rect at 100%', () => {
    expect(centerOnRect({ x: 0, y: 0, width: 200, height: 100 })).toEqual({ x: 100, y: 50, zoom: 1 });
  });
});

describe('project fixture sanity', () => {
  it('createProject provides a usable default page for canvas wiring', () => {
    const bundle = createProject(deps);
    const pageId = bundle.document.pageOrder[0] as EntityId;
    expect(bundle.pages[pageId]).toBeDefined();
    expect(newEntityBase(pageId, 'artist', 1, deps).visible).toBe(true);
  });
});
