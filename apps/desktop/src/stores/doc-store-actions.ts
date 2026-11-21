/**
 * Document store action implementations (split from doc-store.ts for the
 * function-size rule). Each action runs through the HistoryEngine (agent.md §7).
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import { addEntitiesCommand, deleteEntitiesCommand, updateTransformCommand } from '@bayan/history-engine';
import type { HistoryEngine } from '@bayan/history-engine';
import { newEntityBase, defaultTransform, validateProject, ShapeEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity, DocumentBundle, IdTimeDeps } from '@bayan/document-model';
import { computeRenderDiff } from '@bayan/graphics-engine';
import type { RenderDiff } from '@bayan/graphics-engine';
import type { DocState } from './doc-state';

export type StoreSet = (partial: Partial<DocState> | ((state: DocState) => Partial<DocState>)) => void;
export interface StoreApi {
  get: () => DocState;
  set: StoreSet;
}

export const idDeps: IdTimeDeps = {
  id: () => createId() as EntityId,
  now: () => new Date().toISOString(),
};

/** Apply an already-executed transition: validate (entity.md §13) + record diff. */
export function commitTransition(
  api: StoreApi,
  engine: HistoryEngine,
  prevBundle: DocumentBundle,
  pageId: EntityId,
): void {
  const next = engine.document;
  const validation = validateProject(next.project, next.document, Object.values(next.pages));
  const diff: RenderDiff = computeRenderDiff(prevBundle.pages[pageId]?.entities ?? {}, next.pages[pageId]?.entities ?? {});
  api.set((state) => ({
    bundle: next,
    revision: state.revision + 1,
    lastDiff: diff,
    validationIssues: validation.ok ? 0 : validation.issues.length,
  }));
}

/** Create a rect from a tool drag; selects it and returns its id. */
export function actionCreateRect(
  api: StoreApi,
  engine: HistoryEngine,
  rect: { x: number; y: number; width: number; height: number },
): EntityId | null {
  const { bundle, activePageId } = api.get();
  const page = bundle.pages[activePageId];
  const layerId = page?.layerOrder[0];
  if (!page || !layerId) return null;
  const base = newEntityBase(layerId, bundle.document.defaultDrawingStyle, Date.now() % 2147483647, idDeps);
  const entity = ShapeEntitySchema.parse({
    ...base,
    name: 'Rectangle',
    type: 'shape',
    shapeKind: 'rect',
    transform: { ...defaultTransform(), ...rect },
  });
  const prev = engine.document;
  engine.execute(addEntitiesCommand([entity], activePageId, { now: () => Date.now() }));
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: [entity.id] });
  return entity.id;
}

export function actionDeleteSelected(api: StoreApi, engine: HistoryEngine): void {
  const { bundle, activePageId, selectedIds } = api.get();
  if (selectedIds.length === 0) return;
  const page = bundle.pages[activePageId];
  const entities: AnyCanvasEntity[] = [];
  for (const id of selectedIds) {
    const entity = page?.entities[id];
    if (entity) entities.push(entity);
  }
  if (entities.length === 0) return;
  const prev = engine.document;
  engine.execute(deleteEntitiesCommand(activePageId, entities, { now: () => Date.now() }));
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: [] });
}

export function actionMoveEntity(
  api: StoreApi,
  engine: HistoryEngine,
  id: EntityId,
  to: { x: number; y: number },
  mergeKey?: string,
): void {
  const { bundle, activePageId } = api.get();
  const entity = bundle.pages[activePageId]?.entities[id];
  if (!entity) return;
  const prev = engine.document;
  engine.execute(
    updateTransformCommand(
      activePageId,
      id,
      entity,
      { ...entity, transform: { ...entity.transform, x: to.x, y: to.y } },
      mergeKey,
      { now: () => Date.now() },
    ),
  );
  commitTransition(api, engine, prev, activePageId);
}

export function actionUndo(api: StoreApi, engine: HistoryEngine): void {
  const undone = engine.undo();
  if (undone) {
    api.set((state) => ({ bundle: undone, revision: state.revision + 1, selectedIds: [], validationIssues: 0 }));
  }
}

export function actionRedo(api: StoreApi, engine: HistoryEngine): void {
  const redone = engine.redo();
  if (redone) api.set((state) => ({ bundle: redone, revision: state.revision + 1 }));
}
