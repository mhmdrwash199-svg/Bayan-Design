/** Operations tests: structural copies preserve untouched parts; fixes applied. */
import { describe, expect, it } from 'vitest';
import { createProject, newEntityBase, createLayer, createPage, createDocument } from './factories';
import type { DocumentBundle } from './factories';
import { ShapeEntitySchema, GroupEntitySchema } from './entities';
import type { PageEntity } from './document';
import { addEntities, removeEntities, updateEntity, reorderInLayer, groupEntities, ungroupEntities, touchProject } from './operations';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01OPS${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function must<T>(v: T | undefined | null, what = 'value'): T {
  if (v === undefined || v === null) throw new Error(`expected ${what} to be defined`);
  return v;
}

function shape(layerId: EntityId, overrides: Record<string, unknown> = {}) {
  return ShapeEntitySchema.parse({ ...newEntityBase(layerId, 'architect', 42, deps), type: 'shape', shapeKind: 'rect', ...overrides });
}

function pageOf(bundle: DocumentBundle, pageId: EntityId): PageEntity {
  return must(bundle.pages[pageId], 'page');
}

function pick<T>(list: T[], index: number): T {
  return must(list[index], `item ${index}`);
}

function bundleWithShapes(count: number) {
  const bundle = createProject(deps);
  const pageId = bundle.document.pageOrder[0] as EntityId;
  const layerId = pageOf(bundle, pageId).layerOrder[0] as EntityId;
  const entities = Array.from({ length: count }, () => shape(layerId));
  const next = addEntities(bundle, pageId, entities);
  return { bundle: next, pageId, layerId, entities };
}

describe('addEntities', () => {
  it('adds entities and appends layer order without mutating the original', () => {
    const bundle = createProject(deps);
    const pageId = bundle.document.pageOrder[0] as EntityId;
    const layerId = pageOf(bundle, pageId).layerOrder[0] as EntityId;
    const entity = shape(layerId);
    const next = addEntities(bundle, pageId, [entity]);
    expect(Object.keys(pageOf(next, pageId).entities)).toHaveLength(1);
    expect(pageOf(bundle, pageId).entities[entity.id]).toBeUndefined(); // original untouched
    expect(must(pageOf(next, pageId).layers[layerId], 'layer').entityOrder).toContain(entity.id);
  });

  it('rejects duplicate ids and missing layers', () => {
    const { bundle, pageId, entities } = bundleWithShapes(1);
    const entity = pick(entities, 0);
    expect(() => addEntities(bundle, pageId, [entity])).toThrow(/already exists/);
    expect(() => addEntities(bundle, '01MISSINGPAGE' as EntityId, [entity])).toThrow(/missing/);
    const badLayer = shape('01NOLAYER' as EntityId);
    expect(() => addEntities(bundle, pageId, [badLayer])).toThrow(/layer/);
  });
});

describe('removeEntities', () => {
  it('removes entities and prunes layer order + parent childIds', () => {
    const { bundle, pageId, layerId, entities } = bundleWithShapes(2);
    const a = pick(entities, 0);
    const b = pick(entities, 1);
    const groupId = deps.id();
    const grouped = groupEntities(bundle, pageId, [a.id, b.id], groupId);
    const after = removeEntities(grouped, pageId, [b.id]);
    const group = pageOf(after, pageId).entities[groupId];
    if (group?.type !== 'group') throw new Error('group missing');
    expect(group.childIds).toEqual([a.id]);
    expect(must(pageOf(after, pageId).layers[layerId], 'layer').entityOrder).not.toContain(b.id);
    expect(pageOf(after, pageId).entities[b.id]).toBeUndefined();
  });
});

describe('updateEntity', () => {
  it('merges a patch without touching other entities', () => {
    const { bundle, pageId, entities } = bundleWithShapes(2);
    const a = pick(entities, 0);
    const b = pick(entities, 1);
    const next = updateEntity(bundle, pageId, a.id, { name: 'Renamed' });
    const nextPage = pageOf(next, pageId);
    expect(nextPage.entities[a.id]?.name).toBe('Renamed');
    expect(nextPage.entities[b.id]?.name).toBe('Entity');
    expect(() => updateEntity(bundle, pageId, '01NOPE' as EntityId, {})).toThrow(/missing/);
  });
});

describe('reorderInLayer', () => {
  it('moves an entity to the target index', () => {
    const { bundle, pageId, layerId, entities } = bundleWithShapes(3);
    const order = must(pageOf(bundle, pageId).layers[layerId], 'layer').entityOrder;
    const moved = pick(entities, 2);
    const next = reorderInLayer(bundle, pageId, layerId, moved.id, 0);
    const nextOrder = must(pageOf(next, pageId).layers[layerId], 'layer').entityOrder;
    expect(nextOrder[0]).toBe(moved.id);
    expect(nextOrder.length).toBe(order.length);
  });
});

describe('groupEntities / ungroupEntities', () => {
  it('groups: children re-parented, group takes first slot', () => {
    const { bundle, pageId, layerId, entities } = bundleWithShapes(2);
    const a = pick(entities, 0);
    const b = pick(entities, 1);
    const groupId = deps.id();
    const grouped = groupEntities(bundle, pageId, [a.id, b.id], groupId);
    const group = pageOf(grouped, pageId).entities[groupId];
    if (group?.type !== 'group') throw new Error('group missing');
    expect(group.childIds).toHaveLength(2);
    expect(pageOf(grouped, pageId).entities[a.id]?.parentId).toBe(groupId);
    const order = must(pageOf(grouped, pageId).layers[layerId], 'layer').entityOrder;
    expect(order).toContain(groupId);
    expect(order).not.toContain(a.id);
  });

  it('ungroups: children restored to the layer order', () => {
    const { bundle, pageId, layerId, entities } = bundleWithShapes(2);
    const a = pick(entities, 0);
    const b = pick(entities, 1);
    const groupId = deps.id();
    const grouped = groupEntities(bundle, pageId, [a.id, b.id], groupId);
    const ungrouped = ungroupEntities(grouped, pageId, groupId);
    expect(pageOf(ungrouped, pageId).entities[groupId]).toBeUndefined();
    const order = must(pageOf(ungrouped, pageId).layers[layerId], 'layer').entityOrder;
    expect(order).toContain(a.id);
    expect(order).toContain(b.id);
    expect(pageOf(ungrouped, pageId).entities[a.id]?.parentId).toBeNull();
  });

  it('group validates children exist', () => {
    const { bundle, pageId } = bundleWithShapes(1);
    expect(() => groupEntities(bundle, pageId, ['01NOPE' as EntityId], deps.id())).toThrow(/missing|no children/);
  });
});

describe('touchProject', () => {
  it('stamps updatedAt without changing identity', () => {
    const bundle = createProject(deps);
    const next = touchProject(bundle, () => '2026-11-22T00:00:00.000Z');
    expect(next.project.updatedAt).toBe('2026-11-22T00:00:00.000Z');
    expect(next.project.id).toBe(bundle.project.id);
  });
});

describe('layer creation helper', () => {
  it('createLayer yields a valid layer', () => {
    const layer = createLayer(deps);
    expect(layer.name).toBe('Layer 1');
    expect(layer.opacity).toBe(1);
    expect(layer.entityOrder).toEqual([]);
  });

  it('group schema parses standalone groups', () => {
    const layer = createLayer(deps);
    const group = GroupEntitySchema.parse({
      ...newEntityBase(layer.id, 'architect', 1, deps),
      type: 'group',
      childIds: [],
    });
    expect(group.type).toBe('group');
  });
});

describe('factory defaults (branch coverage)', () => {
  it('createProject works with zero args (defaults path)', () => {
    const bundle = createProject();
    const pageId = must(bundle.document.pageOrder[0], 'pageId');
    expect(must(bundle.pages[pageId], 'page').name).toBe('Page 1');
    expect(bundle.project.name).toBe('Untitled Project');
  });

  it('createLayer and createPage accept zero args', () => {
    expect(createLayer().visible).toBe(true);
    expect(createPage().name).toBe('Page 1');
  });

  it('createDocument accepts a cartoonist preset', () => {
    const { document } = createDocument(undefined, 'cartoonist');
    expect(document.defaultDrawingStyle).toBe('cartoonist');
  });
});
