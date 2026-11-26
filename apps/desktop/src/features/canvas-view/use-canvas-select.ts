/**
 * Select tool: click select, Shift+click multi-select, drag to move the whole
 * selection, and drag on empty canvas for a marquee box (rubber-band) select.
 * Every move runs one coalesced history command per entity (ERR-011).
 */
import { useCallback, useRef, useState } from 'react';
import { hitTest } from '@bayan/canvas-controller';
import type { EntityId, WorldPoint } from '@bayan/shared-types';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import type { DragRect } from './use-canvas-drawing';

interface DragMoveState {
  ids: EntityId[];
  origins: Record<string, { x: number; y: number }>;
  start: WorldPoint;
  mergeKey: string;
}

interface MarqueeState {
  start: WorldPoint;
  additive: boolean;
}

export function useCanvasSelect({ activeTool }: { activeTool: string }) {
  const dragRef = useRef<DragMoveState | null>(null);
  const marqueeRef = useRef<MarqueeState | null>(null);
  const marqueeRectRef = useRef<DragRect | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<DragRect | null>(null);
  // State + ref stay in sync so endSelect never updates stores during render.
  const updateMarquee = useCallback((rect: DragRect | null): void => { marqueeRectRef.current = rect; setMarqueeRect(rect); }, []);

  const beginSelect = useCallback(
    (world: WorldPoint, additive = false): boolean => {
      if (activeTool !== 'select') return false;
      const state = useDocStore.getState();
      const hit = hitTest(world, pageEntities());
      if (!hit) {
        dragRef.current = null;
        if (!additive) state.select([]);
        marqueeRef.current = { start: world, additive };
        updateMarquee({ startX: world.x, startY: world.y, endX: world.x, endY: world.y });
        return true;
      }
      marqueeRef.current = null;
      const next = additive
        ? toggleId(state.selectedIds, hit.id)
        : state.selectedIds.includes(hit.id) ? state.selectedIds : [hit.id];
      state.select(next);
      dragRef.current = hit.locked ? null : startDrag(world, next);
      return true;
    },
    [activeTool, updateMarquee],
  );

  const moveSelect = useCallback((world: WorldPoint): boolean => {
    const marquee = marqueeRef.current;
    if (marquee) {
      updateMarquee({ startX: marquee.start.x, startY: marquee.start.y, endX: world.x, endY: world.y });
      return true;
    }
    if (!dragRef.current) return false;
    applyDrag(dragRef.current, world);
    return true;
  }, [updateMarquee]);

  const endSelect = useCallback((): void => {
    const marquee = marqueeRef.current;
    const rect = marqueeRectRef.current;
    dragRef.current = null;
    marqueeRef.current = null;
    updateMarquee(null);
    if (marquee && rect) applyMarquee(marquee, rect);
  }, [updateMarquee]);

  return { beginSelect, moveSelect, endSelect, marqueeRect };
}

function pageEntities(): AnyCanvasEntity[] {
  const state = useDocStore.getState();
  const page = state.bundle.pages[state.activePageId];
  if (!page) return [];
  return page.layerOrder
    .flatMap((layerId) => page.layers[layerId]?.entityOrder ?? [])
    .map((id) => page.entities[id])
    .filter((e): e is AnyCanvasEntity => e !== undefined);
}

function toggleId(selected: EntityId[], id: EntityId): EntityId[] {
  return selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
}

function startDrag(world: WorldPoint, ids: EntityId[]): DragMoveState {
  const state = useDocStore.getState();
  const page = state.bundle.pages[state.activePageId];
  const origins: Record<string, { x: number; y: number }> = {};
  for (const id of ids) {
    const entity = page?.entities[id];
    if (entity) origins[id] = { x: entity.transform.x, y: entity.transform.y };
  }
  return { ids, origins, start: world, mergeKey: `drag-${Date.now()}` };
}

function applyDrag(drag: DragMoveState, world: WorldPoint): void {
  const dx = world.x - drag.start.x;
  const dy = world.y - drag.start.y;
  const state = useDocStore.getState();
  for (const id of drag.ids) {
    const origin = drag.origins[id];
    if (origin) state.moveEntity(id, { x: origin.x + dx, y: origin.y + dy }, drag.mergeKey);
  }
}

function applyMarquee(marquee: MarqueeState, rect: DragRect): void {
  const inside = entitiesInRect(rect);
  const state = useDocStore.getState();
  state.select(marquee.additive ? [...new Set([...state.selectedIds, ...inside])] : inside);
}

function entitiesInRect(rect: DragRect): EntityId[] {
  const box = {
    x: Math.min(rect.startX, rect.endX),
    y: Math.min(rect.startY, rect.endY),
    width: Math.abs(rect.endX - rect.startX),
    height: Math.abs(rect.endY - rect.startY),
  };
  return pageEntities()
    .filter((e) => e.visible)
    .filter((e) => e.transform.x < box.x + box.width && e.transform.x + e.transform.width > box.x)
    .filter((e) => e.transform.y < box.y + box.height && e.transform.y + e.transform.height > box.y)
    .map((e) => e.id);
}
