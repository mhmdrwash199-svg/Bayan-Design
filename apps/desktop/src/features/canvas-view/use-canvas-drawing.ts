/**
 * Shape drag-create + select-tool hit selection (P2.4).
 * Drag-create commits ONE history command on pointer-up (ERR-011 pattern);
 * the preview rect is DOM-only and never enters the document.
 */
import { useCallback, useRef, useState } from 'react';
import type { WorldPoint } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';
import { usePointerToWorld } from './use-pointer-to-world';

export interface DragRect {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface DrawOptions {
  activeTool: string;
  getViewport: () => { width: number; height: number };
}

function isDragCreateTool(tool: string): boolean {
  return (
    [
      'rect',
      'roundedRect',
      'square',
      'circle',
      'ellipse',
      'triangle',
      'polygon',
      'star',
      'diamond',
      'line',
      'frame',
      'text',
      'stickyNote',
      'callout',
      'label',
    ].includes(tool) ||
    tool.startsWith('arrow') ||
    tool.startsWith('connector')
  );
}

/** Eraser removes hit entities (design.md §7.2 Drawing Group). */

/** Freehand-family tools: pointer path -> PathEntity (P3.4). */
function isFreehandTool(tool: string): boolean {
  return ['pen', 'pencil', 'freehand', 'brush', 'highlighter'].includes(tool);
}

function toolToPathTool(tool: string): 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter' {
  return tool as 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter';
}


export function useCanvasDrawing({ activeTool, getViewport }: DrawOptions) {
  const [dragRect, setDragRect] = useState<DragRect | null>(null);
  const dragStartWorld = useRef<WorldPoint | null>(null);
  /** Ref mirror of the drag rect: pointerup must read the FINAL position
   * synchronously (React batches state; a stale closure loses the drag). */
  const dragRectRef = useRef<DragRect | null>(null);
  /** Freehand in-progress points (ref for the same batching reason). */
  const freehandPoints = useRef<WorldPoint[] | null>(null);
  const toWorld = usePointerToWorld(getViewport);

  const beginShapeDrag = useCallback(
    (world: WorldPoint): boolean => {
      if (isFreehandTool(activeTool)) {
        freehandPoints.current = [world];
        return true;
      }
      if (!isDragCreateTool(activeTool)) return false;
      dragStartWorld.current = world;
      dragRectRef.current = { startX: world.x, startY: world.y, endX: world.x, endY: world.y };
      setDragRect(dragRectRef.current);
      return true;
    },
    [activeTool],
  );

  const updateShapeDrag = useCallback(
    (world: WorldPoint): boolean => {
      if (freehandPoints.current) return updateFreehand(freehandPoints.current, world);
      if (!dragStartWorld.current || !dragRectRef.current) return false;
      dragRectRef.current = { ...dragRectRef.current, endX: world.x, endY: world.y };
      setDragRect(dragRectRef.current);
      return true;
    },
    [],
  );

  /** Commit the shape as a single history command; returns true when consumed. */
  const endShapeDrag = useCallback((): boolean => {
    if (freehandPoints.current) {
      const points = freehandPoints.current;
      freehandPoints.current = null;
      if (points.length < 2) return false;
      useDocStore.getState().createPath(points, toolToPathTool(activeTool));
      return true;
    }
    return commitRectDrag(dragStartWorld, dragRectRef, activeTool);
  }, [activeTool]);

  const clearDrag = useCallback((): void => {
    dragStartWorld.current = null;
    dragRectRef.current = null;
    freehandPoints.current = null;
    setDragRect(null);
  }, []);

  return { dragRect, beginShapeDrag, updateShapeDrag, endShapeDrag, clearDrag, toWorld };
}

function updateFreehand(points: WorldPoint[], world: WorldPoint): boolean {
  // Throttle: skip points closer than 2 world units to the last one.
  const last = points[points.length - 1];
  if (last && Math.hypot(world.x - last.x, world.y - last.y) < 2) return true;
  points.push(world);
  return true;
}

function commitDragRect(rect: DragRect, tool: string): boolean {
  const width = Math.abs(rect.endX - rect.startX);
  const height = Math.abs(rect.endY - rect.startY);
  const isTextLike = ['text', 'stickyNote', 'callout', 'label'].includes(tool);
  if (!isTextLike && width < 2 && height < 2) return false; // click without drag
  useDocStore.getState().createToolEntity(tool, {
    x: Math.min(rect.startX, rect.endX),
    y: Math.min(rect.startY, rect.endY),
    width: Math.max(width, isTextLike ? 140 : width),
    height: Math.max(height, isTextLike ? 40 : height),
    startX: rect.startX,
    startY: rect.startY,
    endX: rect.endX,
    endY: rect.endY,
  });
  return true;
}

/** Reset drag refs and commit the drag rect through the store. */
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
