import { describe, expect, it } from 'vitest';
import { StyleRenderer, roughOptions, isArchitectClean } from './style-renderer';
import { geometryHash, roughCacheKey } from './geometry-hash';
import { newEntityBase, createLayer } from '@bayan/document-model';
import { ShapeEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01GFX${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function shape(preset: 'architect' | 'artist' | 'cartoonist', overrides: Record<string, unknown> = {}) {
  const layer = createLayer(deps);
  return ShapeEntitySchema.parse({
    ...newEntityBase(layer.id, preset, 42, deps),
    type: 'shape',
    shapeKind: 'rect',
    ...overrides,
  });
}

describe('geometry hash (ERR-015 cache key)', () => {
  it('same geometry = same hash regardless of style', () => {
    const architect = shape('architect');
    const artist = { ...shape('artist'), id: architect.id };
    expect(geometryHash(architect)).toBe(geometryHash(artist));
  });

  it('geometry changes change the hash; style changes do not', () => {
    const a = shape('architect');
    const moved = { ...a, transform: { ...a.transform, x: a.transform.x + 10 } };
    expect(geometryHash(moved)).not.toBe(geometryHash(a));
    const styled = { ...a, drawingStyle: { ...a.drawingStyle, preset: 'artist' as const, roughness: 1.2 } };
    expect(geometryHash(styled)).toBe(geometryHash(a));
  });

  it('roughCacheKey includes style so style changes invalidate (ERR-015 rule)', () => {
    const a = shape('architect');
    const styled = { ...a, drawingStyle: { ...a.drawingStyle, preset: 'artist' as const } };
    expect(roughCacheKey(styled)).not.toBe(roughCacheKey(a));
  });
});

describe('StyleRenderer determinism (ERR-002, ERR-015)', () => {
  it('same entity + box produces identical drawable ops across calls', () => {
    const renderer = new StyleRenderer();
    const entity = shape('artist');
    const box = { x: 0, y: 0, w: 100, h: 50 };
    const d1 = renderer.drawableFor(entity, 'rectangle', box);
    const d2 = renderer.drawableFor(entity, 'rectangle', box);
    expect(d1).toBe(d2); // cached: identical object
    expect(d1.sets.length).toBeGreaterThan(0);
  });

  it('same seed across renderer instances yields identical stroke sets (zoom stability)', () => {
    const r1 = new StyleRenderer();
    const r2 = new StyleRenderer();
    const entity = shape('artist');
    const box = { x: 10, y: 10, w: 200, h: 80 };
    const d1 = r1.drawableFor(entity, 'rectangle', box);
    const d2 = r2.drawableFor(entity, 'rectangle', box);
    expect(JSON.stringify(d1.sets)).toBe(JSON.stringify(d2.sets));
  });

  it('different seeds yield different wobble (styles are visible)', () => {
    const renderer = new StyleRenderer();
    const a = shape('artist');
    const b = { ...shape('artist'), drawingStyle: { ...a.drawingStyle, seed: 987 } };
    const box = { x: 0, y: 0, w: 100, h: 100 };
    const d1 = renderer.drawableFor(a, 'rectangle', box);
    const d2 = renderer.drawableFor(b, 'rectangle', box);
    expect(JSON.stringify(d1.sets)).not.toBe(JSON.stringify(d2.sets));
  });

  it('rough rounded rectangles follow the radius and cache per radius', () => {
    const renderer = new StyleRenderer();
    const entity = shape('artist', { shapeKind: 'rounded-rect', cornerRadius: 32 });
    const box = { x: 0, y: 0, w: 200, h: 100 };
    const d1 = renderer.drawableForRoundedRect(entity, box, 32);
    const d2 = renderer.drawableForRoundedRect(entity, box, 32);
    expect(d1).toBe(d2);
    expect(d1.sets.length).toBeGreaterThan(0);
    const sharp = renderer.drawableFor(entity, 'rectangle', box);
    const d8 = renderer.drawableForRoundedRect(entity, box, 8);
    expect(JSON.stringify(d1.sets)).not.toBe(JSON.stringify(sharp.sets));
    expect(JSON.stringify(d1.sets)).not.toBe(JSON.stringify(d8.sets));
  });

  it('roughOptions maps DrawingStyleModel to Rough options (entity.md §4.3)', () => {
    const artist = shape('artist');
    const options = roughOptions(artist);
    expect(options.roughness).toBeCloseTo(1.2);
    expect(options.fillStyle).toBe('hachure');
    expect(options.seed).toBe(artist.drawingStyle.seed % 2147483647);
  });

  it('architect preset is clean geometry (roughness 0)', () => {
    const architect = shape('architect');
    expect(isArchitectClean(architect)).toBe(true);
    expect(roughOptions(architect).roughness).toBe(0);
  });
});

describe('StyleRenderer cache bounds (ERR-016 memory contract)', () => {
  it('evicts beyond maxEntries', () => {
    const renderer = new StyleRenderer();
    renderer.setMaxEntries(5);
    const entity = shape('artist');
    for (let i = 0; i < 20; i++) {
      renderer.drawableFor(entity, 'rectangle', { x: i * 1000, y: 0, w: 10, h: 10 });
    }
    expect(renderer.size).toBeLessThanOrEqual(5);
  });
});
