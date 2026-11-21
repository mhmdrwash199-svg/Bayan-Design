/**
 * Renderer lifecycle + document/camera sync effects (P2.4).
 * Owns the Fabric adapter instance; dispose on unmount (ERR-016 contract).
 */
import { useEffect, useRef } from 'react';
import { createFabricRenderer } from '@bayan/graphics-engine';
import type { IRendererAdapter } from '@bayan/graphics-engine';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';

export function useCanvasRenderer(canvasHostRef: React.RefObject<HTMLDivElement | null>): {
  adapterRef: { current: IRendererAdapter | null };
} {
  const adapterRef = useRef<IRendererAdapter | null>(null);
  const revision = useDocStore((s) => s.revision);
  const camera = useDocStore((s) => s.camera);

  // Mount once; unmount disposes everything (ERR-016).
  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container) return undefined;
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.appendChild(canvas);
    const adapter = createFabricRenderer();
    adapterRef.current = adapter;
    adapter.mount({ canvas, width: container.clientWidth || 1200, height: container.clientHeight || 800 });
    return () => {
      adapter.dispose();
      adapterRef.current = null;
      canvas.remove();
    };
  }, [canvasHostRef]);

  // Document changes -> push the fresh diff to the renderer.
  useEffect(() => {
    const adapter = adapterRef.current;
    if (!adapter) return;
    const state = useDocStore.getState();
    const diff = state.lastDiff;
    if (diff) adapter.applyDiff(diff);
  }, [revision]);

  // Camera changes -> viewport transform only.
  useEffect(() => {
    adapterRef.current?.setCamera(camera);
  }, [camera]);

  // Selection count feeds the status bar + dev overlay (ui-store mirror).
  const setSelectionCount = useUiStore((s) => s.setSelectionCount);
  useEffect(() => {
    setSelectionCount(useDocStore.getState().selectedIds.length);
  }, [revision, setSelectionCount]);

  return { adapterRef };
}
