/**
 * Document store action implementations (split from doc-store.ts for the
 * function-size rule). Each action runs through the HistoryEngine (agent.md §7).
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import { addEntitiesCommand, deleteEntitiesCommand, updateDrawingStyleCommand } from '@bayan/history-engine';
import { updateEntity } from '@bayan/document-model';
import { rerouteBoundConnectors } from '@bayan/canvas-controller';
import type { HistoryCommand } from '@bayan/history-engine';
import type { HistoryEngine } from '@bayan/history-engine';
import { newEntityBase, defaultTransform, validateProject, ShapeEntitySchema, PathEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity, ConnectorEntity, DocumentBundle, IdTimeDeps } from '@bayan/document-model';
import { computeRenderDiff } from '@bayan/graphics-engine';
import type { RenderDiff } from '@bayan/graphics-engine';
import type { DocState } from './doc-state';
import { PATH_NAMES, PATH_SMOOTHING, pathStyleFor } from './path-style';
import type { PathDrawStyle } from './path-style';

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
    activePageId: next.document.activePageId,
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
  historyDeps?: { now?: () => number },
): void {
  const { bundle, activePageId } = api.get();
  const entity = bundle.pages[activePageId]?.entities[id];
  if (!entity) return;
  const prev = engine.document;
  // Arrows are lines: moving one translates both endpoints and detaches any
  // edge binding (the user is deliberately placing the arrow by hand).
  const dx = to.x - entity.transform.x;
  const dy = to.y - entity.transform.y;
  const moved: AnyCanvasEntity =
    entity.type === 'connector'
      ? {
          ...entity,
          startPoint: { ...entity.startPoint, x: entity.startPoint.x + dx, y: entity.startPoint.y + dy },
          endPoint: { ...entity.endPoint, x: entity.endPoint.x + dx, y: entity.endPoint.y + dy },
          startBinding: null,
          endBinding: null,
          transform: { ...entity.transform, x: to.x, y: to.y },
        }
      : { ...entity, transform: { ...entity.transform, x: to.x, y: to.y } };
  // ERR-005: bound connectors reroute within the SAME command (one undo entry).
  engine.execute(moveWithRerouteCommand(activePageId, id, entity, moved, mergeKey, historyDeps));
  commitTransition(api, engine, prev, activePageId);
}

/** Create a freehand path (P3.4): PathEntity via one history command. */
export function actionCreatePath(
  api: StoreApi,
  engine: HistoryEngine,
  points: Array<{ x: number; y: number }>,
  tool: 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter',
  defaults: PathDrawStyle = { strokeColor: '', strokeWidth: 2, opacity: 1 },
  closed = false,
): EntityId | null {
  const { bundle, activePageId } = api.get();
  const page = bundle.pages[activePageId];
  const layerId = page?.layerOrder[0];
  if (!page || !layerId) return null;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const base = newEntityBase(layerId, bundle.document.defaultDrawingStyle, Date.now() % 2147483647, idDeps);
  const entity = PathEntitySchema.parse({
    ...base,
    name: PATH_NAMES[tool],
    type: 'path',
    tool,
    closed,
    smoothing: PATH_SMOOTHING[tool],
    style: pathStyleFor(base.style, tool, defaults),
    points: points.map((p) => ({ x: p.x, y: p.y, cornerMode: 'auto' as const })),
    // path points are absolute world coords; transform carries the bbox identity
    transform: { ...defaultTransform(), x: minX, y: minY, width: Math.max(1, Math.max(...xs) - minX), height: Math.max(1, Math.max(...ys) - minY) },
  }) as AnyCanvasEntity;
  const prev = engine.document;
  engine.execute(addEntitiesCommand([entity], activePageId, { now: () => Date.now() }));
  commitTransition(api, engine, prev, activePageId);
  // Drawing is a marking gesture: a finished stroke never leaves a selection box.
  api.set({ selectedIds: [] });
  return entity.id;
}

/** Rename the open project (project metadata is not a history step). */
export function actionRenameProject(api: StoreApi, name: string): void {
  const { bundle, revision } = api.get();
  api.set({
    bundle: { ...bundle, project: { ...bundle.project, name, updatedAt: new Date().toISOString() } },
    revision: revision + 1,
  });
}

/** Eraser (P3.4): delete the topmost entity under the world point. */
export function actionEraseAt(api: StoreApi, engine: HistoryEngine, point: { x: number; y: number }): void {
  const { bundle, activePageId } = api.get();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const order = page.layerOrder.flatMap((l) => page.layers[l]?.entityOrder ?? []);
  const entities = order.map((id) => page.entities[id]).filter((e): e is AnyCanvasEntity => e !== undefined);
  // painter order topmost-last; iterate reversed for the topmost hit
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    if (!entity || !entity.visible) continue;
    const t = entity.transform;
    const inside = point.x >= t.x && point.x <= t.x + t.width && point.y >= t.y && point.y <= t.y + t.height;
    if (inside) {
      const prev = engine.document;
      engine.execute(deleteEntitiesCommand(activePageId, [entity], { now: () => Date.now() }));
      commitTransition(api, engine, prev, activePageId);
      api.set({ selectedIds: [] });
      return;
    }
  }
}

