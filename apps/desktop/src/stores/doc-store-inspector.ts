/**
 * Inspector + arrangement actions (P3.5): style patches, grouping, duplication.
 * Split from doc-store-actions.ts for the file-size rule (project.md §9.4).
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import { addEntitiesCommand, updateStyleCommand, groupCommand, ungroupCommand } from '@bayan/history-engine';
import type { HistoryEngine } from '@bayan/history-engine';
import type { AnyCanvasEntity } from '@bayan/document-model';
import type { StoreApi } from './doc-store-actions';
import { commitTransition } from './doc-store-actions';
import { updateEntity } from '@bayan/document-model';

/** Inspector style patch (P3.5): one command per selection change-batch. */
export function actionUpdateSelectedStyle(
  api: StoreApi,
  engine: HistoryEngine,
  patch: { opacity?: number; fillColor?: string | null; strokeColor?: string; strokeWidth?: number },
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

/** Apply an inspector patch to a StyleModel (pure). */
function applyStylePatch(
  style: AnyCanvasEntity['style'],
  patch: { opacity?: number; fillColor?: string | null; strokeColor?: string; strokeWidth?: number },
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
    next.stroke = { ...next.stroke, width: Math.max(0, patch.strokeWidth) };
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
    copies.push({
      ...entity,
      id: createId(),
      name: `${entity.name} copy`,
      transform: { ...entity.transform, x: entity.transform.x + 20, y: entity.transform.y + 20 },
    } as AnyCanvasEntity);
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
  const before = entity;
  engine.execute({
    id: `cmd-vis-${Date.now()}` as EntityId,
    label: 'Toggle visibility',
    timestamp: Date.now(),
    apply: (doc) => updateEntity(doc, activePageId, id, { visible: !before.visible }),
    revert: (doc) => updateEntity(doc, activePageId, id, { visible: before.visible }),
  });
  commitTransition(api, engine, prev, activePageId);
}

/** Toggle lock of one entity (Layers panel lock) — undoable command. */
export function actionToggleEntityLock(api: StoreApi, engine: HistoryEngine, id: EntityId): void {
  const { bundle, activePageId } = api.get();
  const entity = bundle.pages[activePageId]?.entities[id];
  if (!entity) return;
  const prev = engine.document;
  const before = entity;
  engine.execute({
    id: `cmd-lock-${Date.now()}` as EntityId,
    label: 'Toggle lock',
    timestamp: Date.now(),
    apply: (doc) => updateEntity(doc, activePageId, id, { locked: !before.locked }),
    revert: (doc) => updateEntity(doc, activePageId, id, { locked: before.locked }),
  });
  commitTransition(api, engine, prev, activePageId);
}
