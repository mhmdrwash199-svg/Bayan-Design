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

function isShapeTool(tool: string): boolean {
  return ['rect', 'square', 'circle', 'ellipse', 'triangle', 'line'].includes(tool);
}

export function useCanvasDrawing({ activeTool, getViewport }: DrawOptions) {
  const [dragRect, setDragRect] = useState<DragRect | null>(null);
  const dragStartWorld = useRef<WorldPoint | null>(null);
  /** Ref mirror of the drag rect: pointerup must read the FINAL position
   * synchronously (React batches state; a stale closure loses the drag). */
  const dragRectRef = useRef<DragRect | null>(null);
  const toWorld = usePointerToWorld(getViewport);

  const beginShapeDrag = useCallback(
    (world: WorldPoint): boolean => {
      if (!isShapeTool(activeTool)) return false;
      dragStartWorld.current = world;
      dragRectRef.current = { startX: world.x, startY: world.y, endX: world.x, endY: world.y };
      setDragRect(dragRectRef.current);
      return true;
    },
    [activeTool],
  );

  const updateShapeDrag = useCallback(
    (world: WorldPoint): boolean => {
      if (!dragStartWorld.current || !dragRectRef.current) return false;
      dragRectRef.current = { ...dragRectRef.current, endX: world.x, endY: world.y };
      setDragRect(dragRectRef.current);
      return true;
    },
    [],
  );

  /** Commit the shape as a single history command; returns true when consumed. */
  const endShapeDrag = useCallback((): boolean => {
    const start = dragStartWorld.current;
    const rect = dragRectRef.current;
    dragStartWorld.current = null;
    dragRectRef.current = null;
    setDragRect(null);
    if (!start || !rect) return false;
    const width = Math.abs(rect.endX - rect.startX);
    const height = Math.abs(rect.endY - rect.startY);
    if (width < 2 && height < 2) return false; // click without drag
    useDocStore.getState().createRect({
      x: Math.min(rect.startX, rect.endX),
      y: Math.min(rect.startY, rect.endY),
      width,
      height,
    });
    return true;
  }, []);

  const clearDrag = useCallback((): void => {
    dragStartWorld.current = null;
    dragRectRef.current = null;
    setDragRect(null);
  }, []);

  return { dragRect, beginShapeDrag, updateShapeDrag, endShapeDrag, clearDrag, toWorld };
}
