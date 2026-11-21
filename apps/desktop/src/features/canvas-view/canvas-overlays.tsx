/**
 * Canvas DOM overlays: drag preview, selection box, rulers, active-tool badge.
 * Purely presentational — state comes from the stores via props.
 */
import { useTranslation } from 'react-i18next';
import type { EntityId, Camera } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { RulersLayer } from './rulers-layer';
import type { Viewport } from '@bayan/canvas-controller';
import type { DragRect } from './use-canvas-drawing';

export function CanvasOverlays({
  camera,
  dragRect,
  rulersVisible,
  selectedIds,
  viewport,
}: {
  camera: Camera;
  dragRect: DragRect | null;
  rulersVisible: boolean;
  selectedIds: EntityId[];
  viewport: Viewport;
}): React.ReactNode {
  const selectionBox = selectionScreenBox(selectedIds);
  return (
    <>
      {dragRect ? <DragPreview rect={dragRect} camera={camera} /> : null}
      {selectionBox ? (
        <div aria-hidden className="pointer-events-none absolute border border-[var(--accent-primary)]" style={selectionBox} />
      ) : null}
      <RulersLayer visible={rulersVisible} camera={camera} viewport={viewport} />
      <ActiveToolBadge zoom={camera.zoom} />
    </>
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

function DragPreview({ rect, camera }: { rect: DragRect; camera: Camera }) {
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
  camera: Camera,
): React.CSSProperties {
  return {
    left: (rect.x - camera.x) * camera.zoom,
    top: (rect.y - camera.y) * camera.zoom,
    width: rect.width * camera.zoom,
    height: rect.height * camera.zoom,
  };
}

/** Selection outline in screen space (simple bbox; handles land in P3). */
function selectionScreenBox(selectedIds: EntityId[]): React.CSSProperties | null {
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
