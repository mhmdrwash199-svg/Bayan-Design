import { describe, expect, it } from 'vitest';
import { computeRenderDiff, changedFields, deepEqual, needsRebuild, painterOrder } from './render-diff';
import { createLayer, newEntityBase } from '@bayan/document-model';
import { ShapeEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01GFX${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function shape(layerId: EntityId, overrides: Record<string, unknown> = {}) {
  return ShapeEntitySchema.parse({ ...newEntityBase(layerId, 'architect', 42, deps), type: 'shape', shapeKind: 'rect', ...overrides });
}

function pageWithShapes(n: number) {
  const layer = createLayer(deps);
  const entities: Record<string, ReturnType<typeof shape>> = {};
  for (let i = 0; i < n; i++) {
    const s = shape(layer.id, { name: `s${i}` });
    entities[s.id] = s;
  }
  return { layer, entities, order: Object.keys(entities) };
}

describe('computeRenderDiff', () => {
  it('emits add/remove/update ops (project.md §2.1 mirror semantics)', () => {
    const a = pageWithShapes(2);
    const b = pageWithShapes(3);
    const diff = computeRenderDiff(a.entities, b.entities);
    const removes = diff.ops.filter((o) => o.kind === 'remove');
    const adds = diff.ops.filter((o) => o.kind === 'add');
    expect(removes.length).toBe(2);
    expect(adds.length).toBe(3);
  });

  it('update ops carry changed field names and skip unchanged entities', () => {
    const a = pageWithShapes(1);
    const id = firstId(a.entities);
    const before = mustEntity(a.entities, id);
    const afterEntities: typeof a.entities = {
      [id]: { ...before, style: { ...before.style, opacity: 0.5 } },
    };
    const diff = computeRenderDiff(a.entities, afterEntities);
    const update = diff.ops.find((o) => o.kind === 'update');
    expect(update).toBeDefined();
    if (update?.kind === 'update') {
      expect(update.changed).toContain('style');
      expect(update.changed).toHaveLength(1);
    }
  });

  it('needsRebuild for geometry fields, false for paint-only changes', () => {
    expect(needsRebuild(['transform'])).toBe(true);
    expect(needsRebuild(['shapeKind'])).toBe(true);
    expect(needsRebuild(['points'])).toBe(true);
    expect(needsRebuild(['style'])).toBe(false);
    expect(needsRebuild(['name'])).toBe(false);
  });

  it('changedFields ignores id/type and detects nested style changes', () => {
    const a = pageWithShapes(1);
    const id = firstId(a.entities);
    const before = mustEntity(a.entities, id);
    const after = { ...before, style: { ...before.style, opacity: 0.2 } };
    expect(changedFields(before, after)).toEqual(['style']);
    expect(changedFields(before, { ...before })).toEqual([]);
  });
});

describe('deepEqual (JSON-like structural equality)', () => {
  it('treats undefined-valued keys as absent', () => {
    expect(deepEqual({ a: 1, b: undefined }, { a: 1 })).toBe(true);
  });
  it('distinguishes arrays from objects and different orders of arrays', () => {
    expect(deepEqual([1, 2], [1, 2])).toBe(true);
    expect(deepEqual([1, 2], [2, 1])).toBe(false);
    expect(deepEqual({ x: [1] }, { x: { 0: 1 } })).toBe(false);
  });
});

describe('painterOrder', () => {
  it('orders entities by layer entityOrder arrays (invariant 5: single source)', () => {
    const { layer, entities, order } = pageWithShapes(3);
    const pick = (i: number): string => {
      const id = order[i];
      if (id === undefined) throw new Error('missing order entry');
      return id;
    };
    const ordered = painterOrder(entities, [[pick(2), pick(0), pick(1)], []]);
    expect(ordered.map((e) => e.id)).toEqual([pick(2), pick(0), pick(1)]);
  });
});

/** noUncheckedIndexedAccess-safe helpers for test maps. */
function firstId(map: Record<string, unknown>): string {
  const id = Object.keys(map)[0];
  if (id === undefined) throw new Error('map is empty');
  return id;
}
function mustEntity<T>(map: Record<string, T>, id: string): T {
  const value = map[id];
  if (value === undefined) throw new Error(`missing entity ${id}`);
  return value;
}
