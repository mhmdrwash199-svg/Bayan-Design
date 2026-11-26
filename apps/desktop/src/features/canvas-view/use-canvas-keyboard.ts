/**
 * Keyboard for the canvas: Space = hand, Delete = remove selection,
 * arrows = nudge (1px / Shift 10px — design.md §15 accessibility).
 */
import { useEffect } from 'react';
import { useDocStore } from '../../stores/doc-store';

export function useCanvasKeyboard(): void {
  useEffect(() => {
    const isTyping = (): boolean => {
      const el = document.activeElement;
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable);
    };
    const down = (e: KeyboardEvent): void => {
      // Never hijack keys while the inline text editor (or any field) has focus.
      if (isTyping()) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        useDocStore.getState().deleteSelected();
        return;
      }
      const arrowDelta: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      };
      const delta = arrowDelta[e.key];
      if (!delta) return;
      const step = e.shiftKey ? 10 : 1;
      const state = useDocStore.getState();
      for (const id of state.selectedIds) {
        const entity = state.bundle.pages[state.activePageId]?.entities[id];
        if (entity) {
          state.moveEntity(id, { x: entity.transform.x + delta[0] * step, y: entity.transform.y + delta[1] * step }, `nudge:${id}`);
        }
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
}
