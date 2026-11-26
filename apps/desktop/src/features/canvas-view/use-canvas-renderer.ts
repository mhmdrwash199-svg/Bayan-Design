/**
 * Renderer lifecycle + document/camera sync effects:
 * - Mounts/remounts Fabric at exact container viewport dimensions.
 * - Computes RenderDiff between previous and current entity snapshots so Undo,
 *   Redo, Load, New Project, Style changes, and Resize all render reliably.
 * - Disposes cleanly on unmount/resize (ERR-016).
 */
import { useEffect, useRef } from 'react';
import { computeRenderDiff, createFabricRenderer } from '@bayan/graphics-engine';
import type { IRendererAdapter, RenderDiff, RenderOp } from '@bayan/graphics-engine';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { registerRenderer, unregisterRenderer } from '../../services/renderer-bridge';

/** Expand style/drawingStyle updates into remove+add so Rough/fill/stroke repaint. */
function expandStyleRebuilds(diff: RenderDiff): RenderDiff {
  const ops: RenderOp[] = [];
  for (const op of diff.ops) {
    if (op.kind === 'update' && (op.changed.includes('style') || op.changed.includes('drawingStyle'))) {
      ops.push({ kind: 'remove', entityId: op.entityId }, { kind: 'add', entityId: op.entityId, entity: op.entity });
    } else {
      ops.push(op);
    }
  }
  return { ops };
}

function mountScene(container: HTMLDivElement, width: number, height: number) {
  const hostDiv = document.createElement('div');
  hostDiv.className = 'pointer-events-none absolute inset-0 z-0';
  // Stable hook for PNG export (document-io queries this canvas).
  hostDiv.setAttribute('data-testid', 'bayan-canvas');
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  hostDiv.appendChild(canvas);
  container.prepend(hostDiv);

  const adapter = createFabricRenderer();
  adapter.mount({ canvas, width, height });
  const state = useDocStore.getState();
  adapter.setCamera(state.camera);
  const entities = (state.bundle.pages[state.activePageId]?.entities ?? {}) as Record<string, AnyCanvasEntity>;
  const initialDiff = computeRenderDiff({}, entities);
  if (initialDiff.ops.length > 0) adapter.applyDiff(initialDiff);
  return { adapter, hostDiv, entities };
}

export function useCanvasRenderer(
  canvasHostRef: React.RefObject<HTMLDivElement | null>,
  viewport: { width: number; height: number },
): { adapterRef: { current: IRendererAdapter | null } } {
  const adapterRef = useRef<IRendererAdapter | null>(null);
  const prevEntitiesRef = useRef<Record<string, AnyCanvasEntity>>({});
  const revision = useDocStore((s) => s.revision);
  const camera = useDocStore((s) => s.camera);
  const selectedCount = useDocStore((s) => s.selectedIds.length);
  const setSelectionCount = useUiStore((s) => s.setSelectionCount);

  useEffect(() => {
    const container = canvasHostRef.current;
    if (!container || viewport.width <= 0 || viewport.height <= 0) return undefined;
    const mounted = mountScene(container, viewport.width, viewport.height);
    adapterRef.current = mounted.adapter;
    registerRenderer(mounted.adapter);
    prevEntitiesRef.current = mounted.entities;
    return () => {
      unregisterRenderer(mounted.adapter);
      mounted.adapter.dispose();
      adapterRef.current = null;
      prevEntitiesRef.current = {};
      mounted.hostDiv.remove();
    };
  }, [canvasHostRef, viewport.width, viewport.height]);

  useEffect(() => {
    const adapter = adapterRef.current;
    if (!adapter) return;
    const state = useDocStore.getState();
    const nextEntities = (state.bundle.pages[state.activePageId]?.entities ?? {}) as Record<string, AnyCanvasEntity>;
    const diff = expandStyleRebuilds(computeRenderDiff(prevEntitiesRef.current, nextEntities));
    if (diff.ops.length > 0) adapter.applyDiff(diff);
    prevEntitiesRef.current = nextEntities;
  }, [revision]);

  useEffect(() => { adapterRef.current?.setCamera(camera); }, [camera]);
  useEffect(() => { setSelectionCount(selectedCount); }, [selectedCount, setSelectionCount]);

  return { adapterRef };
}
