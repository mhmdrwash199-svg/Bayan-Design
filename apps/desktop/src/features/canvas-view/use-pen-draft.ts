/**
 * Point-to-point pen (After Effects style): every click drops a vertex, the
 * next segment connects automatically, clicking the first vertex closes the
 * path, and double-click / Enter finishes it. The draft lives outside the
 * document until committed as one PathEntity.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { WorldPoint } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';

export interface PenDraftPreview {
  /** Clicked vertices in world space. */
  points: WorldPoint[];
  /** Cursor position for the rubber-band segment. */
  hover: WorldPoint | null;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function samePoint(a: WorldPoint, b: WorldPoint, epsilon: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= epsilon;
}

/** Enter commits the open path, Escape discards it (typing fields excluded). */
function usePenKeys(active: boolean, finish: (closed: boolean) => void, cancel: () => void): void {
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (isTypingTarget(event.target)) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        finish(false);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, cancel, finish]);
}

/** Switching tools commits a usable open path and drops a stray single click. */
function usePenLeave(
  active: boolean,
  pointsRef: RefObject<WorldPoint[]>,
  finish: (closed: boolean) => void,
  cancel: () => void,
): void {
  useEffect(() => {
    if (active) return;
    if (pointsRef.current.length >= 2) finish(false);
    else if (pointsRef.current.length > 0) cancel();
  }, [active, cancel, finish, pointsRef]);
}

export function usePenDraft(active: boolean) {
  const [preview, setPreview] = useState<PenDraftPreview | null>(null);
  const pointsRef = useRef<WorldPoint[]>([]);

  const clear = useCallback((): void => {
    pointsRef.current = [];
    setPreview(null);
  }, []);

  const finish = useCallback(
    (closed: boolean): void => {
      const points = pointsRef.current;
      if (points.length >= 2) {
        useDocStore.getState().createPath(points.map((p) => ({ x: p.x, y: p.y })), 'pen', closed);
      }
      clear();
    },
    [clear],
  );

  const pointerDown = useCallback((world: WorldPoint): void => {
    const zoom = Math.max(0.05, useDocStore.getState().camera.zoom);
    const points = pointsRef.current;
    const first = points[0];
    if (first && points.length >= 2 && samePoint(world, first, 12 / zoom)) {
      finish(true);
      return;
    }
    const last = points[points.length - 1];
    if (last && samePoint(world, last, 2 / zoom)) return;
    points.push(world);
    setPreview({ points: [...points], hover: null });
  }, [finish]);

  const pointerMove = useCallback((world: WorldPoint): void => {
    if (pointsRef.current.length > 0) setPreview({ points: [...pointsRef.current], hover: world });
  }, []);

  /** Leaving the canvas hides the rubber band but keeps the clicked vertices. */
  const clearHover = useCallback((): void => {
    if (pointsRef.current.length > 0) setPreview({ points: [...pointsRef.current], hover: null });
  }, []);

  usePenKeys(active, finish, clear);
  usePenLeave(active, pointsRef, finish, clear);

  return { preview, pointerDown, pointerMove, finish, cancel: clear, clearHover };
}
