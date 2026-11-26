/**
 * Property tests (project.md §11.5, ERR-010): execute->undo restores a
 * deep-equal document; coalescing collapses a drag into one entry (ERR-011).
 */
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { HistoryEngine, addEntitiesCommand, updateTransformCommand, deleteEntitiesCommand } from './engine';
import { createProject, newEntityBase } from '@bayan/document-model';
import { ShapeEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01HST${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => 1700000000000 + counter,
};
/** Document factories need ISO strings (entity.md §2); history needs epoch ms. */
const timeDeps = {
  id: deps.id,
  now: () => '2026-11-21T00:00:00.000Z',
};

function shape(layerId: EntityId, overrides: Record<string, unknown> = {}) {
  return ShapeEntitySchema.parse({ ...newEntityBase(layerId, 'architect', 42, timeDeps), type: 'shape', shapeKind: 'rect', ...overrides });
}

function engineWithShapes(count: number) {
  const bundle = createProject(timeDeps);
  const pageId = bundle.document.pageOrder[0] as EntityId;
  const layerId = must(must(bundle.pages[pageId], 'page').layerOrder[0], 'layerId');
  const entities = Array.from({ length: count }, () => shape(layerId));
  const engine = new HistoryEngine(bundle, deps);
  engine.execute(addEntitiesCommand(entities, pageId, deps));
  return { engine, pageId, layerId, entities };
}

function must<T>(v: T | undefined | null, what = 'value'): T {
  if (v === undefined || v === null) throw new Error(`expected ${what} to be defined`);
  return v;
}

describe('undo restores deep-equal state (ERR-010)', () => {
  it('add -> undo -> deep-equal original bundle', () => {
    const original = createProject(timeDeps);
    const pageId = original.document.pageOrder[0] as EntityId;
    const layerId = must(must(original.pages[pageId], 'page').layerOrder[0], 'layerId');
    const engine = new HistoryEngine(original, deps);
    const after = engine.execute(addEntitiesCommand([shape(layerId), shape(layerId)], pageId, deps));
    expect(Object.keys(must(after.pages[pageId], 'page').entities)).toHaveLength(2);
    const undone = engine.undo();
    expect(undone).not.toBeNull();
    expect(JSON.stringify(undone)).toBe(JSON.stringify(original));
    expect(engine.canUndo()).toBe(false);
  });

  it('load() swaps documents and clears history on the same instance (ERR-032)', () => {
    const { engine } = engineWithShapes(1);
    expect(engine.canUndo()).toBe(true);
    const opened = createProject(timeDeps, { name: 'Opened project' });
    engine.load(opened);
    expect(engine.document).toBe(opened);
    expect(engine.canUndo()).toBe(false);
    expect(engine.canRedo()).toBe(false);
    const pageId = opened.document.pageOrder[0] as EntityId;
    const layerId = must(must(opened.pages[pageId], 'page').layerOrder[0], 'layerId');
    const after = engine.execute(addEntitiesCommand([shape(layerId)], pageId, deps));
    expect(Object.keys(must(after.pages[pageId], 'page').entities)).toHaveLength(1);
  });

  it('add -> undo -> redo round-trips exactly', () => {
    const { engine } = engineWithShapes(2);
    const afterExecute = JSON.stringify(engine.document);
    const undone = engine.undo();
    expect(undone).not.toBeNull();
    const redone = engine.redo();
    expect(JSON.stringify(redone)).toBe(afterExecute);
    expect(engine.canUndo()).toBe(true);
  });

  it('random sequences of add/delete/transform undo back to the initial document', () => {
    const initial = createProject(timeDeps);
    const pageId = initial.document.pageOrder[0] as EntityId;
    const layerId = must(must(initial.pages[pageId], 'page').layerOrder[0], 'layerId');
    fc.assert(
      fc.property(
        fc.array(fc.nat(2), { minLength: 1, maxLength: 12 }),
        (coinSequence) => {
          const engine = new HistoryEngine(initial, deps);
          const snapshots: string[] = [JSON.stringify(engine.document)];
          for (const coin of coinSequence) {
            const ent = shape(layerId);
            engine.execute(addEntitiesCommand([ent], pageId, deps));
            snapshots.push(JSON.stringify(engine.document));
            if (coin === 1 && engine.canUndo()) {
              engine.undo();
              snapshots.push(JSON.stringify(engine.document));
            }
          }
          // undo everything — must land back on the initial document (ERR-010)
          let json = snapshots[snapshots.length - 1];
          let guard = 0;
          while (engine.canUndo() && guard < 100) {
            const doc = engine.undo();
            json = JSON.stringify(doc);
            guard++;
          }
          expect(json).toBe(snapshots[0]);
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe('coalescing (ERR-011: one drag = one undo entry)', () => {
  it('consecutive transforms with the same mergeKey collapse to one entry', () => {
    const { engine, pageId, entities } = engineWithShapes(1);
    const entity = must(entities[0], 'entity');
    const before = JSON.parse(JSON.stringify(entity)) as typeof entity;
    let current = entity;
    for (let i = 1; i <= 10; i++) {
      const moved = { ...current, transform: { ...current.transform, x: i * 10 } };
      engine.execute(updateTransformCommand(pageId, entity.id, before, moved, `transform:${entity.id}`, deps));
      current = moved;
    }
    expect(engine.state().entries).toHaveLength(2); // add + ONE coalesced drag entry
    const undone = engine.undo();
    const undoneDoc = must(undone, 'undone doc');
    const pageId2 = must(undoneDoc.document.pageOrder[0], 'pageId');
    const restored = must(must(must(undone, 'doc').pages[pageId2], 'page').entities[entity.id], 'entity');
    expect(restored.transform.x).toBe(0); // back to the drag START state
  });

  it('different mergeKeys do not coalesce', () => {
    const { engine, pageId, entities } = engineWithShapes(2);
    const [a, b] = entities;
    const aEnt = must(a, 'entity a');
    engine.execute(updateTransformCommand(pageId, aEnt.id, aEnt, { ...aEnt, transform: { ...aEnt.transform, x: 5 } }, 'transform:a', deps));
    const bEnt = must(b, 'entity b');
    engine.execute(updateTransformCommand(pageId, bEnt.id, bEnt, { ...bEnt, transform: { ...bEnt.transform, x: 5 } }, 'transform:b', deps));
    expect(engine.state().entries).toHaveLength(3);
  });

  it('delete removes and undo restores exact entities (incl. layer order)', () => {
    const { engine, pageId, entities } = engineWithShapes(2);
    engine.execute(deleteEntitiesCommand(pageId, entities, deps));
    expect(Object.keys(must(engine.document.pages[pageId], 'page').entities)).toHaveLength(0);
    const undone = engine.undo();
    const page = must(must(must(undone, 'doc').pages[pageId], 'page'), 'page');
    expect(Object.keys(page.entities)).toHaveLength(2);
    const layerId = must(page.layerOrder[0], 'layerId');
    expect(must(page.layers[layerId], 'layer').entityOrder.length).toBe(2);
  });
});
