/**
 * Canvas interactions composition (P2.4): combines camera, drawing, select
 * and keyboard hooks into pointer handlers for the canvas surface.
 */
import { useCallback } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { useUiStore } from '../../stores/ui-store';
import { useCanvasCamera } from './use-canvas-camera';
import { useCanvasDrawing } from './use-canvas-drawing';
import { useCanvasSelect } from './use-canvas-select';
import { useCanvasEraser } from './use-canvas-eraser';
import { useCanvasKeyboard } from './use-canvas-keyboard';

interface CanvasOptions {
  getViewport: () => { width: number; height: number };
}

export function useCanvasInteractions({ getViewport }: CanvasOptions) {
  const activeTool = useUiStore((s) => s.activeTool);
  const cameraCtl = useCanvasCamera({ getViewport });
  const draw = useCanvasDrawing({ activeTool, getViewport });
  const select = useCanvasSelect({ activeTool });
  const eraser = useCanvasEraser(activeTool);
  useCanvasKeyboard();

  const onWheel = useCallback(
    (e: ReactWheelEvent<HTMLDivElement>): void => cameraCtl.onWheel(e),
    [cameraCtl],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>): void => {
      const world = draw.toWorld(e);
      if (cameraCtl.spacePressed.current || activeTool === 'hand') {
        cameraCtl.beginPan(e);
        return;
      }
      if (draw.beginShapeDrag(world)) return;
      if (eraser.eraseAtPoint(world)) return;
      select.handleSelect(world);
    },
    [activeTool, cameraCtl, draw, select, eraser],
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>): void => {
      const world = draw.toWorld(e);
      useUiStore.getState().setCursor(Math.round(world.x), Math.round(world.y));
      if (cameraCtl.movePan(e)) return;
      draw.updateShapeDrag(world);
    },
    [cameraCtl, draw],
  );

  const onPointerUp = useCallback((): void => {
    cameraCtl.endPan();
    draw.endShapeDrag();
  }, [cameraCtl, draw]);

  const onPointerLeave = useCallback((): void => {
    cameraCtl.endPan();
    draw.clearDrag();
  }, [cameraCtl, draw]);

  return { activeTool, dragRect: draw.dragRect, onWheel, onPointerDown, onPointerMove, onPointerUp, onPointerLeave };
}
