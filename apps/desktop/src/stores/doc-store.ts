/**
 * Document store: owns the HistoryEngine (module-level, non-reactive) and
 * mirrors the document bundle + selection + camera into Zustand for the UI.
 * All document mutations flow through history commands (agent.md §7);
 * action implementations live in doc-store-actions.ts.
 */
import { create } from 'zustand';
import { HistoryEngine } from '@bayan/history-engine';
import { createProject } from '@bayan/document-model';
import type { EntityId, Camera } from '@bayan/shared-types';
import type { DocState } from './doc-state';
import {
  actionCreateRect,
  actionDeleteSelected,
  actionMoveEntity,
  actionUndo,
  actionRedo,
} from './doc-store-actions';
import type { StoreApi } from './doc-store-actions';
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

    deleteSelected: () => actionDeleteSelected(api, engine),

    moveEntity: (id, to, mergeKey) => actionMoveEntity(api, engine, id, to, mergeKey),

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

// Developer Mode (feature #26): expose read-only document state for the dev
// overlay and E2E probes. Dev builds only; stripped in production builds.
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__bayanDebug = {
    entityCount: () => Object.keys(useDocStore.getState().bundle.pages[useDocStore.getState().activePageId]?.entities ?? {}).length,
    selectedCount: () => useDocStore.getState().selectedIds.length,
    activeTool: () => useDocStore.getState().camera,
  };
}
