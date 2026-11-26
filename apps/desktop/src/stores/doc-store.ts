/**
 * Document store: owns the HistoryEngine (module-level, non-reactive) and
 * mirrors the document bundle + selection + camera into Zustand for the UI.
 */
import { create } from 'zustand';
import { HistoryEngine } from '@bayan/history-engine';
import { createProject, addEntities, newEntityBase, defaultTransform, ShapeEntitySchema } from '@bayan/document-model';
import type { AnchorBinding, AnyCanvasEntity, DocumentBundle, DrawingStylePreset } from '@bayan/document-model';
import type { EntityId, Camera } from '@bayan/shared-types';
import type { DocState } from './doc-state';
import {
  actionCreateRect,
  actionCreatePath,
  actionEraseAt,
  actionRenameProject,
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
import { actionUpdateTextContent, actionUpdateTextStyle, withTextDefaults } from './doc-store-text';
import type { TextStylePatch } from './doc-store-text';
import { actionUpdateCornerRadius, actionUpdateShapeGeometry } from './doc-store-edges';
import type { ShapeGeometryPatch } from './doc-store-edges';
import { connectorActions } from './doc-store-connector';
import type { ConnectorStylePatch, EndpointSide } from './doc-store-connector';
import type { ActiveDrawDefaults, ToolDragGeometry } from './doc-store-shapes';
import type { TextDefaults } from './doc-draw-defaults';
import {
  actionAlignSelected,
  actionDistributeSelected,
  actionSelectAll,
  actionToggleSelectedLock,
} from './doc-store-arrange';
import type { AlignAxis, DistributeAxis } from './doc-store-arrange';
import { pageActions } from './doc-store-pages';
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

const engine = new HistoryEngine(initialBundle, { now: () => Date.now() });

const DEFAULT_DRAW_STATE: ActiveDrawDefaults = {
  strokeColor: '',
  fillColor: null,
  strokeWidth: 2,
  strokeStyle: 'solid',
  fillStyle: 'hachure',
  edges: 'rounded',
  cornerRadius: 16,
  shapeSides: 6,
  starInnerRadius: 0.5,
  opacity: 1,
  drawingPreset: 'artist',
  textDefaults: {},
};

export interface DocumentStoreState extends DocState {
  drawDefaults: ActiveDrawDefaults;
  updateDrawDefaults: (patch: Partial<ActiveDrawDefaults>) => void;
  setCamera: (camera: Camera) => void;
  select: (ids: EntityId[]) => void;
  createRect: (rect: { x: number; y: number; width: number; height: number }) => EntityId | null;
  createToolEntity: (tool: string, rect: ToolDragGeometry) => EntityId | null;
  addBatchEntities: (entities: AnyCanvasEntity[]) => void;
  createPath: (points: Array<{ x: number; y: number }>, tool: 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter', closed?: boolean) => EntityId | null;
  eraseAt: (point: { x: number; y: number }) => void;
  setDrawingStyle: (preset: DrawingStylePreset) => void;
  updateSelectedStyle: (patch: { opacity?: number; fillColor?: string | null; strokeColor?: string; strokeWidth?: number; lineJoin?: 'miter' | 'round' }) => void;
  updateCornerRadius: (radius: number) => void;
  updateShapeGeometry: (patch: ShapeGeometryPatch) => void;
  updateExtendedStyle: (patch: {
    strokeStyle?: 'solid' | 'dashed' | 'dotted';
    fillStyle?: 'solid' | 'hachure' | 'cross-hatch';
    edges?: 'sharp' | 'rounded';
    drawingPreset?: DrawingStylePreset;
  }) => void;
  reorderSelected: (direction: 'back' | 'backward' | 'forward' | 'front') => void;
  updateTextContent: (id: EntityId, content: string) => void;
  updateTextStyle: (patch: TextStylePatch) => void;
  /** Change typography defaults for one text tool before drawing. */
  updateTextDefaults: (tool: string, patch: Partial<TextDefaults>) => void;
  setConnectorEndpoint: (
    id: EntityId,
    side: EndpointSide,
    point: { x: number; y: number },
    binding: AnchorBinding | null,
    mergeKey?: string,
  ) => void;
  updateConnector: (patch: ConnectorStylePatch) => void;
  attachConnectorEnds: (id: EntityId) => void;
  detachConnectorEnds: (id: EntityId) => void;
  alignSelected: (axis: AlignAxis) => void;
  distributeSelected: (axis: DistributeAxis) => void;
  toggleSelectedLock: () => void;
  selectAll: () => void;
  addPage: () => void;
  switchPage: (pageId: EntityId) => void;
  renamePage: (pageId: EntityId, name: string) => void;
  deletePage: (pageId: EntityId) => void;
  nextPage: () => void;
  prevPage: () => void;
  loadBundle: (bundle: DocumentBundle) => void;
  newProject: (name?: string) => void;
  renameProject: (name: string) => void;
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
  engine.load(bundle);
  set((s) => ({ bundle, activePageId: bundle.document.activePageId, selectedIds: [], revision: s.revision + 1, lastDiff: null, validationIssues: 0 }));
  useUiStore.getState().setSaveStatus('saved');
}

type ToolActionKey =
  | 'updateDrawDefaults'
  | 'createRect'
  | 'createToolEntity'
  | 'addBatchEntities'
  | 'createPath'
  | 'eraseAt'
  | 'setDrawingStyle'
  | 'updateSelectedStyle'
  | 'updateCornerRadius'
  | 'updateShapeGeometry'
  | 'updateExtendedStyle'
  | 'updateTextDefaults';

type DocSet = (partial: Partial<DocumentStoreState> | ((state: DocumentStoreState) => Partial<DocumentStoreState>)) => void;
type DocGet = () => DocumentStoreState;

/** Creation/style actions kept together so the store body stays readable. */
function toolActions(set: DocSet, get: DocGet, api: StoreApi): Pick<DocumentStoreState, ToolActionKey> {
  return {
    updateDrawDefaults: (patch) => set((s) => ({ drawDefaults: { ...s.drawDefaults, ...patch } })),
    createRect: (rect) => actionCreateRect(api, engine, rect),
    createToolEntity: (tool, rect) => actionCreateToolEntity(api, engine, tool, rect, get().drawDefaults),
    addBatchEntities: (entities) => actionAddBatchEntities(api, engine, entities),
    createPath: (points, tool, closed) => actionCreatePath(api, engine, points, tool, get().drawDefaults, closed),
    eraseAt: (point) => actionEraseAt(api, engine, point),
    setDrawingStyle: (preset) => {
      set((s) => ({ drawDefaults: { ...s.drawDefaults, drawingPreset: preset } }));
      actionSetDrawingStyle(api, engine, preset);
    },
    updateSelectedStyle: (patch) => {
      const strokeWidth = patch.strokeWidth === undefined ? undefined : Math.min(32, Math.max(0.5, patch.strokeWidth));
      const next = strokeWidth === undefined ? patch : { ...patch, strokeWidth };
      set((s) => ({ drawDefaults: { ...s.drawDefaults, ...next } }));
      actionUpdateSelectedStyle(api, engine, next);
    },
    updateCornerRadius: (radius) => {
      const next = Math.max(0, Math.round(radius));
      set((s) => ({ drawDefaults: { ...s.drawDefaults, cornerRadius: next, edges: next > 0 ? 'rounded' : 'sharp' } }));
      actionUpdateCornerRadius(api, engine, next);
    },
    updateShapeGeometry: (patch) => {
      set((s) => ({
        drawDefaults: {
          ...s.drawDefaults,
          ...(patch.sides !== undefined ? { shapeSides: Math.min(24, Math.max(3, Math.round(patch.sides))) } : {}),
          ...(patch.innerRadiusRatio !== undefined ? { starInnerRadius: patch.innerRadiusRatio } : {}),
        },
      }));
      actionUpdateShapeGeometry(api, engine, patch);
    },
    updateExtendedStyle: (patch) => {
      set((s) => {
        const drawDefaults = { ...s.drawDefaults, ...patch };
        if (patch.edges !== undefined) {
          drawDefaults.cornerRadius = patch.edges === 'rounded' ? (s.drawDefaults.cornerRadius || 16) : 0;
        }
        return { drawDefaults };
      });
      actionUpdateExtendedStyle(api, engine, patch);
    },
    updateTextDefaults: (tool, patch) => set((s) => ({ drawDefaults: withTextDefaults(s.drawDefaults, tool, patch) })),
  };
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
    ...toolActions(set, get, api),
    setCamera: (camera) => { set({ camera }); useUiStore.getState().setZoom(camera.zoom); },
    select: (selectedIds) => set({ selectedIds }),
    toggleEntityVisibility: (id) => actionToggleEntityVisibility(api, engine, id),
    toggleEntityLock: (id) => actionToggleEntityLock(api, engine, id),
    reorderSelected: (direction) => actionReorderSelected(api, engine, direction),
    updateTextContent: (id, content) => actionUpdateTextContent(api, engine, id, content),
    updateTextStyle: (patch) => actionUpdateTextStyle(api, engine, patch),
    ...connectorActions(api, engine),
    alignSelected: (axis) => actionAlignSelected(api, engine, axis),
    distributeSelected: (axis) => actionDistributeSelected(api, engine, axis),
    toggleSelectedLock: () => actionToggleSelectedLock(api, engine),
    selectAll: () => actionSelectAll(api),
    ...pageActions(api, engine),
    loadBundle: (bundle) => replaceActiveBundle(set, bundle),
    newProject: (name = 'Untitled Project') => replaceActiveBundle(set, createProject(idDeps, { name })),
    renameProject: (name) => actionRenameProject(api, name),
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
  engine.load(initialBundle);
  useDocStore.setState({ bundle: initialBundle, activePageId: initialBundle.document.activePageId, revision: useDocStore.getState().revision + 1, selectedIds: [], validationIssues: 0 });
}

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__bayanDebug = {
    entityCount: () => Object.keys(useDocStore.getState().bundle.pages[useDocStore.getState().activePageId]?.entities ?? {}).length,
    selectedCount: () => useDocStore.getState().selectedIds.length,
    selected: () => {
      const state = useDocStore.getState();
      const page = state.bundle.pages[state.activePageId];
      return state.selectedIds.map((id) => page?.entities[id]).filter(Boolean);
    },
    entities: () => Object.values(useDocStore.getState().bundle.pages[useDocStore.getState().activePageId]?.entities ?? {}),
    pages: () => {
      const state = useDocStore.getState();
      return state.bundle.document.pageOrder.map((id) => ({
        id,
        name: state.bundle.pages[id]?.name ?? '',
        count: Object.keys(state.bundle.pages[id]?.entities ?? {}).length,
        active: id === state.activePageId,
      }));
    },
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
