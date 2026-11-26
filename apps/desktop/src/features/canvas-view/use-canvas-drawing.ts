/**
 * Shape drag-create, freehand stroke drawing (with live preview), live arrow
 * drafting (a point + a line, never a marquee), the transient classroom laser,
 * and click-to-import tools. Commits ONE history command on pointer-up (ERR-011).
 */
import { useCallback, useRef, useState } from 'react';
import type { EntityId, WorldPoint } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { importExcelFile, importSvgFile } from '../../services/document-io';
import { pathPreviewStyle } from '../../stores/path-style';
import { useLaserDraft } from './use-laser-draft';
import { usePenDraft } from './use-pen-draft';
import { usePointerToWorld } from './use-pointer-to-world';
import { previewToolFor, strokePreviewFor } from './stroke-preview';

export interface DragRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

/** Live arrow being drawn: a point at press time, a line to the cursor. */
export interface ConnectorDraft {
  start: WorldPoint;
  end: WorldPoint;
}

interface DrawOptions {
  activeTool: string;
  getViewport: () => { width: number; height: number };
}

const DRAG_TOOLS = new Set([
  'rect', 'roundedRect', 'square', 'circle', 'ellipse', 'triangle',
  'polygon', 'pentagon', 'hexagon', 'octagon', 'star', 'diamond', 'line',
  'parallelogram', 'trapezoid', 'cross', 'chevron', 'blockArrow', 'speechBubble',
  'document', 'database', 'cloud', 'frame',
  'text', 'heading', 'caption', 'code', 'stickyNote', 'callout', 'comment', 'label', 'table',
]);

const FREEHAND_TOOLS = new Set(['pen', 'pencil', 'freehand', 'brush', 'highlighter']);
const CLICK_OR_DRAG_TOOLS = new Set(['text', 'heading', 'caption', 'code', 'stickyNote', 'callout', 'comment', 'label', 'table']);
const TEXT_TOOLS = new Set(['text', 'heading', 'caption', 'code', 'stickyNote', 'callout', 'comment', 'label']);

function isConnectorTool(tool: string): boolean {
  return tool.startsWith('arrow') || tool.startsWith('connector');
}

function isDragCreateTool(tool: string): boolean {
  return DRAG_TOOLS.has(tool) || isConnectorTool(tool);
}

function handleClickImportTool(tool: string): boolean {
  if (tool === 'excel') {
    void importExcelFile();
    return true;
  }
  if (tool === 'image') {
    void importSvgFile();
    return true;
  }
  return false;
}

/** Gesture scratch space (refs/state) kept apart from the composed hook. */
function useDrawScratch() {
  const [dragRect, setDragRect] = useState<DragRect | null>(null);
  const [freehandPreview, setFreehandPreview] = useState<WorldPoint[] | null>(null);
  const [connectorDraft, setConnectorDraft] = useState<ConnectorDraft | null>(null);
  const dragStartWorld = useRef<WorldPoint | null>(null);
  const dragRectRef = useRef<DragRect | null>(null);
  const freehandPoints = useRef<WorldPoint[] | null>(null);
  const connectorStart = useRef<WorldPoint | null>(null);
  const connectorEnd = useRef<WorldPoint | null>(null);
  const clear = useCallback((): void => {
    dragStartWorld.current = null; dragRectRef.current = null; freehandPoints.current = null;
    connectorStart.current = null; connectorEnd.current = null;
    setDragRect(null); setFreehandPreview(null); setConnectorDraft(null);
  }, []);
  return {
    dragRect, freehandPreview, connectorDraft,
    dragStartWorld, dragRectRef, freehandPoints, connectorStart, connectorEnd,
    setDragRect, setFreehandPreview, setConnectorDraft, clear,
  };
}

type DrawScratch = ReturnType<typeof useDrawScratch>;

/** Pointer-move step of any drawing gesture. */
function advanceDrag(s: DrawScratch, world: WorldPoint): boolean {
  if (s.connectorStart.current) {
    s.connectorEnd.current = world;
    s.setConnectorDraft({ start: s.connectorStart.current, end: world });
    return true;
  }
  if (s.freehandPoints.current) {
    if (appendFreehandPoint(s.freehandPoints.current, world)) s.setFreehandPreview([...s.freehandPoints.current]);
    return true;
  }
  if (!s.dragStartWorld.current || !s.dragRectRef.current) return false;
  s.dragRectRef.current = { ...s.dragRectRef.current, endX: world.x, endY: world.y };
  s.setDragRect(s.dragRectRef.current);
  return true;
}

