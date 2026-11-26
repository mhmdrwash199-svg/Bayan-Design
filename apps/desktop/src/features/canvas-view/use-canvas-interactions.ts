/**
 * Canvas interactions composition: combines camera, drawing, select-drag,
 * eraser-drag, and keyboard hooks into pointer handlers for the canvas surface.
 */
import { useCallback } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { hitTest } from '@bayan/canvas-controller';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useUiStore } from '../../stores/ui-store';
import { useDocStore } from '../../stores/doc-store';
import { useCanvasCamera } from './use-canvas-camera';
import { useCanvasDrawing } from './use-canvas-drawing';
import { useCanvasSelect } from './use-canvas-select';
import { useCanvasEraser } from './use-canvas-eraser';
import { useCanvasKeyboard } from './use-canvas-keyboard';

interface CanvasOptions {
  getViewport: () => { width: number; height: number };
}

function startTextEditing(world: { x: number; y: number }): void {
  const state = useDocStore.getState();
  const page = state.bundle.pages[state.activePageId];
  if (!page) return;
  const entities = page.layerOrder
    .flatMap((layerId) => page.layers[layerId]?.entityOrder ?? [])
    .map((id) => page.entities[id])
    .filter((entity): entity is AnyCanvasEntity => entity !== undefined);
  const hit = hitTest(world, entities);
  if (hit?.type !== 'text') return;
  state.select([hit.id]);
  useUiStore.getState().setEditingTextId(hit.id);
}

function capturePointerSafe(e: ReactPointerEvent<HTMLDivElement>): void {
  if (typeof e.currentTarget.setPointerCapture !== 'function') return;
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    // Synthetic test events may omit a real active pointerId.
  }
}

export function useCanvasInteractions({ getViewport }: CanvasOptions) {
  const activeTool = useUiStore((s) => s.activeTool);
  const cameraCtl = useCanvasCamera({ getViewport });
  const draw = useCanvasDrawing({ activeTool, getViewport });
  const select = useCanvasSelect({ activeTool });
  const eraser = useCanvasEraser(activeTool);
  useCanvasKeyboard();

  const onWheel = useCallback((e: ReactWheelEvent<HTMLDivElement>) => cameraCtl.onWheel(e), [cameraCtl]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>): void => {
      capturePointerSafe(e);
      const world = draw.toWorld(e);
      if (cameraCtl.spacePressed.current || activeTool === 'hand') { cameraCtl.beginPan(e); return; }
      if (!draw.beginShapeDrag(world) && !eraser.beginErase(world)) select.beginSelect(world, e.shiftKey);
    },
    [activeTool, cameraCtl, draw, select, eraser],
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>): void => {
      const world = draw.toWorld(e);
      useUiStore.getState().setCursor(Math.round(world.x), Math.round(world.y));
      if (!cameraCtl.movePan(e) && !draw.updateShapeDrag(world) && !eraser.moveErase(world)) select.moveSelect(world);
    },
    [cameraCtl, draw, eraser, select],
  );

  const onPointerUp = useCallback((): void => {
    cameraCtl.endPan(); draw.endShapeDrag(); eraser.endErase(); select.endSelect();
  }, [cameraCtl, draw, eraser, select]);

  const onPointerLeave = useCallback((): void => {
    cameraCtl.endPan(); draw.clearDrag(); eraser.endErase(); select.endSelect();
  }, [cameraCtl, draw, eraser, select]);

  /** Double-click finishes a pen draft, or edits a text entity in place. */
  const onDoubleClick = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>): void => {
      if (activeTool === 'pen') {
        draw.finishPen();
        return;
      }
      if (activeTool !== 'select') return;
      startTextEditing(draw.toWorld(e));
    },
    [activeTool, draw],
  );

  return { activeTool, dragRect: draw.dragRect, connectorDraft: draw.connectorDraft, marqueeRect: select.marqueeRect, strokePreview: draw.strokePreview, laserDraft: draw.laserDraft, onWheel, onPointerDown, onPointerMove, onPointerUp, onPointerLeave, onDoubleClick };
}
