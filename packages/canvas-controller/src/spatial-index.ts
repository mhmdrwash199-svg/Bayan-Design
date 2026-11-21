import RBush from 'rbush';

/**
 * ADR-012 spatial index: `rbush` (MIT) chosen for hit-testing and viewport
 * culling (spike: ~19x faster than brute force at 100k boxes; property-tested
 * equality with brute force in spatial-index.test.ts).
 */

export interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function boxOf(x: number, y: number, w: number, h: number): Box {
  return { minX: x, minY: y, maxX: x + w, maxY: y + h };
}

export function boxesIntersect(a: Box, b: Box): boolean {
  return a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY;
}

export function bruteForceQuery(boxes: Box[], area: Box): Box[] {
  return boxes.filter((b) => boxesIntersect(b, area));
}

const EXTENT = 10_000;

/** Deterministic pseudo-random generator (no Math.random in tests — entity.md determinism rule). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomBoxes(count: number, seed = 42): Box[] {
  const rand = mulberry32(seed);
  return Array.from({ length: count }, () => {
    const x = rand() * EXTENT;
    const y = rand() * EXTENT;
    return boxOf(x, y, rand() * 100 + 1, rand() * 100 + 1);
  });
}

/** Create an rbush pre-loaded with boxes (bulk load is ~2x faster than inserts). */
export function createIndex(boxes: Box[]): RBush<Box> {
  const tree = new RBush<Box>();
  tree.load(boxes);
  return tree;
}

export { RBush };