/** Drawing style switch (ERR-002): only drawingStyle changes, geometry intact. */
export function actionSetDrawingStyle(
  api: StoreApi,
  engine: HistoryEngine,
  preset: 'architect' | 'artist' | 'cartoonist',
): void {
  const { bundle, activePageId, selectedIds } = api.get();
  if (selectedIds.length === 0) return;
  const page = bundle.pages[activePageId];
  if (!page) return;
  const prev = engine.document;
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (!entity) continue;
    const after = drawingStyleFor(entity, preset);
    engine.execute(updateDrawingStyleCommand(activePageId, id, entity, after, { now: () => Date.now() }));
  }
  commitTransition(api, engine, prev, activePageId);
}

export function actionUndo(api: StoreApi, engine: HistoryEngine): void {
  const undone = engine.undo();
  if (undone) {
    // Undo may cross a page add/delete/switch, so mirror the document's page.
    api.set((state) => ({
      bundle: undone,
      activePageId: undone.document.activePageId,
      revision: state.revision + 1,
      selectedIds: [],
      validationIssues: 0,
    }));
  }
}

export function actionRedo(api: StoreApi, engine: HistoryEngine): void {
  const redone = engine.redo();
  if (redone) {
    api.set((state) => ({
      bundle: redone,
      activePageId: redone.document.activePageId,
      revision: state.revision + 1,
    }));
  }
}

/** Geometry fields a move must carry (connectors also own their endpoints). */
function geometryPatch(entity: AnyCanvasEntity): Partial<AnyCanvasEntity> {
  if (entity.type !== 'connector') return { transform: entity.transform };
  return {
    transform: entity.transform,
    startPoint: entity.startPoint,
    endPoint: entity.endPoint,
    startBinding: entity.startBinding,
    endBinding: entity.endBinding,
  };
}

/** Composite move: entity transform + bound-connector reroute in ONE command. */
function moveWithRerouteCommand(
  pageId: EntityId,
  entityId: EntityId,
  before: AnyCanvasEntity,
  after: AnyCanvasEntity,
  mergeKey?: string,
  historyDeps?: { now?: () => number },
): HistoryCommand {
  const now = historyDeps?.now ?? (() => Date.now());
  const rerouteFor = (doc: DocumentBundle): { connectors: ConnectorEntity[]; original: AnyCanvasEntity[] } => {
    const page = doc.pages[pageId];
    const all = (page?.entities ?? {}) as Record<string, AnyCanvasEntity>;
    const updated = rerouteBoundConnectors(all, [entityId], { [entityId]: after });
    const originals: AnyCanvasEntity[] = [];
    for (const c of updated) {
      const prev = all[c.id];
      if (prev) originals.push(prev);
    }
    return { connectors: updated, original: originals };
  };
  return {
    id: `cmd-move-${now()}-${entityId}` as EntityId,
    label: 'Move/resize',
    timestamp: now(),
    mergeKey,
    apply: (doc) => {
      let next = updateEntity(doc, pageId, entityId, geometryPatch(after));
      const { connectors } = rerouteFor(next);
      for (const c of connectors) next = updateEntity(next, pageId, c.id, { startPoint: c.startPoint, endPoint: c.endPoint });
      return next;
    },
    revert: (doc) => {
      let next = updateEntity(doc, pageId, entityId, geometryPatch(before));
      const { original } = rerouteFor(doc);
      // restore the pre-move connector entities wholesale (endpoints included)
      for (const c of original) next = updateEntity(next, pageId, c.id, c);
      return next;
    },
  };
}

/** DrawingStyleModel for a preset (entity.md §4.3 defaults; ERR-002). */
function drawingStyleFor(
  entity: AnyCanvasEntity,
  preset: 'architect' | 'artist' | 'cartoonist',
): AnyCanvasEntity {
  const roughness = preset === 'architect' ? 0 : preset === 'artist' ? 1.2 : 2.4;
  return {
    ...entity,
    drawingStyle: {
      ...entity.drawingStyle,
      preset,
      roughness,
      bowing: preset === 'architect' ? 0 : 1,
      fillStyle: preset === 'architect' ? ('solid' as const) : ('hachure' as const),
      strokeJitter: preset === 'architect' ? 0 : preset === 'artist' ? 0.5 : 1,
    },
  };
}
