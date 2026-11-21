/** Command factory coverage: group/ungroup/reorder/style commands round-trip. */
import { describe, expect, it } from 'vitest';
import {
  HistoryEngine,
  addEntitiesCommand,
  updateStyleCommand,
  updateDrawingStyleCommand,
  groupCommand,
  ungroupCommand,
  reorderCommand,
} from './engine';
import { createProject, newEntityBase, ShapeEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01HC${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => 1700000000000 + counter,
};
const timeDeps = { id: deps.id, now: () => '2026-11-21T00:00:00.000Z' };

function must<T>(v: T | undefined | null, what = 'value'): T {
  if (v === undefined || v === null) throw new Error(`expected ${what} to be defined`);
  return v;
}
function pick<T>(list: T[], index: number): T {
  return must(list[index], `item ${index}`);
}
function pageOf(engine: HistoryEngine, pageId: EntityId) {
  return must(engine.document.pages[pageId], 'page');
}
function shape(layerId: EntityId) {
  return ShapeEntitySchema.parse({ ...newEntityBase(layerId, 'architect', 42, timeDeps), type: 'shape', shapeKind: 'rect' });
}

function engineWith(count: number) {
  const bundle = createProject(timeDeps);
  const pageId = bundle.document.pageOrder[0] as EntityId;
  const layerId = must(must(bundle.pages[pageId], 'page').layerOrder[0], 'layerId');
  const entities = Array.from({ length: count }, () => shape(layerId));
  const engine = new HistoryEngine(bundle, deps);
  engine.execute(addEntitiesCommand(entities, pageId, deps));
  return { engine, pageId, layerId, entities };
}

describe('style commands', () => {
  it('updateStyleCommand changes opacity and reverts', () => {
    const { engine, pageId, entities } = engineWith(1);
    const entity = pick(entities, 0);
    const after = { ...entity, style: { ...entity.style, opacity: 0.3 } };
    engine.execute(updateStyleCommand(pageId, entity.id, entity, after, undefined, deps));
    expect(pageOf(engine, pageId).entities[entity.id]?.style?.opacity).toBe(0.3);
    const undone = engine.undo();
    expect(must(undone, 'undone').pages[pageId]?.entities[entity.id]?.style?.opacity).toBe(1);
  });

  it('updateDrawingStyleCommand switches preset non-destructively (ERR-002)', () => {
    const { engine, pageId, entities } = engineWith(1);
    const entity = pick(entities, 0);
    const after = { ...entity, drawingStyle: { ...entity.drawingStyle, preset: 'artist' as const, roughness: 1.2 } };
    engine.execute(updateDrawingStyleCommand(pageId, entity.id, entity, after, deps));
    const styled = pageOf(engine, pageId).entities[entity.id];
    expect(styled?.drawingStyle.preset).toBe('artist');
    expect(styled?.transform).toEqual(entity.transform); // geometry untouched
    const undone = engine.undo();
    expect(must(undone, 'undone').pages[pageId]?.entities[entity.id]?.drawingStyle.preset).toBe('architect');
  });
});

describe('group/ungroup commands', () => {
  it('groupCommand undoes back to ungrouped', () => {
    const { engine, pageId, layerId, entities } = engineWith(2);
    const groupId = deps.id();
    engine.execute(groupCommand(pageId, [pick(entities, 0).id, pick(entities, 1).id], groupId, deps));
    expect(pageOf(engine, pageId).entities[groupId]?.type).toBe('group');
    const undone = engine.undo();
    const undonePage = must(undone, 'undone').pages[pageId];
    expect(undonePage?.entities[groupId]).toBeUndefined();
    expect(undonePage?.layers[layerId]?.entityOrder.length).toBe(2);
  });

  it('ungroupCommand round-trips through redo', () => {
    const { engine, pageId, layerId, entities } = engineWith(2);
    const groupId = deps.id();
    engine.execute(groupCommand(pageId, [pick(entities, 0).id, pick(entities, 1).id], groupId, deps));
    const groupEntity = pageOf(engine, pageId).entities[groupId];
    if (groupEntity?.type !== 'group') throw new Error('expected group');
    engine.execute(ungroupCommand(pageId, groupEntity, deps));
    expect(pageOf(engine, pageId).entities[groupId]).toBeUndefined();
    engine.undo();
    engine.redo();
    expect(pageOf(engine, pageId).entities[groupId]).toBeUndefined();
    expect(must(pageOf(engine, pageId).layers[layerId], 'layer').entityOrder.length).toBe(2);
  });
});

describe('reorder command', () => {
  it('moves and reverts to the original index', () => {
    const { engine, pageId, layerId, entities } = engineWith(3);
    const orderBefore = must(pageOf(engine, pageId).layers[layerId], 'layer').entityOrder;
    const moved = pick(entities, 2);
    engine.execute(reorderCommand(pageId, layerId, moved.id, 2, 0, deps));
    const orderAfter = must(pageOf(engine, pageId).layers[layerId], 'layer').entityOrder;
    expect(orderAfter[0]).toBe(moved.id);
    engine.undo();
    expect(must(pageOf(engine, pageId).layers[layerId], 'layer').entityOrder).toEqual(orderBefore);
  });
});


describe('default deps paths (branch coverage)', () => {
  it('command factories work without injected deps (Date.now default)', () => {
    const bundle = createProject(timeDeps);
    const pageId = bundle.document.pageOrder[0] as EntityId;
    const layerId = must(must(bundle.pages[pageId], 'page').layerOrder[0], 'layerId');
    const entity = shape(layerId);
    const engine = new HistoryEngine(bundle);
    engine.execute(addEntitiesCommand([entity], pageId));
    const after = { ...entity, style: { ...entity.style, opacity: 0.5 } };
    engine.execute(updateStyleCommand(pageId, entity.id, entity, after));
    engine.execute(updateDrawingStyleCommand(pageId, entity.id, entity, after));
    engine.execute(groupCommand(pageId, [entity.id], deps.id()));
    engine.execute(reorderCommand(pageId, layerId, entity.id, 0, 0));
    expect(engine.canUndo()).toBe(true);
    expect(engine.undo()).not.toBeNull();
  });

  it('engine honors maxEntries (stack eviction)', () => {
    const bundle = createProject(timeDeps);
    const pageId = bundle.document.pageOrder[0] as EntityId;
    const layerId = must(must(bundle.pages[pageId], 'page').layerOrder[0], 'layerId');
    const engine = new HistoryEngine(bundle, { maxEntries: 3 });
    for (let i = 0; i < 5; i++) {
      const entity = shape(layerId);
      engine.execute(addEntitiesCommand([entity], pageId, deps));
    }
    let undos = 0;
    while (engine.canUndo() && undos < 10) {
      engine.undo();
      undos++;
    }
    expect(undos).toBe(3); // evicted entries are lost
  });
});
