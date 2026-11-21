import { bench, describe } from 'vitest';
import RBush from 'rbush';
import { boxOf, randomBoxes } from './spatial-index';
import type { Box } from './spatial-index';

/**
 * ADR-012 benchmark: rbush vs brute-force at document scale (project.md §11.4
 * budgets assume O(log N) hit-testing). Measured on the reference machine
 * (recorded in docs/decisions/ADR-012-spatial-index.md).
 */
describe('spatial index throughput', () => {
  const boxes = randomBoxes(100_000);

  bench('rbush load 100k boxes', () => {
    const tree = new RBush<Box>();
    tree.load(boxes);
  });

  bench('rbush insert 100k boxes (one by one)', () => {
    const tree = new RBush<Box>();
    for (const b of boxes) tree.insert(b);
  });

  bench('rbush query 1,000 viewport searches (100k indexed)', () => {
    const tree = new RBush<Box>();
    tree.load(boxes);
    for (let i = 0; i < 1000; i++) {
      tree.search(boxOf(i * 10, i * 7, 800, 600));
    }
  });

  bench('brute-force query 1,000 viewport scans (100k boxes)', () => {
    for (let i = 0; i < 1000; i++) {
      const area = boxOf(i * 10, i * 7, 800, 600);
      boxes.filter((b) => b.minX <= area.maxX && area.minX <= b.maxX && b.minY <= area.maxY && area.minY <= b.maxY);
    }
  });
});
