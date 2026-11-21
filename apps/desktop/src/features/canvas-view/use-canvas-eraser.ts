/** Eraser tool (P3.4): erase the topmost entity under the world point. */
import { useCallback } from 'react';
import type { WorldPoint } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';

export function useCanvasEraser(activeTool: string) {
  const eraseAtPoint = useCallback(
    (world: WorldPoint): boolean => {
      if (activeTool !== 'eraser') return false;
      useDocStore.getState().eraseAt(world);
      return true;
    },
    [activeTool],
  );
  return { eraseAtPoint };
}
