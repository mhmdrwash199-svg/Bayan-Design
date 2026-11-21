/**
 * Camera property tests (project.md §11.5, ERR-009): screen->world->screen
 * identity across the whole zoom range; zoom-at-cursor keeps anchors fixed.
 */
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  clampZoom,
  fitToRect,
  panByScreen,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from './camera';
import { approxEqual } from '@bayan/shared-types';
import type { ScreenPoint } from '@bayan/shared-types';

const viewport = { width: 1440, height: 900 };

const cameraArb = fc.record({
  x: fc.double({ min: -100_000, max: 100_000, noNaN: true }),
  y: fc.double({ min: -100_000, max: 100_000, noNaN: true }),
  zoom: fc.double({ min: 0.02, max: 64, noNaN: true }),
});

const screenArb = fc
  .record({
    x: fc.double({ min: -5_000, max: 5_000, noNaN: true }),
    y: fc.double({ min: -5_000, max: 5_000, noNaN: true }),
  })
  .map((p) => toScreen(p));

/** Cast plain points to the branded type (test boundary only). */
function toScreen(p: { x: number; y: number }): ScreenPoint {
  return p as ScreenPoint;
}

describe('camera round-trip property (ERR-009)', () => {
  it('world -> screen -> world is the identity', () => {
    fc.assert(
      fc.property(cameraArb, screenArb, (camera, screen) => {
        const world = screenToWorld(screen, camera, viewport);
        const back = worldToScreen(world, camera, viewport);
        expect(approxEqual(back.x, screen.x, 1e-6)).toBe(true);
        expect(approxEqual(back.y, screen.y, 1e-6)).toBe(true);
      }),
      { numRuns: 500 },
    );
  });

  it('screen -> world -> screen is the identity (world-side seeds)', () => {
    fc.assert(
      fc.property(cameraArb, screenArb, (camera, worldSeed) => {
        const world = { x: worldSeed.x, y: worldSeed.y } as unknown as Parameters<typeof worldToScreen>[0];
        const screen = worldToScreen(world, camera, viewport);
        const back = screenToWorld(screen, camera, viewport);
        expect(approxEqual(back.x, world.x, 1e-6)).toBe(true);
        expect(approxEqual(back.y, world.y, 1e-6)).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});

describe('zoomAt (zoom-to-cursor, design.md §12)', () => {
  it('keeps the anchored world point fixed under the cursor', () => {
    fc.assert(
      fc.property(cameraArb, screenArb, fc.double({ min: 0.5, max: 2, noNaN: true }), (camera, anchor, factor) => {
        const worldBefore = screenToWorld(anchor, camera, viewport);
        const zoomed = zoomAt(camera, anchor, factor, viewport);
        const worldAfter = screenToWorld(anchor, zoomed, viewport);
        // compare in world units with epsilon scaled by zoom
        const eps = 1e-6 / zoomed.zoom;
        expect(Math.abs(worldAfter.x - worldBefore.x)).toBeLessThanOrEqual(eps);
        expect(Math.abs(worldAfter.y - worldBefore.y)).toBeLessThanOrEqual(eps);
      }),
      { numRuns: 300 },
    );
  });

  it('clamps zoom into [0.02, 64] and never drifts past the bound', () => {
    const camera = { x: 0, y: 0, zoom: 64 };
    const zoomed = zoomAt(camera, toScreen({ x: 100, y: 100 }), 10, viewport);
    expect(zoomed.zoom).toBe(64);
    const tiny = zoomAt({ x: 0, y: 0, zoom: 0.02 }, toScreen({ x: 100, y: 100 }), 0.01, viewport);
    expect(tiny.zoom).toBe(0.02);
  });

  it('clampZoom rejects NaN to 1 (defensive)', () => {
    expect(clampZoom(Number.NaN)).toBe(1);
  });
});

describe('panByScreen', () => {
  it('moves the world view opposite to the screen drag at 1:zoom ratio', () => {
    const camera = { x: 100, y: 50, zoom: 2 };
    const panned = panByScreen(camera, { x: 100, y: -40 });
    expect(panned.x).toBeCloseTo(100 - 50, 10);
    expect(panned.y).toBeCloseTo(50 + 20, 10);
  });
});

describe('fitToRect (Ctrl+0)', () => {
  it('fits the rect inside the viewport with padding', () => {
    const cam = fitToRect({ x: 0, y: 0, width: 2000, height: 1000 }, viewport, 40);
    expect(cam.zoom).toBeCloseTo(Math.min(1360 / 2000, 820 / 1000), 6);
    expect(cam.x).toBe(1000);
    expect(cam.y).toBe(500);
  });

  it('never exceeds the zoom bounds for degenerate rects', () => {
    const cam = fitToRect({ x: 0, y: 0, width: 0, height: 0 }, viewport, 40);
    expect(cam.zoom).toBeLessThanOrEqual(64);
    expect(cam.zoom).toBeGreaterThanOrEqual(0.02);
  });
});
