/**
 * Connector selection UI: highlights the route and shows two draggable
 * endpoint handles instead of a resize box. Endpoints snap to the nearest
 * shape edge and bind to it, so arrows stick when the shape moves (ERR-005).
 */
import { useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { bindingForAnchor, edgeBindingAt, nearestAnchorPoint, routePoints, screenToWorld, worldToScreen } from '@bayan/canvas-controller';
import type { Viewport } from '@bayan/canvas-controller';
import type { Camera, ScreenPoint, WorldPoint } from '@bayan/shared-types';
import type { AnyCanvasEntity, ConnectorEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import type { EndpointSide } from '../../stores/doc-store-connector';

const ANCHOR_SNAP_PX = 20;
const SNAP_PAD_PX = 14;

function worldFromEvent(container: HTMLElement, camera: Camera, viewport: Viewport, clientX: number, clientY: number): WorldPoint {
  const rect = container.getBoundingClientRect();
  const screen: ScreenPoint = { x: clientX - rect.left, y: clientY - rect.top } as ScreenPoint;
  return screenToWorld(screen, camera, viewport);
}

function entitiesMap(): Record<string, AnyCanvasEntity> {
  const state = useDocStore.getState();
  return state.bundle.pages[state.activePageId]?.entities ?? {};
}

function endDrag(entity: ConnectorEntity, side: EndpointSide, world: WorldPoint, zoom: number): void {
  const entities = entitiesMap();
  const anchor = nearestAnchorPoint(world, entities, ANCHOR_SNAP_PX / zoom, entity.id);
  const hit = anchor ? null : edgeBindingAt(world, entities, SNAP_PAD_PX / zoom, entity.id);
  const point = anchor?.point ?? hit?.point ?? { x: world.x, y: world.y };
  const binding = anchor ? bindingForAnchor(anchor) : (hit?.binding ?? null);
  useDocStore.getState().setConnectorEndpoint(entity.id, side, point, binding, `endpoint:${entity.id}:${side}`);
}

function useEndpointDrag(entity: ConnectorEntity, camera: Camera, viewport: Viewport, containerRef: RefObject<HTMLDivElement | null>) {
  const [dragging, setDragging] = useState<EndpointSide | null>(null);
  const handleProps = (side: EndpointSide) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>): void => {
      e.stopPropagation();
      setDragging(side);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // synthetic/lost pointers cannot be captured — dragging still works
      }
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>): void => {
      if (dragging !== side) return;
      e.stopPropagation();
      const container = containerRef.current;
      if (container) endDrag(entity, side, worldFromEvent(container, camera, viewport, e.clientX, e.clientY), camera.zoom);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>): void => {
      e.stopPropagation();
      setDragging(null);
    },
  });
  return { dragging, handleProps };
}

export function ConnectorHandles({
  camera,
  viewport,
  containerRef,
}: {
  camera: Camera;
  viewport: Viewport;
  containerRef: RefObject<HTMLDivElement | null>;
}) {
  const entity = useDocStore((s): ConnectorEntity | undefined => {
    if (s.selectedIds.length !== 1) return undefined;
    const id = s.selectedIds[0];
    const candidate = id ? s.bundle.pages[s.activePageId]?.entities[id] : undefined;
    return candidate?.type === 'connector' ? candidate : undefined;
  });
  const drag = useEndpointDrag(entity ?? ({} as ConnectorEntity), camera, viewport, containerRef);
  if (!entity) return null;

  const start = worldToScreen(entity.startPoint as WorldPoint, camera, viewport);
  const end = worldToScreen(entity.endPoint as WorldPoint, camera, viewport);
  const polyline = routePoints(entity, entitiesMap())
    .map((p) => worldToScreen(p, camera, viewport))
    .map((p) => `${p.x},${p.y}`)
    .join(' ');

  return (
    <div className="pointer-events-none absolute inset-0 z-[var(--z-canvas-overlays)]">
      <svg aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
        <polyline points={polyline} fill="none" stroke="var(--accent-primary)" strokeWidth={1} strokeDasharray="4 3" />
      </svg>
      <Handle x={start.x} y={start.y} label="Start point" active={drag.dragging === 'start'} {...drag.handleProps('start')} />
      <Handle x={end.x} y={end.y} label="End point" active={drag.dragging === 'end'} {...drag.handleProps('end')} />
    </div>
  );
}

function Handle({
  x,
  y,
  label,
  active,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  x: number;
  y: number;
  label: string;
  active: boolean;
  onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      className="pointer-events-auto absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-crosshair items-center justify-center rounded-full"
      style={{ left: x, top: y }}
    >
      <span
        aria-hidden
        className={`block h-3 w-3 rounded-full border-2 border-[var(--accent-primary)] shadow-[0_0_0_1px_var(--bg-surface)] ${
          active ? 'bg-[var(--accent-primary)]' : 'bg-[var(--bg-surface)]'
        }`}
      />
    </button>
  );
}