/** Pointer-up: commit exactly one entity for the finished gesture. */
function finishDrag(s: DrawScratch, tool: string): boolean {
  const start = s.connectorStart.current;
  const end = s.connectorEnd.current;
  s.setDragRect(null);
  s.setFreehandPreview(null);
  s.setConnectorDraft(null);
  if (start) {
    s.connectorStart.current = null;
    s.connectorEnd.current = null;
    return end ? commitConnectorDrag(tool, start, end) : false;
  }
  const points = s.freehandPoints.current;
  if (points) {
    s.freehandPoints.current = null;
    if (points.length < 2) return false;
    useDocStore.getState().createPath(points, tool as 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter');
    return true;
  }
  return commitRectDrag(s.dragStartWorld, s.dragRectRef, tool);
}

/** Non-pen pointer-down: import tools, ink strokes, arrows, drag-create. */
function beginDraw(s: DrawScratch, tool: string, world: WorldPoint): boolean {
  if (handleClickImportTool(tool)) return true;
  if (FREEHAND_TOOLS.has(tool)) {
    s.freehandPoints.current = [world];
    s.setFreehandPreview([world]);
    return true;
  }
  if (isConnectorTool(tool)) {
    s.connectorStart.current = world;
    s.connectorEnd.current = world;
    s.setConnectorDraft({ start: world, end: world });
    return true;
  }
  if (!isDragCreateTool(tool)) return false;
  s.dragStartWorld.current = world;
  s.dragRectRef.current = { startX: world.x, startY: world.y, endX: world.x, endY: world.y };
  s.setDragRect(s.dragRectRef.current);
  return true;
}

/** Pen clicks, the laser trail, and drag gestures behind one stable handler set. */
function useDrawHandlers(
  activeTool: string,
  s: DrawScratch,
  pen: ReturnType<typeof usePenDraft>,
  laser: ReturnType<typeof useLaserDraft>,
) {
  const penActive = activeTool === 'pen';
  const laserActive = activeTool === 'laser';
  const begin = useCallback((world: WorldPoint): boolean => {
    if (laserActive) return laser.begin(world);
    if (penActive) {
      pen.pointerDown(world);
      return true;
    }
    return beginDraw(s, activeTool, world);
  }, [activeTool, laser, laserActive, pen, penActive, s]);
  const update = useCallback((world: WorldPoint): boolean => {
    if (laserActive) return laser.update(world);
    if (penActive) {
      pen.pointerMove(world);
      return true;
    }
    return advanceDrag(s, world);
  }, [laser, laserActive, pen, penActive, s]);
  const end = useCallback((): boolean => {
    if (laserActive) return laser.end();
    return penActive ? true : finishDrag(s, activeTool);
  }, [activeTool, laser, laserActive, penActive, s]);
  /** Double-click finishes an open pen path (a click may close it earlier). */
  const finishPen = useCallback((): void => pen.finish(false), [pen]);
  const clear = useCallback((): void => {
    pen.clearHover();
    laser.clear();
    s.clear();
  }, [laser, pen, s]);
  return { begin, update, end, finishPen, clear };
}

export function useCanvasDrawing({ activeTool, getViewport }: DrawOptions) {
  const s = useDrawScratch();
  const toWorld = usePointerToWorld(getViewport);
  const drawDefaults = useDocStore((state) => state.drawDefaults);
  const penActive = activeTool === 'pen';
  const pen = usePenDraft(penActive);
  const laser = useLaserDraft(activeTool === 'laser');
  const handlers = useDrawHandlers(activeTool, s, pen, laser);
  const style = pathPreviewStyle(previewToolFor(activeTool, penActive), drawDefaults);
  return {
    dragRect: s.dragRect,
    connectorDraft: s.connectorDraft,
    strokePreview: strokePreviewFor(pen.preview, s.freehandPreview, activeTool, style),
    laserDraft: laser.draft,
    beginShapeDrag: handlers.begin,
    updateShapeDrag: handlers.update,
    endShapeDrag: handlers.end,
    finishPen: handlers.finishPen,
    clearDrag: handlers.clear,
    toWorld,
  };
}

function appendFreehandPoint(points: WorldPoint[], world: WorldPoint): boolean {
  const last = points[points.length - 1];
  if (last && Math.hypot(world.x - last.x, world.y - last.y) < 2) return false;
  points.push(world);
  return true;
}

/** Commit a drawn arrow from the exact press point to the release point. */
function commitConnectorDrag(tool: string, start: WorldPoint, end: WorldPoint): boolean {
  if (Math.hypot(end.x - start.x, end.y - start.y) < 6) return false;
  useDocStore.getState().createToolEntity(tool, {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.max(1, Math.abs(end.x - start.x)),
    height: Math.max(1, Math.abs(end.y - start.y)),
    startX: start.x,
    startY: start.y,
    endX: end.x,
    endY: end.y,
  });
  return true;
}

function commitDragRect(rect: DragRect, tool: string): boolean {
  const width = Math.abs(rect.endX - rect.startX);
  const height = Math.abs(rect.endY - rect.startY);
  const allowClick = CLICK_OR_DRAG_TOOLS.has(tool);
  if (!allowClick && width < 2 && height < 2) return false;
  const id = useDocStore.getState().createToolEntity(tool, {
    x: Math.min(rect.startX, rect.endX),
    y: Math.min(rect.startY, rect.endY),
    width: Math.max(width, allowClick ? 140 : width),
    height: Math.max(height, allowClick ? 40 : height),
    startX: rect.startX,
    startY: rect.startY,
    endX: rect.endX,
    endY: rect.endY,
  });
  enterTextEditIfNeeded(tool, id);
  return true;
}

/** After creating a text object, open inline editing and return to Select. */
function enterTextEditIfNeeded(tool: string, id: EntityId | null): void {
  if (!id || !TEXT_TOOLS.has(tool)) return;
  const state = useDocStore.getState();
  const entity = state.bundle.pages[state.activePageId]?.entities[id];
  if (entity?.type !== 'text') return;
  useUiStore.getState().setActiveTool('select');
  useUiStore.getState().setEditingTextId(id);
}

function commitRectDrag(
  startRef: { current: WorldPoint | null },
  rectRef: { current: DragRect | null },
  tool: string,
): boolean {
  const start = startRef.current;
  const rect = rectRef.current;
  startRef.current = null;
  rectRef.current = null;
  if (!start || !rect) return false;
  return commitDragRect(rect, tool);
}
