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
  const toWorld = usePointerToWorld(getViewport);

  const beginShapeDrag = useCallback(
    (world: WorldPoint): boolean => {
      if (!isShapeTool(activeTool)) return false;
      dragStartWorld.current = world;
      setDragRect({ startX: world.x, startY: world.y, endX: world.x, endY: world.y });
      return true;
    },
    [activeTool],
  );

  const updateShapeDrag = useCallback(
    (world: WorldPoint): boolean => {
      if (!dragStartWorld.current) return false;
      setDragRect((prev) => (prev ? { ...prev, endX: world.x, endY: world.y } : prev));
      return true;
    },
    [],
  );

  /** Commit the shape as a single history command; returns true when consumed. */
  const endShapeDrag = useCallback((): boolean => {
    const start = dragStartWorld.current;
    const rect = dragRect;
    dragStartWorld.current = null;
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
  }, [dragRect]);

  const clearDrag = useCallback((): void => {
    dragStartWorld.current = null;
    setDragRect(null);
  }, []);

  return { dragRect, beginShapeDrag, updateShapeDrag, endShapeDrag, clearDrag, toWorld };
}
