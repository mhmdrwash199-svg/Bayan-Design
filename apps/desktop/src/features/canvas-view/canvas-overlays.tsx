/**
 * Canvas DOM overlays: drag preview, live freehand stroke preview, and selection
 * bounding box with corner handles. All world->screen math uses `worldToScreen`
 * from @bayan/canvas-controller so overlays align pixel-for-pixel with Fabric.
 */
import type { SVGProps } from 'react';
import { brushRibbonPathData, polylinePathData, smoothPathData } from '@bayan/graphics-engine';
import { worldToScreen } from '@bayan/canvas-controller';
import type { Viewport } from '@bayan/canvas-controller';
import type { EntityId, Camera, WorldPoint } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';
import { PATH_SMOOTHING } from '../../stores/path-style';
import type { ConnectorDraft, DragRect } from './use-canvas-drawing';
import type { StrokeDraft } from './stroke-preview';
import type { LaserDraft } from './use-laser-draft';
import { LASER_FADE_MS } from './use-laser-draft';

export function CanvasOverlays({
  camera,
  dragRect,
  connectorDraft,
  marqueeRect,
  strokePreview,
  laserDraft,
  selectedIds,
  viewport,
  hidden,
}: {
  camera: Camera;
  dragRect: DragRect | null;
  connectorDraft?: ConnectorDraft | null;
  marqueeRect?: DragRect | null;
  strokePreview: StrokeDraft | null;
  laserDraft?: LaserDraft | null;
  selectedIds: EntityId[];
  viewport: Viewport;
  /** True while inline text editing owns the selection visual. */
  hidden?: boolean;
}): React.ReactNode {
  const selectionBox = hidden ? null : selectionScreenBox(selectedIds, viewport);
  return (
    <div className="pointer-events-none absolute inset-0 z-[var(--z-canvas-overlays)]">
      {dragRect ? <DragPreview rect={dragRect} camera={camera} viewport={viewport} /> : null}
      {connectorDraft ? <ConnectorPreview draft={connectorDraft} camera={camera} viewport={viewport} /> : null}
      {marqueeRect ? <MarqueePreview rect={marqueeRect} camera={camera} viewport={viewport} /> : null}
      {strokePreview && strokePreview.points.length >= 1 ? (
        <StrokePreview draft={strokePreview} camera={camera} viewport={viewport} />
      ) : null}
      {laserDraft && laserDraft.points.length >= 1 ? (
        <LaserPreview draft={laserDraft} camera={camera} viewport={viewport} />
      ) : null}
      {selectionBox ? <SelectionBox style={selectionBox} count={selectedIds.length} /> : null}
    </div>
  );
}

/**
 * Classroom laser: a screen-space glow that fades on release and never commits
 * an entity, so presenting cannot change the document or the undo stack.
 */
function LaserPreview({ draft, camera, viewport }: { draft: LaserDraft; camera: Camera; viewport: Viewport }) {
  const points = draft.points.map((pt) => worldToScreen(pt, camera, viewport));
  const last = points[points.length - 1];
  const d = points.length >= 3 ? smoothPathData(points, 0.85) : polylinePathData(points);
  const line = { fill: 'none', stroke: 'var(--status-danger)', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg
      aria-hidden
      data-laser-preview
      data-laser-fading={draft.fading}
      className="pointer-events-none absolute inset-0 h-full w-full transition-opacity ease-out"
      style={{ opacity: draft.fading ? 0 : 1, transitionDuration: `${LASER_FADE_MS}ms` }}
    >
      <path d={d} {...line} strokeWidth={14} opacity={0.22} />
      <path d={d} {...line} strokeWidth={5} />
      {last ? <circle cx={last.x} cy={last.y} r={7} fill="var(--status-danger)" opacity={0.9} /> : null}
    </svg>
  );
}

/** Live arrow: a dot at press time, a straight line to the cursor and a head. */
function ConnectorPreview({ draft, camera, viewport }: { draft: ConnectorDraft; camera: Camera; viewport: Viewport }) {
  const a = worldToScreen(draft.start, camera, viewport);
  const b = worldToScreen(draft.end, camera, viewport);
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--accent-primary)" strokeWidth={2} strokeLinecap="round" />
      <circle cx={a.x} cy={a.y} r={4} fill="var(--accent-primary)" />
      <ArrowTip from={a} to={b} />
    </svg>
  );
}

function ArrowTip({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const tip = (offset: number): string => `${to.x - 11 * Math.cos(angle + offset)},${to.y - 11 * Math.sin(angle + offset)}`;
  return <polygon points={`${to.x},${to.y} ${tip(0.42)} ${tip(-0.42)}`} fill="var(--accent-primary)" />;
}

function MarqueePreview({ rect, camera, viewport }: { rect: DragRect; camera: Camera; viewport: Viewport }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute rounded-[2px] border border-[var(--accent-primary)] bg-[var(--accent-subtle)]"
      style={worldRectToScreen(
        {
          x: Math.min(rect.startX, rect.endX),
          y: Math.min(rect.startY, rect.endY),
          width: Math.abs(rect.endX - rect.startX),
          height: Math.abs(rect.endY - rect.startY),
        },
        camera,
        viewport,
      )}
    />
  );
}

