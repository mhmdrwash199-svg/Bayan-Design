/** Eraser tool (P3.4): click or drag to erase entities under the cursor. */
import { useCallback, useRef } from 'react';
import type { WorldPoint } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';

export function useCanvasEraser(activeTool: string) {
  const erasingRef = useRef(false);

  const beginErase = useCallback(
    (world: WorldPoint): boolean => {
      if (activeTool !== 'eraser') return false;
      erasingRef.current = true;
      useDocStore.getState().eraseAt(world);
      return true;
    },
    [activeTool],
  );

  const moveErase = useCallback((world: WorldPoint): boolean => {
    if (!erasingRef.current) return false;
    useDocStore.getState().eraseAt(world);
    return true;
  }, []);

  const endErase = useCallback((): void => {
    erasingRef.current = false;
  }, []);

  return { beginErase, moveErase, endErase };
}
