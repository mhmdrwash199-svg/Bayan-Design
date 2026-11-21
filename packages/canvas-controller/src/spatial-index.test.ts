import { describe, expect, it } from 'vitest';
import { boxOf, boxesIntersect, bruteForceQuery, createIndex, randomBoxes } from './spatial-index';

describe('box helpers', () => {
  it('boxesIntersect detects overlap and separation on all axes', () => {
    const a = boxOf(0, 0, 10, 10);
    expect(boxesIntersect(a, boxOf(5, 5, 10, 10))).toBe(true);
    expect(boxesIntersect(a, boxOf(11, 5, 10, 10))).toBe(false);
    expect(boxesIntersect(a, boxOf(5, 11, 10, 10))).toBe(false);
    expect(boxesIntersect(a, boxOf(-5, -5, 2, 2))).toBe(false); // maxX/maxY = -3 < 0
  });

  it('createIndex pre-loads and queries', () => {
    const tree = createIndex([boxOf(0, 0, 1, 1), boxOf(50, 50, 1, 1)]);
    expect(tree.search(boxOf(0, 0, 10, 10)).length).toBe(1);
  });

  it('randomBoxes is deterministic for a fixed seed', () => {
    expect(randomBoxes(10)).toEqual(randomBoxes(10));
    expect(randomBoxes(10, 7)).not.toEqual(randomBoxes(10, 8));
  });
});

/**
 * ADR-012 spike property: index query MUST equal brute-force scan
 * (project.md §11.5 required property test).
 */
describe('rbush spatial index (ADR-012 property: equals brute force)', () => {
  it('query returns exactly the brute-force result on 5,000 boxes', () => {
    const boxes = randomBoxes(5000);
    const tree = createIndex(boxes);

    const areas: ReturnType<typeof boxOf>[] = [
      boxOf(0, 0, 1000, 1000),
      boxOf(2500, 2500, 500, 500),
      boxOf(9000, 9000, 2000, 2000),
      boxOf(-100, -100, 50, 50),
      boxOf(5000, 0, 10, 10000),
    ];

    for (const area of areas) {
      const fromTree = tree.search(area).sort((a, b) => a.minX - b.minX);
      const fromBrute = bruteForceQuery(boxes, area).sort((a, b) => a.minX - b.minX);
      expect(fromTree.length).toBe(fromBrute.length);
      expect(fromTree).toEqual(fromBrute);
    }
  });

  it('handles empty query areas and out-of-bounds boxes', () => {
    const tree = createIndex([boxOf(-50, -50, 10, 10), boxOf(10100, 10100, 5, 5)]);
    expect(tree.search(boxOf(0, 0, 10, 10)).length).toBe(0);
    expect(tree.search(boxOf(-60, -60, 100, 100)).length).toBe(1);
  });

  it('supports remove for entity deletion', () => {
    const tree = createIndex([]);
    const b = boxOf(10, 10, 5, 5);
    tree.insert(b);
    expect(tree.search(boxOf(0, 0, 100, 100)).length).toBe(1);
    tree.remove(b);
    expect(tree.search(boxOf(0, 0, 100, 100)).length).toBe(0);
  });
});
