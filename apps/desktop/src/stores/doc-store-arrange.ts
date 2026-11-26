/**
 * Arrange actions (align / distribute / lock) for a multi-selection.
 * Every action is ONE history command so undo restores the whole arrangement.
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import type { HistoryEngine } from '@bayan/history-engine';
import { updateEntity } from '@bayan/document-model';
import type { AnyCanvasEntity, DocumentBundle } from '@bayan/document-model';
import type { StoreApi } from './doc-store-actions';
import { commitTransition } from './doc-store-actions';

export type AlignAxis = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';
export type DistributeAxis = 'horizontal' | 'vertical';

interface TransformPatch {
  id: EntityId;
  before: AnyCanvasEntity['transform'];
  after: AnyCanvasEntity['transform'];
}

function selectedEntities(api: StoreApi): { pageId: EntityId; entities: AnyCanvasEntity[] } {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  const entities = selectedIds
    .map((id) => page?.entities[id])
    .filter((e): e is AnyCanvasEntity => e !== undefined && e.visible);
  return { pageId: activePageId, entities };
}

function applyPatches(doc: DocumentBundle, pageId: EntityId, patches: TransformPatch[], useAfter: boolean): DocumentBundle {
  let next = doc;
  for (const patch of patches) {
    next = updateEntity(next, pageId, patch.id, { transform: useAfter ? patch.after : patch.before });
  }
  return next;
}

function runTransformPatches(api: StoreApi, engine: HistoryEngine, pageId: EntityId, patches: TransformPatch[], label: string): void {
  if (patches.length === 0) return;
  const prev = engine.document;
  engine.execute({
    id: `cmd-arrange-${createId()}` as EntityId,
    label,
    timestamp: Date.now(),
    apply: (doc) => applyPatches(doc, pageId, patches, true),
    revert: (doc) => applyPatches(doc, pageId, patches, false),
  });
  commitTransition(api, engine, prev, pageId);
}

function unionBox(entities: AnyCanvasEntity[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const e of entities) {
    minX = Math.min(minX, e.transform.x);
    minY = Math.min(minY, e.transform.y);
    maxX = Math.max(maxX, e.transform.x + e.transform.width);
    maxY = Math.max(maxY, e.transform.y + e.transform.height);
  }
  return { minX, minY, maxX, maxY };
}

function alignDelta(axis: AlignAxis, box: ReturnType<typeof unionBox>, t: AnyCanvasEntity['transform']): { dx: number; dy: number } {
  if (axis === 'left') return { dx: box.minX - t.x, dy: 0 };
  if (axis === 'right') return { dx: box.maxX - (t.x + t.width), dy: 0 };
  if (axis === 'centerX') return { dx: (box.minX + box.maxX) / 2 - (t.x + t.width / 2), dy: 0 };
  if (axis === 'top') return { dx: 0, dy: box.minY - t.y };
  if (axis === 'bottom') return { dx: 0, dy: box.maxY - (t.y + t.height) };
  return { dx: 0, dy: (box.minY + box.maxY) / 2 - (t.y + t.height / 2) };
}

/** Align every selected entity to the selection bounds (2+ entities). */
export function actionAlignSelected(api: StoreApi, engine: HistoryEngine, axis: AlignAxis): void {
  const { pageId, entities } = selectedEntities(api);
  if (entities.length < 2) return;
  const box = unionBox(entities);
  const patches = entities.map((entity) => {
    const { dx, dy } = alignDelta(axis, box, entity.transform);
    return { id: entity.id, before: entity.transform, after: { ...entity.transform, x: entity.transform.x + dx, y: entity.transform.y + dy } };
  });
  runTransformPatches(api, engine, pageId, patches, `Align ${axis}`);
}

/** Space selected entities evenly between the first and last on one axis. */
export function actionDistributeSelected(api: StoreApi, engine: HistoryEngine, axis: DistributeAxis): void {
  const { pageId, entities } = selectedEntities(api);
  if (entities.length < 3) return;
  const horizontal = axis === 'horizontal';
  const sorted = [...entities].sort((a, b) =>
    horizontal ? a.transform.x - b.transform.x : a.transform.y - b.transform.y,
  );
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) return;
  const start = horizontal ? first.transform.x + first.transform.width : first.transform.y + first.transform.height;
  const end = horizontal ? last.transform.x : last.transform.y;
  const inner = sorted.slice(1, -1);
  const totalSize = inner.reduce((sum, e) => sum + (horizontal ? e.transform.width : e.transform.height), 0);
  const gap = (end - start - totalSize) / (inner.length + 1);
  let cursor = start + gap;
  const patches: TransformPatch[] = inner.map((entity) => {
    const after = horizontal
      ? { ...entity.transform, x: cursor }
      : { ...entity.transform, y: cursor };
    cursor += (horizontal ? entity.transform.width : entity.transform.height) + gap;
    return { id: entity.id, before: entity.transform, after };
  });
  runTransformPatches(api, engine, pageId, patches, `Distribute ${axis}`);
}

/** Lock or unlock every selected entity (locks if any is unlocked). */
export function actionToggleSelectedLock(api: StoreApi, engine: HistoryEngine): void {
  const { pageId, entities } = selectedEntities(api);
  if (entities.length === 0) return;
  const shouldLock = entities.some((e) => !e.locked);
  const prev = engine.document;
  engine.execute({
    id: `cmd-lock-all-${createId()}` as EntityId,
    label: shouldLock ? 'Lock selection' : 'Unlock selection',
    timestamp: Date.now(),
    apply: (doc) => {
      let next = doc;
      for (const e of entities) next = updateEntity(next, pageId, e.id, { locked: shouldLock });
      return next;
    },
    revert: (doc) => {
      let next = doc;
      for (const e of entities) next = updateEntity(next, pageId, e.id, { locked: e.locked });
      return next;
    },
  });
  commitTransition(api, engine, prev, pageId);
}

/** Select every visible entity on the active page (Ctrl+A). */
export function actionSelectAll(api: StoreApi): void {
  const { bundle, activePageId } = api.get();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const ids = page.layerOrder.flatMap((layerId) => page.layers[layerId]?.entityOrder ?? []);
  api.set({ selectedIds: ids.filter((id) => page.entities[id]?.visible === true) });
}
