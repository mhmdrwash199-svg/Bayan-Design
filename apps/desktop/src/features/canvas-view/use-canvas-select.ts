/** Select tool: hit-test painter order; empty click clears (design.md §12). */
import { useCallback } from 'react';
import { hitTest } from '@bayan/canvas-controller';
import type { WorldPoint } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';

interface SelectOptions {
  activeTool: string;
}

export function useCanvasSelect({ activeTool }: SelectOptions) {
  const handleSelect = useCallback(
    (world: WorldPoint): boolean => {
      if (activeTool !== 'select') return false;
      const state = useDocStore.getState();
      const page = state.bundle.pages[state.activePageId];
      const order = page?.layerOrder.flatMap((l) => page.layers[l]?.entityOrder ?? []) ?? [];
      const entities = order.map((id) => page?.entities[id]).filter((x): x is NonNullable<typeof x> => x !== undefined);
      const hit = hitTest(world, entities);
      state.select(hit ? [hit.id] : []);
      return true;
    },
    [activeTool],
  );
  return { handleSelect };
}
