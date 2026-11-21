/**
 * Canvas camera interactions: wheel zoom-to-cursor / pan + space-hand.
 * (design.md §12 Zoom UX, §13 Space = temporary Hand.)
 */
import { useCallback, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { zoomAt } from '@bayan/canvas-controller';
import { useDocStore } from '../../stores/doc-store';

interface CameraOptions {
  getViewport: () => { width: number; height: number };
}

export function useCanvasCamera({ getViewport }: CameraOptions) {
  const spacePressed = useRef(false);
  const panStart = useRef<{ x: number; y: number; camera: { x: number; y: number; zoom: number } } | null>(null);

  /** wheel: ctrl/meta = zoom to cursor; plain = pan (design.md §12). */
  const onWheel = useCallback(
    (e: ReactWheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const camera = useDocStore.getState().camera;
      if (e.ctrlKey || e.metaKey) {
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        useDocStore.getState().setCamera(zoomAt(camera, screen as never, factor, getViewport()));
      } else {
        useDocStore.getState().setCamera({
          ...camera,
          x: camera.x + e.deltaX / camera.zoom,
          y: camera.y + e.deltaY / camera.zoom,
        });
      }
    },
    [getViewport],
  );

  const isPanning = useCallback(() => spacePressed.current, []);

  const beginPan = useCallback((e: ReactPointerEvent<HTMLDivElement>): void => {
    panStart.current = { x: e.clientX, y: e.clientY, camera: useDocStore.getState().camera };
  }, []);

  const movePan = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>): boolean => {
      if (!panStart.current) return false;
      const { x, y, camera } = panStart.current;
      useDocStore.getState().setCamera({
        ...camera,
        x: camera.x - (e.clientX - x) / camera.zoom,
        y: camera.y - (e.clientY - y) / camera.zoom,
      });
      return true;
    },
    [],
  );

  const endPan = useCallback((): void => {
    panStart.current = null;
  }, []);

  return { onWheel, isPanning, beginPan, movePan, endPan, spacePressed };
}
