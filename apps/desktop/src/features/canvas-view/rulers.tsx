/**
 * Canvas rulers (design.md §8.2 region 4, Phase 2 MUST): tick strips along the
 * top (x) and inline-start (y) edges derived from the camera. Unit is px
 * (entity.md §3.3 unit options expand in Phase 3).
 */
import { useMemo } from 'react';
import { screenToWorld } from '@bayan/canvas-controller';
import type { Camera } from '@bayan/shared-types';
import type { Viewport } from '@bayan/canvas-controller';

export const RULER_SIZE = 20;

/** Choose a tick step so labels never collide (5/10/25/50/100... px world). */
export function tickStep(zoom: number): number {
  const raw = 80 / zoom;
  const steps = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
  for (const step of steps) {
    if (step >= raw) return step;
  }
  return 10000;
}

interface Tick {
  pos: number;
  label: number;
}

/** Tick positions in screen space for one axis. */
function useTicks(camera: Camera, viewport: Viewport, axis: 'x' | 'y', step: number): Tick[] {
  return useMemo(() => {
    const origin = screenToWorld({ x: 0, y: 0 } as never, camera, viewport);
    const startWorld = axis === 'x' ? origin.x : origin.y;
    const span = (axis === 'x' ? viewport.width : viewport.height) / camera.zoom;
    const first = Math.floor(startWorld / step) * step;
    const list: Tick[] = [];
    for (let value = first; value <= startWorld + span; value += step) {
      const screen = axis === 'x'
        ? (value - camera.x) * camera.zoom + viewport.width / 2
        : (value - camera.y) * camera.zoom + viewport.height / 2;
      list.push({ pos: screen, label: value });
      if (list.length > 200) break; // safety cap for extreme zoom-out
    }
    return list;
  }, [camera, viewport, axis, step]);
}

const X_RULER_CLASS =
  'pointer-events-none absolute inset-x-0 top-0 z-[var(--z-canvas-overlays)] border-b border-[var(--border-default)] bg-[var(--bg-surface)]';
const Y_RULER_CLASS =
  'pointer-events-none absolute inset-y-0 start-0 z-[var(--z-canvas-overlays)] border-e border-[var(--border-default)] bg-[var(--bg-surface)]';

export function Ruler({ camera, viewport, axis }: { camera: Camera; viewport: Viewport; axis: 'x' | 'y' }): React.ReactNode {
  const step = tickStep(camera.zoom);
  const ticks = useTicks(camera, viewport, axis, step);
  if (axis === 'x') {
    return (
      <div aria-hidden className={X_RULER_CLASS} style={{ height: RULER_SIZE }}>
        {ticks.map((t) => (
          <span
            key={t.label}
            className="absolute top-0 border-s border-[var(--border-default)] ps-0.5 font-mono text-[9px] leading-[20px] text-[var(--text-muted)]"
            style={{ left: t.pos }}
          >
            {t.label}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden className={Y_RULER_CLASS} style={{ width: RULER_SIZE }}>
      {ticks.map((t) => (
        <span
          key={t.label}
          className="absolute start-0 border-t border-[var(--border-default)] font-mono text-[9px] text-[var(--text-muted)]"
          style={{ top: t.pos, writingMode: 'vertical-rl' }}
        >
          {t.label}
        </span>
      ))}
    </div>
  );
}
