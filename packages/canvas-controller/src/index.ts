/**
 * @bayan/canvas-controller — tool state machines, hit-testing, snapping, connector routing.
 * Pure functions only (no DOM/React) — project.md §9.6.
 */
export {
  boxOf,
  boxesIntersect,
  bruteForceQuery,
  createIndex,
  randomBoxes,
  RBush,
} from './spatial-index';
export type { Box } from './spatial-index';
