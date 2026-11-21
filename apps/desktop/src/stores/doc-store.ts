/**
 * Document store: owns the HistoryEngine (module-level, non-reactive) and
 * mirrors the document bundle + selection + camera into Zustand for the UI.
 */
import { create } from 'zustand';
import { HistoryEngine } from '@bayan/history-engine';
import { createProject, addEntities, newEntityBase, defaultTransform, ShapeEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity, DocumentBundle, DrawingStylePreset } from '@bayan/document-model';
import type { EntityId, Camera } from '@bayan/shared-types';
import type { DocState } from './doc-state';
import {
  actionCreateRect,
  actionCreatePath,
  actionEraseAt,
  actionSetDrawingStyle,
  actionDeleteSelected,
  actionMoveEntity,
  actionUndo,
  actionRedo,
  idDeps,
} from './doc-store-actions';
import type { StoreApi } from './doc-store-actions';
import {
  actionUpdateSelectedStyle,
  actionGroupSelected,
  actionUngroupSelected,
  actionDuplicateSelected,
  actionToggleEntityVisibility,
  actionToggleEntityLock,
  actionReorderSelected,
} from './doc-store-inspector';
import {
  actionCreateToolEntity,
  actionAddBatchEntities,
  actionUpdateExtendedStyle,
} from './doc-store-shapes';
import type { ActiveDrawDefaults, ToolDragGeometry } from './doc-store-shapes';
import { useUiStore } from './ui-store';

let idCounter = 0;
function createInitialId(): EntityId {
  idCounter += 1;
  return `01INIT${String(idCounter).padStart(10, '0')}` as EntityId;
}

const initialBundle = createProject(
  { id: () => createInitialId(), now: () => new Date().toISOString() },
  { name: 'Untitled Project' },
);

let engine = new HistoryEngine(initialBundle, { now: () => Date.now() });

const DEFAULT_DRAW_STATE: ActiveDrawDefaults = {
  strokeColor: '',
  fillColor: null,
  strokeWidth: 2,
  strokeStyle: 'solid',
  fillStyle: 'hachure',
  edges: 'rounded',
  opacity: 1,
  drawingPreset: 'artist',
};