function SelectionBox({ style, count }: { style: React.CSSProperties; count: number }) {
  const handle =
    'absolute h-2 w-2 rounded-[2px] border border-[var(--accent-primary)] bg-[var(--bg-surface)] shadow-[0_0_0_1px_var(--bg-surface)]';
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute rounded-[2px] border-[1.5px] border-[var(--accent-primary)] ${count > 1 ? 'border-dashed' : ''}`}
      style={style}
    >
      <span className={`${handle} -start-1 -top-1`} />
      <span className={`${handle} -end-1 -top-1`} />
      <span className={`${handle} -bottom-1 -start-1`} />
      <span className={`${handle} -bottom-1 -end-1`} />
    </div>
  );
}

/**
 * Preview uses the exact committed tool style and geometry: brush as a filled
 * ribbon, pen as sharp segments with vertex dots, ink/highlighter smoothed at
 * the chosen width × zoom. What the user sees is what pointer-up commits.
 */
function PenVertices({
  vertices,
  camera,
  viewport,
  color,
  width,
}: {
  vertices: WorldPoint[];
  camera: Camera;
  viewport: Viewport;
  color: string;
  width: number;
}) {
  return (
    <>
      {vertices.map((pt, index) => {
        const s = worldToScreen(pt, camera, viewport);
        return (
          <circle
            key={`${pt.x}:${pt.y}:${index}`}
            cx={s.x}
            cy={s.y}
            r={Math.max(2.5, width / 2)}
            fill={color}
            stroke="var(--bg-surface)"
            strokeWidth={1.5}
          />
        );
      })}
    </>
  );
}

function StrokePreview({ draft, camera, viewport }: { draft: StrokeDraft; camera: Camera; viewport: Viewport }) {
  const points = draft.points.map((pt) => worldToScreen(pt, camera, viewport));
  const color = draft.style.color || 'var(--accent-primary)';
  const width = Math.max(0.75, draft.style.width * camera.zoom);
  const smoothing = PATH_SMOOTHING[draft.tool];
  const common: SVGProps<SVGPathElement> = {
    stroke: color,
    strokeWidth: width,
    strokeLinecap: draft.tool === 'highlighter' ? 'butt' : 'round',
    strokeLinejoin: draft.tool === 'pen' ? 'miter' : 'round',
    opacity: draft.style.opacity,
  };
  return (
    <svg
      aria-hidden
      data-stroke-preview={draft.tool}
      data-preview-width={width}
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {draft.tool === 'brush' ? (
        <path
          d={brushRibbonPathData(points, width, smoothing)}
          fill={color}
          fillOpacity={draft.style.opacity}
        />
      ) : (
        <path
          d={
            draft.tool === 'pen'
              ? polylinePathData(points)
              : smoothPathData(points, smoothing)
          }
          fill="none"
          {...common}
        />
      )}
      {draft.vertices ? (
        <PenVertices vertices={draft.vertices} camera={camera} viewport={viewport} color={color} width={width} />
      ) : null}
    </svg>
  );
}

function DragPreview({ rect, camera, viewport }: { rect: DragRect; camera: Camera; viewport: Viewport }) {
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
        viewport,
      )}
    />
  );
}

function worldRectToScreen(
  rect: { x: number; y: number; width: number; height: number },
  camera: Camera,
  viewport: Viewport,
): React.CSSProperties {
  const topLeft = worldToScreen({ x: rect.x, y: rect.y } as WorldPoint, camera, viewport);
  return {
    left: topLeft.x,
    top: topLeft.y,
    width: Math.max(1, rect.width * camera.zoom),
    height: Math.max(1, rect.height * camera.zoom),
  };
}

function selectionScreenBox(selectedIds: EntityId[], viewport: Viewport): React.CSSProperties | null {
  if (selectedIds.length === 0) return null;
  const state = useDocStore.getState();
  const page = state.bundle.pages[state.activePageId];
  if (!page) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let count = 0;
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (!entity) continue;
    // Arrows are lines: their overlay is the endpoint handles, never a box.
    if (entity.type === 'connector') continue;
    count += 1;
    minX = Math.min(minX, entity.transform.x);
    minY = Math.min(minY, entity.transform.y);
    maxX = Math.max(maxX, entity.transform.x + entity.transform.width);
    maxY = Math.max(maxY, entity.transform.y + entity.transform.height);
  }
  if (count === 0) return null;
  return worldRectToScreen({ x: minX, y: minY, width: maxX - minX, height: maxY - minY }, state.camera, viewport);
}
