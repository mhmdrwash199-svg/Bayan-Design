/**
 * Document store: owns the HistoryEngine (module-level, non-reactive) and
 * mirrors the document bundle + selection + camera into Zustand for the UI.
 * All document mutations flow through history commands (agent.md §7);
 * action implementations live in doc-store-actions.ts.
 */
import { create } from 'zustand';
import { HistoryEngine } from '@bayan/history-engine';
import { createProject, addEntities, newEntityBase, defaultTransform, ShapeEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity } from '@bayan/document-model';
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
} from './doc-store-actions';
import type { StoreApi } from './doc-store-actions';
import {
  actionUpdateSelectedStyle,
  actionGroupSelected,
  actionUngroupSelected,
  actionDuplicateSelected,
  actionToggleEntityVisibility,
  actionToggleEntityLock,
} from './doc-store-inspector';
import { idDeps } from './doc-store-actions';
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

export interface DocumentStoreState extends DocState {
  setCamera: (camera: Camera) => void;
  select: (ids: EntityId[]) => void;
  /** Create a rect from a tool drag (world coords, positive w/h). */
  createRect: (rect: { x: number; y: number; width: number; height: number }) => EntityId | null;
  /** Create a freehand/pen path (P3.4). */
  createPath: (
    points: Array<{ x: number; y: number }>,
    tool: 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter',
  ) => EntityId | null;
  /** Erase the topmost entity under a world point (eraser tool). */
  eraseAt: (point: { x: number; y: number }) => void;
  /** Switch the drawing style of the selected entities (ERR-002). */
  setDrawingStyle: (preset: 'architect' | 'artist' | 'cartoonist') => void;
  /** Update a style patch on the selected entities (Inspector, P3.5). */
  updateSelectedStyle: (patch: { opacity?: number; fillColor?: string | null; strokeColor?: string; strokeWidth?: number }) => void;
  /** Toggle one entity's visibility (Layers eye). */
  toggleEntityVisibility: (id: EntityId) => void;
  /** Toggle one entity's lock (Layers lock). */
  toggleEntityLock: (id: EntityId) => void;
  /** Group the selected entities (Ctrl+G). */
  groupSelected: () => void;
  /** Ungroup the selected group(s) (Ctrl+Shift+G). */
  ungroupSelected: () => void;
  /** Duplicate the selected entities (Ctrl+D). */
  duplicateSelected: () => void;
  deleteSelected: () => void;
  /** Move one entity (drag): mergeKey coalesces the whole drag (ERR-011). */
  moveEntity: (id: EntityId, to: { x: number; y: number }, mergeKey?: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  entityCount: () => number;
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

    setCamera: (camera) => {
      set({ camera });
      // mirror the display zoom (status bar + quick actions read ui-store)
      useUiStore.getState().setZoom(camera.zoom);
    },

    select: (selectedIds) => set({ selectedIds }),

    createRect: (rect) => actionCreateRect(api, engine, rect),

    createPath: (points, tool) => actionCreatePath(api, engine, points, tool),

    eraseAt: (point) => actionEraseAt(api, engine, point),

    setDrawingStyle: (preset) => actionSetDrawingStyle(api, engine, preset),

    toggleEntityVisibility: (id) => actionToggleEntityVisibility(api, engine, id),

    toggleEntityLock: (id) => actionToggleEntityLock(api, engine, id),

    updateSelectedStyle: (patch) => actionUpdateSelectedStyle(api, engine, patch),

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
  useDocStore.setState({
    bundle: initialBundle,
    revision: useDocStore.getState().revision + 1,
    selectedIds: [],
    validationIssues: 0,
  });
}

// Developer Mode (feature #26): expose read-only document state + a dev-only
// bulk-seeder for performance testing. Dev builds only; stripped in production.
// The seeder bypasses history ON PURPOSE (perf fixture, not a user path).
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