export interface DocumentStoreState extends DocState {
  drawDefaults: ActiveDrawDefaults;
  updateDrawDefaults: (patch: Partial<ActiveDrawDefaults>) => void;
  setCamera: (camera: Camera) => void;
  select: (ids: EntityId[]) => void;
  createRect: (rect: { x: number; y: number; width: number; height: number }) => EntityId | null;
  createToolEntity: (tool: string, rect: ToolDragGeometry) => EntityId | null;
  addBatchEntities: (entities: AnyCanvasEntity[]) => void;
  createPath: (points: Array<{ x: number; y: number }>, tool: 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter') => EntityId | null;
  eraseAt: (point: { x: number; y: number }) => void;
  setDrawingStyle: (preset: DrawingStylePreset) => void;
  updateSelectedStyle: (patch: { opacity?: number; fillColor?: string | null; strokeColor?: string; strokeWidth?: number }) => void;
  updateExtendedStyle: (patch: {
    strokeStyle?: 'solid' | 'dashed' | 'dotted';
    fillStyle?: 'solid' | 'hachure' | 'cross-hatch';
    edges?: 'sharp' | 'rounded';
    drawingPreset?: DrawingStylePreset;
  }) => void;
  reorderSelected: (direction: 'back' | 'backward' | 'forward' | 'front') => void;
  loadBundle: (bundle: DocumentBundle) => void;
  newProject: (name?: string) => void;
  toggleEntityVisibility: (id: EntityId) => void;
  toggleEntityLock: (id: EntityId) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  duplicateSelected: () => void;
  deleteSelected: () => void;
  moveEntity: (id: EntityId, to: { x: number; y: number }, mergeKey?: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  entityCount: () => number;
}

function replaceActiveBundle(set: (fn: (s: DocumentStoreState) => Partial<DocumentStoreState>) => void, bundle: DocumentBundle): void {
  engine = new HistoryEngine(bundle, { now: () => Date.now() });
  set((s) => ({ bundle, activePageId: bundle.document.activePageId, selectedIds: [], revision: s.revision + 1, lastDiff: null, validationIssues: 0 }));
  useUiStore.getState().setSaveStatus('saved');
}

export const useDocStore = create<DocumentStoreState>((set, get) => {
  const api = { get, set } as StoreApi;
  return {
    bundle: initialBundle,
    activePageId: initialBundle.document.activePageId,
    camera: { x: 0, y: 0, zoom: 1 },
    selectedIds: [],
    revision: 0,
    lastDiff: null,
    validationIssues: 0,
    drawDefaults: DEFAULT_DRAW_STATE,
    updateDrawDefaults: (patch) => set((s) => ({ drawDefaults: { ...s.drawDefaults, ...patch } })),
    setCamera: (camera) => {
      set({ camera });
      useUiStore.getState().setZoom(camera.zoom);
    },
    select: (selectedIds) => set({ selectedIds }),
    createRect: (rect) => actionCreateRect(api, engine, rect),
    createToolEntity: (tool, rect) => actionCreateToolEntity(api, engine, tool, rect, get().drawDefaults),
    addBatchEntities: (entities) => actionAddBatchEntities(api, engine, entities),
    createPath: (points, tool) => actionCreatePath(api, engine, points, tool),
    eraseAt: (point) => actionEraseAt(api, engine, point),
    setDrawingStyle: (preset) => { set((s) => ({ drawDefaults: { ...s.drawDefaults, drawingPreset: preset } })); actionSetDrawingStyle(api, engine, preset); },
    toggleEntityVisibility: (id) => actionToggleEntityVisibility(api, engine, id),
    toggleEntityLock: (id) => actionToggleEntityLock(api, engine, id),
    updateSelectedStyle: (patch) => { set((s) => ({ drawDefaults: { ...s.drawDefaults, ...patch } })); actionUpdateSelectedStyle(api, engine, patch); },
    updateExtendedStyle: (patch) => { set((s) => ({ drawDefaults: { ...s.drawDefaults, ...patch } })); actionUpdateExtendedStyle(api, engine, patch); },
    reorderSelected: (direction) => actionReorderSelected(api, engine, direction),
    loadBundle: (bundle) => replaceActiveBundle(set, bundle),
    newProject: (name = 'Untitled Project') => replaceActiveBundle(set, createProject(idDeps, { name })),
    groupSelected: () => actionGroupSelected(api, engine),
    ungroupSelected: () => actionUngroupSelected(api, engine),
    duplicateSelected: () => actionDuplicateSelected(api, engine),
    deleteSelected: () => actionDeleteSelected(api, engine),
    moveEntity: (id, to, mergeKey) => actionMoveEntity(api, engine, id, to, mergeKey, { now: () => Date.now() }),
    undo: () => actionUndo(api, engine),
    redo: () => actionRedo(api, engine),
    canUndo: () => engine.canUndo(),
    canRedo: () => engine.canRedo(),
    entityCount: () => Object.keys(get().bundle.pages[get().activePageId]?.entities ?? {}).length,
  };
});

/** Test helper: reset the engine + store to a fresh project (not for app code). */
export function resetDocStoreForTests(): void {
  engine = new HistoryEngine(initialBundle, { now: () => Date.now() });
  useDocStore.setState({ bundle: initialBundle, revision: useDocStore.getState().revision + 1, selectedIds: [], validationIssues: 0 });
}

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__bayanDebug = {
    entityCount: () => Object.keys(useDocStore.getState().bundle.pages[useDocStore.getState().activePageId]?.entities ?? {}).length,
    selectedCount: () => useDocStore.getState().selectedIds.length,
    camera: () => useDocStore.getState().camera,
    bulkCreate: (count: number): number => {
      const state = useDocStore.getState();
      const page = state.bundle.pages[state.activePageId];
      const layerId = page?.layerOrder[0];
      if (!page || !layerId) return 0;
      const entities: AnyCanvasEntity[] = [];
      for (let i = 0; i < count; i++) {
        const base = newEntityBase(layerId, state.bundle.document.defaultDrawingStyle, i, idDeps);
        entities.push(
          ShapeEntitySchema.parse({
            ...base,
            name: `perf-${i}`,
            type: 'shape',
            shapeKind: 'rect',
            transform: { ...defaultTransform(), x: (i % 50) * 120, y: Math.floor(i / 50) * 90, width: 80, height: 50 },
          }),
        );
      }
      const after = addEntities(state.bundle, state.activePageId, entities);
      useDocStore.setState((s) => ({ bundle: after, revision: s.revision + 1 }));
      return entities.length;
    },
  };
}
