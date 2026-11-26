/**
 * Classroom laser pointer: a purely visual trail that never touches the
 * document. Pressing draws, moving extends, releasing fades the trail out.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { WorldPoint } from '@bayan/shared-types';

export interface LaserDraft {
  points: WorldPoint[];
  /** True from release until the trail is removed (CSS fade). */
  fading: boolean;
}

/** Trail fade duration; the overlay animates opacity over the same span. */
export const LASER_FADE_MS = 620;
/** Keep the trail cheap on very long presentations. */
const MAX_POINTS = 600;
const MIN_STEP = 1.5;

/** Unmount cleanup plus reset whenever another tool becomes active. */
function useLaserLifecycle(active: boolean, reset: () => void): void {
  useEffect(() => reset, [reset]);
  useEffect(() => {
    if (!active) reset();
  }, [active, reset]);
}

export function useLaserDraft(active: boolean) {
  const [draft, setDraft] = useState<LaserDraft | null>(null);
  const pointsRef = useRef<WorldPoint[] | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = useCallback((): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clear = useCallback((): void => {
    pointsRef.current = null;
    clearTimer();
    setDraft(null);
  }, [clearTimer]);

  useLaserLifecycle(active, clear);

  const begin = useCallback(
    (world: WorldPoint): boolean => {
      if (!active) return false;
      clearTimer();
      pointsRef.current = [world];
      setDraft({ points: [world], fading: false });
      return true;
    },
    [active, clearTimer],
  );

  const update = useCallback((world: WorldPoint): boolean => {
    const points = pointsRef.current;
    if (!points) return false;
    const last = points[points.length - 1];
    if (last && Math.hypot(world.x - last.x, world.y - last.y) < MIN_STEP) return true;
    points.push(world);
    if (points.length > MAX_POINTS) points.shift();
    setDraft({ points: [...points], fading: false });
    return true;
  }, []);

  /** Release: keep the trail visible while it fades, then remove it. */
  const end = useCallback((): boolean => {
    if (!pointsRef.current) return false;
    pointsRef.current = null;
    clearTimer();
    setDraft((current) => (current ? { ...current, fading: true } : null));
    timerRef.current = window.setTimeout(() => setDraft(null), LASER_FADE_MS);
    return true;
  }, [clearTimer]);

  return { draft, begin, update, end, clear };
}
