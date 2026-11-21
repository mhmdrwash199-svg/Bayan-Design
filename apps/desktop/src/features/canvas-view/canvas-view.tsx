/**
 * Region 4 (design.md §8.2): Infinite Canvas. Composition only — renderer
 * lifecycle (use-canvas-renderer), input (use-canvas-interactions), and DOM
 * overlays (drag preview, selection box, grid).
 */
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { useCanvasRenderer } from './use-canvas-renderer';
import { useCanvasInteractions } from './use-canvas-interactions';
import type { DragRect } from './use-canvas-drawing';

export function CanvasView() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const revision = useDocStore((s) => s.revision);
  const camera = useDocStore((s) => s.camera);
  const selectedIds = useDocStore((s) => s.selectedIds);
  const gridVisible = useUiStore((s) => s.gridVisible);
  const activeTool = useUiStore((s) => s.activeTool);

  useCanvasRenderer(containerRef);

  const interactions = useCanvasInteractions({
    getViewport: () => ({
      width: containerRef.current?.clientWidth ?? 1200,
      height: containerRef.current?.clientHeight ?? 800,
    }),
  });

  // revision re-renders so the selection overlay tracks undo/redo
  const selectionBox = revision >= 0 ? selectionScreenBox(selectedIds) : null;

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={t('app.name')}
      data-active-tool={activeTool}
      className={`relative h-full min-w-0 flex-1 overflow-hidden bg-app ${gridVisible ? 'canvas-grid-dots' : ''}`}
      onWheel={interactions.onWheel}
      onPointerDown={interactions.onPointerDown}
      onPointerMove={interactions.onPointerMove}
      onPointerUp={interactions.onPointerUp}
      onPointerLeave={interactions.onPointerLeave}
    >
      {interactions.dragRect ? <DragPreview rect={interactions.dragRect} camera={camera} /> : null}
      {selectionBox ? (
        <div aria-hidden className="pointer-events-none absolute border border-[var(--accent-primary)]" style={selectionBox} />
      ) : null}
      <ActiveToolBadge zoom={camera.zoom} />
    </div>
  );
}

function ActiveToolBadge({ zoom }: { zoom: number }) {
  const { t } = useTranslation();
  const activeTool = useUiStore((s) => s.activeTool);
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inline-start-4 top-4 flex items-center gap-2 rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-1.5 text-sm text-[var(--text-secondary)]"
    >
      <span>{t(`app.toolbar.tools.${activeTool}`)}</span>
      <span className="num text-xs text-[var(--text-muted)]" dir="ltr">
        {Math.round(zoom * 100)}%
      </span>
    </div>
  );
}

function DragPreview({ rect, camera }: { rect: DragRect; camera: { x: number; y: number; zoom: number } }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute border border-[var(--accent-primary)] bg-[var(--accent-subtle)]"
      style={worldRectToScreen(
        {
          x: Math.min(rect.startX, rect.endX),
          y: Math.min(rect.startY, rect.endY),
          width: Math.abs(rect.endX - rect.startX),
          height: Math.abs(rect.endY - rect.startY),
        },
        camera,
      )}
    />
  );
}

function worldRectToScreen(
  rect: { x: number; y: number; width: number; height: number },
  camera: { x: number; y: number; zoom: number },
): React.CSSProperties {
  return {
    left: (rect.x - camera.x) * camera.zoom,
    top: (rect.y - camera.y) * camera.zoom,
    width: rect.width * camera.zoom,
    height: rect.height * camera.zoom,
  };
}

/** Selection outline in screen space (simple bbox; handles land in P3). */
function selectionScreenBox(selectedIds: string[]): React.CSSProperties | null {
  if (selectedIds.length === 0) return null;
  const state = useDocStore.getState();
  const page = state.bundle.pages[state.activePageId];
  const entityMap = (page?.entities ?? {}) as Record<
    string,
    { transform: { x: number; y: number; width: number; height: number } }
  >;
  const picked = selectedIds.map((id) => entityMap[id]).filter((e) => e !== undefined);
  if (picked.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const e of picked) {
    minX = Math.min(minX, e.transform.x);
    minY = Math.min(minY, e.transform.y);
    maxX = Math.max(maxX, e.transform.x + e.transform.width);
    maxY = Math.max(maxY, e.transform.y + e.transform.height);
  }
  return worldRectToScreen({ x: minX, y: minY, width: maxX - minX, height: maxY - minY }, state.camera);
}
