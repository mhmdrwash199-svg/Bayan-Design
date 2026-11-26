/**
 * Inspector + arrangement actions (P3.5): style patches, grouping, duplication, Z-order.
 * Split from doc-store-actions.ts for the file-size rule (project.md §9.4).
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import { addEntitiesCommand, updateStyleCommand, groupCommand, ungroupCommand } from '@bayan/history-engine';
import type { HistoryEngine } from '@bayan/history-engine';
import { updateEntity } from '@bayan/document-model';
import type { AnyCanvasEntity, DocumentBundle } from '@bayan/document-model';
import type { StoreApi } from './doc-store-actions';
import { commitTransition } from './doc-store-actions';

/** Inspector style patch (P3.5): one command per selection change-batch. */
export function actionUpdateSelectedStyle(
  api: StoreApi,
  engine: HistoryEngine,
  patch: { opacity?: number; fillColor?: string | null; strokeColor?: string; strokeWidth?: number; lineJoin?: 'miter' | 'round' },
): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const prev = engine.document;
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (!entity) continue;
    const style = applyStylePatch(entity.style, patch);
    engine.execute(updateStyleCommand(activePageId, id, entity, { ...entity, style }, `inspector:${id}`, { now: () => Date.now() }));
  }
  commitTransition(api, engine, prev, activePageId);
}

function applyStylePatch(
  style: AnyCanvasEntity['style'],
  patch: { opacity?: number; fillColor?: string | null; strokeColor?: string; strokeWidth?: number; lineJoin?: 'miter' | 'round' },
): AnyCanvasEntity['style'] {
  const next = { ...style };
  if (patch.opacity !== undefined) next.opacity = Math.max(0, Math.min(1, patch.opacity));
  if (patch.fillColor !== undefined) {
    next.fill = patch.fillColor === null ? null : { kind: 'solid', color: patch.fillColor };
  }
  if (patch.strokeColor !== undefined && next.stroke) {
    next.stroke = { ...next.stroke, color: patch.strokeColor };
  }
  if (patch.strokeWidth !== undefined && next.stroke) {
    // Free width 0.5–32 px; keep it continuous so drawing tools can use any size.
    next.stroke = { ...next.stroke, width: Math.min(32, Math.max(0.5, patch.strokeWidth)) };
  }
  if (patch.lineJoin !== undefined && next.stroke) {
    next.stroke = { ...next.stroke, lineJoin: patch.lineJoin };
  }
  return next;
}

/** Group selected entities (P3.5): one command, Ctrl+G. */
export function actionGroupSelected(api: StoreApi, engine: HistoryEngine): void {
  const { activePageId, selectedIds } = api.get();
  if (selectedIds.length < 2) return;
  const prev = engine.document;
  engine.execute(groupCommand(activePageId, [...selectedIds], createId() as EntityId, { now: () => Date.now() }));
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: [] });
}

/** Ungroup: for each selected group, restore its children (Ctrl+Shift+G). */
export function actionUngroupSelected(api: StoreApi, engine: HistoryEngine): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const groups = selectedIds
    .map((id) => page.entities[id])
    .filter((e): e is Extract<AnyCanvasEntity, { type: 'group' }> => e !== undefined && e.type === 'group');
  if (groups.length === 0) return;
  const prev = engine.document;
  for (const group of groups) {
    engine.execute(ungroupCommand(activePageId, group, { now: () => Date.now() }));
  }
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: [] });
}

/** Duplicate selected entities (Ctrl+D): copies offset by 20/20 via one command. */
export function actionDuplicateSelected(api: StoreApi, engine: HistoryEngine): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const copies: AnyCanvasEntity[] = [];
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (!entity) continue;
    const id2 = createId() as EntityId;
    const name = `${entity.name} copy`;
    const transform = { ...entity.transform, x: entity.transform.x + 20, y: entity.transform.y + 20 };
    // Connector geometry lives in start/end/waypoints, not the transform: a
    // plain transform offset produced an exact overlapping copy that looked
    // like duplication did nothing at all.
    if (entity.type === 'connector') {
      copies.push({
        ...entity,
        id: id2,
        name,
        transform,
        startPoint: { x: entity.startPoint.x + 20, y: entity.startPoint.y + 20 },
        endPoint: { x: entity.endPoint.x + 20, y: entity.endPoint.y + 20 },
        startBinding: null,
        endBinding: null,
        waypoints: entity.waypoints.map((p) => ({ x: p.x + 20, y: p.y + 20 })),
      });
      continue;
    }
    copies.push({ ...entity, id: id2, name, transform });
  }
  if (copies.length === 0) return;
  const prev = engine.document;
  engine.execute(addEntitiesCommand(copies, activePageId, { now: () => Date.now() }));
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: copies.map((c) => c.id) });
}

