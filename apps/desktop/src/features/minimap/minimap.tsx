/**
 * Canvas minimap / navigator: draws every entity of the active page plus the
 * current viewport rectangle. Click or drag inside it to recenter the camera.
 */
import { useTranslation } from 'react-i18next';
import { unionBounds } from '@bayan/canvas-controller';
import type { Viewport } from '@bayan/canvas-controller';
import { createPortal } from 'react-dom';
import type { Camera } from '@bayan/shared-types';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import type { UiScale } from '../../stores/ui-store';

const MAP_WIDTH = 168;
const MAP_HEIGHT = 104;
const PAD = 20;
const UI_SCALE_FACTOR: Record<UiScale, number> = { normal: 1, large: 1.125, presentation: 1.35 };

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface MapMetrics {
  width: number;
  height: number;
  pad: number;
}

function metricsFor(uiScale: UiScale): MapMetrics {
  const factor = UI_SCALE_FACTOR[uiScale];
  return { width: MAP_WIDTH * factor, height: MAP_HEIGHT * factor, pad: PAD * factor };
}

function scaleFor(bounds: Box, metrics: MapMetrics): number {
  return Math.min((metrics.width - metrics.pad) / Math.max(bounds.width, 1), (metrics.height - metrics.pad) / Math.max(bounds.height, 1));
}

function toMap(box: Box, bounds: Box, metrics: MapMetrics): { left: number; top: number; width: number; height: number } {
  const scale = scaleFor(bounds, metrics);
  return {
    left: metrics.pad / 2 + (box.x - bounds.x) * scale,
    top: metrics.pad / 2 + (box.y - bounds.y) * scale,
    width: Math.max(2, box.width * scale),
    height: Math.max(2, box.height * scale),
  };
}

function MapBoard({
  entities,
  bounds,
  viewBox,
  metrics,
  onJump,
}: {
  entities: AnyCanvasEntity[];
  bounds: Box;
  viewBox: Box;
  metrics: MapMetrics;
  onJump: (clientX: number, clientY: number, el: HTMLElement) => void;
}): React.ReactNode {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-label={t('app.view.minimap')}
      title={t('app.view.minimap')}
      onPointerDown={(e) => { e.stopPropagation(); onJump(e.clientX, e.clientY, e.currentTarget); }}
      onPointerMove={(e) => { if (e.buttons === 1) onJump(e.clientX, e.clientY, e.currentTarget); }}
      className="relative block cursor-crosshair overflow-hidden rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-app)]"
      style={{ width: metrics.width, height: metrics.height }}
    >
      {entities.map((entity) => (
        <span
          key={entity.id}
          className="pointer-events-none absolute rounded-[1px] bg-[var(--bg-secondary)]"
          style={toMap(entity.transform, bounds, metrics)}
        />
      ))}
      <span
        className="pointer-events-none absolute rounded-[2px] border border-[var(--accent-primary)] bg-[var(--accent-subtle)]"
        style={toMap(viewBox, bounds, metrics)}
      />
    </button>
  );
}

export function Minimap({ camera, viewport }: { camera: Camera; viewport: Viewport }) {
  const visible = useUiStore((s) => s.minimapVisible);
  const uiScale = useUiStore((s) => s.uiScale);
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const setCamera = useDocStore((s) => s.setCamera);
  if (!visible || !page) return null;

  const entities = page.layerOrder
    .flatMap((layerId) => page.layers[layerId]?.entityOrder ?? [])
    .map((id) => page.entities[id])
    .filter((e): e is AnyCanvasEntity => e !== undefined);
  const worldBox = unionBounds(entities);
  if (entities.length === 0 || !worldBox) return null;

  const halfW = viewport.width / 2 / camera.zoom;
  const halfH = viewport.height / 2 / camera.zoom;
  const viewBox: Box = { x: camera.x - halfW, y: camera.y - halfH, width: halfW * 2, height: halfH * 2 };
  const minX = Math.min(worldBox.x, viewBox.x);
  const minY = Math.min(worldBox.y, viewBox.y);
  const maxX = Math.max(worldBox.x + worldBox.width, viewBox.x + viewBox.width);
  const maxY = Math.max(worldBox.y + worldBox.height, viewBox.y + viewBox.height);
  const bounds: Box = { x: minX, y: minY, width: maxX - minX, height: maxY - minY };

  const metrics = metricsFor(uiScale);
  const jump = (clientX: number, clientY: number, el: HTMLElement): void => {
    const rect = el.getBoundingClientRect();
    const scale = scaleFor(bounds, metrics);
    setCamera({
      ...camera,
      x: bounds.x + (clientX - rect.left - metrics.pad / 2) / scale,
      y: bounds.y + (clientY - rect.top - metrics.pad / 2) / scale,
    });
  };

  // Portalled to the document root: the canvas is forced LTR for coordinates,
  // so an inline end-aligned minimap would stay on the right in RTL and collide
  // with the inspector. At the root it mirrors with the rest of the chrome.
  return createPortal(
    <div className="pointer-events-auto fixed end-3 bottom-16 z-[var(--z-panels)] rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-panel)]">
      <MapBoard entities={entities} bounds={bounds} viewBox={viewBox} metrics={metrics} onJump={jump} />
    </div>,
    document.body,
  );
}
