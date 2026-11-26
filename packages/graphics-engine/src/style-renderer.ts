/**
 * Rough.js Drawing-Style renderer (entity.md §4.3, ERR-002, ERR-015).
 * Generates vector OpSets (pure data) — never rasterizes. Deterministic:
 * same seed + geometry = same output across zoom/pan.
 */
import rough from 'roughjs';
import type { RoughGenerator } from 'roughjs/bin/generator';
import type { Options, Drawable } from 'roughjs/bin/core';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { fnv1a, roughCacheKey } from './geometry-hash';

/** Style params translated from DrawingStyleModel to Rough options. */
export function roughOptions(entity: AnyCanvasEntity): Options {
  const style = entity.drawingStyle;
  return {
    seed: style.seed % 2147483647,
    roughness: style.roughness,
    bowing: style.bowing,
    fillStyle: style.fillStyle === 'solid' ? 'solid' : style.fillStyle,
    fillWeight: style.strokeJitter > 0 ? style.strokeJitter : undefined,
    hachureGap: style.fillStyle === 'hachure' ? Math.max(4, 12 - style.strokeJitter * 4) : undefined,
    stroke: entity.style.stroke?.color,
    strokeWidth: entity.style.stroke?.width,
    fill: entity.style.fill?.kind === 'solid' ? entity.style.fill.color : undefined,
  };
}

/** Shared generator instance (stateless w.r.t. outputs given explicit seeds). */
const generator: RoughGenerator = rough.generator();

const KAPPA = 0.5522847498307936;

/**
 * SVG path for a rounded rectangle. Rough.js' `rectangle()` has square
 * corners, so the sketch style needs an explicit rounded path to honour the
 * inspector's corner radius (bug registry: square corners in Artist mode).
 */
export function roundedRectPath(x: number, y: number, w: number, h: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, Math.min(w, h) / 2));
  if (r === 0) return `M ${x} ${y} h ${w} v ${h} h ${-w} Z`;
  const c = KAPPA * r;
  return [
    `M ${x + r} ${y}`,
    `H ${x + w - r}`,
    `C ${x + w - r + c} ${y} ${x + w} ${y + r - c} ${x + w} ${y + r}`,
    `V ${y + h - r}`,
    `C ${x + w} ${y + h - r + c} ${x + w - r + c} ${y + h} ${x + w - r} ${y + h}`,
    `H ${x + r}`,
    `C ${x + r - c} ${y + h} ${x} ${y + h - r + c} ${x} ${y + h - r}`,
    `V ${y + r}`,
    `C ${x} ${y + r - c} ${x + r - c} ${y} ${x + r} ${y}`,
    'Z',
  ].join(' ');
}

export interface StyledDrawable {
  cacheKey: string;
  drawable: Drawable;
}

/**
 * Generate the Rough drawable for one entity. Results are cached by
 * (id, geometryHash, style) — geometry/style changes invalidate, camera
 * changes do NOT (ERR-015).
 */
export class StyleRenderer {
  private readonly cache = new Map<string, Drawable>();
  private maxEntries = 20_000;

  /** Cached rough drawable for a rect-like entity box. */
  drawableFor(entity: AnyCanvasEntity, shape: 'rectangle' | 'ellipse' | 'line', box: { x: number; y: number; w: number; h: number }): Drawable {
    const key = `${roughCacheKey(entity)}:${shape}:${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.w)},${Math.round(box.h)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const options = roughOptions(entity);
    let drawable: Drawable;
    switch (shape) {
      case 'rectangle':
        drawable = generator.rectangle(box.x, box.y, box.w, box.h, options);
        break;
      case 'ellipse':
        drawable = generator.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w, box.h, options);
        break;
      case 'line':
        drawable = generator.line(box.x, box.y, box.x + box.w, box.y + box.h, options);
        break;
    }
    this.remember(key, drawable);
    return drawable;
  }

  /** Cached rough drawable for a rounded rectangle (radius-aware rectangle). */
  drawableForRoundedRect(
    entity: AnyCanvasEntity,
    box: { x: number; y: number; w: number; h: number },
    radius: number,
  ): Drawable {
    const r = Math.max(0, Math.min(radius, Math.min(box.w, box.h) / 2));
    const key = `${roughCacheKey(entity)}:rounded-rect:${Math.round(box.x)},${Math.round(box.y)},${Math.round(box.w)},${Math.round(box.h)}:r${Math.round(r)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const drawable = generator.path(roundedRectPath(box.x, box.y, box.w, box.h, r), roughOptions(entity));
    this.remember(key, drawable);
    return drawable;
  }

  /** Rough drawable for a polyline/path (freehand, pen, connectors). */
  drawableForPath(entity: AnyCanvasEntity, points: Array<{ x: number; y: number }>, closed = false): Drawable {
    const key = `${roughCacheKey(entity)}:path:${points.length}:${closed}:${points
      .slice(0, 4)
      .map((p) => `${Math.round(p.x)},${Math.round(p.y)}`)
      .join(';')}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const pts = points.map((p) => [p.x, p.y] as [number, number]);
    const options = roughOptions(entity);
    const drawable = closed ? generator.polygon(pts, options) : generator.linearPath(pts, options);
    this.remember(key, drawable);
    return drawable;
  }

  /** Rough drawable for an already-built SVG path (smoothed freehand/ink). */
  drawableForSvgPath(entity: AnyCanvasEntity, d: string): Drawable {
    const key = `${roughCacheKey(entity)}:svg:${fnv1a(d)}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const drawable = generator.path(d, roughOptions(entity));
    this.remember(key, drawable);
    return drawable;
  }

  /** Architect preset uses roughness 0 — output must equal clean geometry. */
  clearCache(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  setMaxEntries(max: number): void {
    this.maxEntries = max;
    this.evict();
  }

  private remember(key: string, drawable: Drawable): void {
    this.cache.set(key, drawable);
    this.evict();
  }

  private evict(): void {
    while (this.cache.size > this.maxEntries) {
      const oldest = this.cache.keys().next();
      if (oldest.done) break;
      this.cache.delete(oldest.value);
    }
  }
}

/** Architect = roughness 0; verify option mapping (entity.md §4.3). */
export function isArchitectClean(entity: AnyCanvasEntity): boolean {
  return entity.drawingStyle.roughness === 0 && entity.drawingStyle.bowing === 0;
}
