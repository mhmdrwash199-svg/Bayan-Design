/**
 * Region 4 (design.md §8.2): Infinite Canvas. Composition only — renderer
 * lifecycle (use-canvas-renderer), input (use-canvas-interactions), and DOM
 * overlays (CanvasOverlays: drag preview, selection box, rulers, tool badge).
 */
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { useCanvasRenderer } from './use-canvas-renderer';
import { useCanvasInteractions } from './use-canvas-interactions';
import { CanvasOverlays } from './canvas-overlays';

export function CanvasView() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  // revision subscription: re-renders this component so overlays track undo/redo
  useDocStore((s) => s.revision);
  const camera = useDocStore((s) => s.camera);
  const selectedIds = useDocStore((s) => s.selectedIds);
  const gridVisible = useUiStore((s) => s.gridVisible);
  const activeTool = useUiStore((s) => s.activeTool);
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const rulersVisible = page?.canvas.rulers.visible ?? false;
  const surfaceClass = gridVisible ? 'canvas-grid-dots' : '';

  useCanvasRenderer(containerRef);

  const interactions = useCanvasInteractions({
    getViewport: () => ({
      width: containerRef.current?.clientWidth ?? 1200,
      height: containerRef.current?.clientHeight ?? 800,
    }),
  });

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={t('app.name')}
      data-active-tool={activeTool}
      className={`relative h-full min-w-0 flex-1 overflow-hidden bg-app ${surfaceClass}`}
      onWheel={interactions.onWheel}
      onPointerDown={interactions.onPointerDown}
      onPointerMove={interactions.onPointerMove}
      onPointerUp={interactions.onPointerUp}
      onPointerLeave={interactions.onPointerLeave}
    >
      <CanvasOverlays
        camera={camera}
        dragRect={interactions.dragRect}
        rulersVisible={rulersVisible}
        selectedIds={selectedIds}
        viewport={{ width: containerRef.current?.clientWidth ?? 1200, height: containerRef.current?.clientHeight ?? 800 }}
      />
    </div>
  );
}