/** Toggle visibility of one entity (Layers panel eye) — undoable command. */
export function actionToggleEntityVisibility(api: StoreApi, engine: HistoryEngine, id: EntityId): void {
  const { bundle, activePageId } = api.get();
  const entity = bundle.pages[activePageId]?.entities[id];
  if (!entity) return;
  const prev = engine.document;
  engine.execute({
    id: `cmd-vis-${Date.now()}` as EntityId,
    label: 'Toggle visibility',
    timestamp: Date.now(),
    apply: (doc) => updateEntity(doc, activePageId, id, { visible: !entity.visible }),
    revert: (doc) => updateEntity(doc, activePageId, id, { visible: entity.visible }),
  });
  commitTransition(api, engine, prev, activePageId);
}

/** Toggle lock of one entity (Layers panel lock) — undoable command. */
export function actionToggleEntityLock(api: StoreApi, engine: HistoryEngine, id: EntityId): void {
  const { bundle, activePageId } = api.get();
  const entity = bundle.pages[activePageId]?.entities[id];
  if (!entity) return;
  const prev = engine.document;
  engine.execute({
    id: `cmd-lock-${Date.now()}` as EntityId,
    label: 'Toggle lock',
    timestamp: Date.now(),
    apply: (doc) => updateEntity(doc, activePageId, id, { locked: !entity.locked }),
    revert: (doc) => updateEntity(doc, activePageId, id, { locked: entity.locked }),
  });
  commitTransition(api, engine, prev, activePageId);
}

/** Z-order reorder (Excalidraw Layers 4 buttons): back / backward / forward / front. */
export function actionReorderSelected(
  api: StoreApi,
  engine: HistoryEngine,
  direction: 'back' | 'backward' | 'forward' | 'front',
): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  const layerId = page?.layerOrder[0];
  if (!page || !layerId || selectedIds.length === 0) return;
  const layer = page.layers[layerId];
  if (!layer) return;
  const beforeOrder = [...layer.entityOrder];
  const afterOrder = computeReordered(beforeOrder, new Set(selectedIds), direction);
  if (afterOrder.every((id, i) => id === beforeOrder[i])) return;
  const setOrder = (doc: DocumentBundle, order: EntityId[]): DocumentBundle => {
    const p = doc.pages[activePageId];
    const l = p?.layers[layerId];
    if (!p || !l) return doc;
    return {
      ...doc,
      pages: { ...doc.pages, [activePageId]: { ...p, layers: { ...p.layers, [layerId]: { ...l, entityOrder: order } } } },
    };
  };
  const prev = engine.document;
  engine.execute({
    id: `cmd-z-${createId()}` as EntityId,
    label: `Arrange ${direction}`,
    timestamp: Date.now(),
    apply: (doc) => setOrder(doc, afterOrder),
    revert: (doc) => setOrder(doc, beforeOrder),
  });
  commitTransition(api, engine, prev, activePageId);
}

function computeReordered(order: EntityId[], selected: Set<EntityId>, dir: 'back' | 'backward' | 'forward' | 'front'): EntityId[] {
  const arr = [...order];
  if (dir === 'back') return [...arr.filter((id) => selected.has(id)), ...arr.filter((id) => !selected.has(id))];
  if (dir === 'front') return [...arr.filter((id) => !selected.has(id)), ...arr.filter((id) => selected.has(id))];
  if (dir === 'backward') {
    for (let i = 1; i < arr.length; i++) {
      if (selected.has(arr[i] as EntityId) && !selected.has(arr[i - 1] as EntityId)) {
        [arr[i - 1], arr[i]] = [arr[i] as EntityId, arr[i - 1] as EntityId];
      }
    }
    return arr;
  }
  for (let i = arr.length - 2; i >= 0; i--) {
    if (selected.has(arr[i] as EntityId) && !selected.has(arr[i + 1] as EntityId)) {
      [arr[i + 1], arr[i]] = [arr[i] as EntityId, arr[i + 1] as EntityId];
    }
  }
  return arr;
}
