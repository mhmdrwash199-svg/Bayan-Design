/** Convert a pointer event to world coordinates for the current camera. */
import { useCallback } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { WorldPoint } from '@bayan/shared-types';
import { screenToWorld } from '@bayan/canvas-controller';
import { useDocStore } from '../../stores/doc-store';

export function usePointerToWorld(getViewport: () => { width: number; height: number }) {
  return useCallback(
    (e: ReactPointerEvent<HTMLDivElement>): WorldPoint => {
      const rect = e.currentTarget.getBoundingClientRect();
      const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      return screenToWorld(screen as never, useDocStore.getState().camera, getViewport());
    },
    [getViewport],
  );
}
