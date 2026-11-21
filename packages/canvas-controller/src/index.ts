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
export {
  worldToScreen,
  screenToWorld,
  clampZoom,
  zoomAt,
  panByScreen,
  fitToRect,
  centerOnRect,
  worldCenter,
} from './camera';
export type { Viewport } from './camera';
export { DEFAULT_VIEWPORT } from './camera';
export {
  SNAP_THRESHOLD_PX,
  ANGLE_SNAP_DEGREES,
  snapToGrid,
  snapToObject,
  snapPoint,
  snapAngle,
  snapThresholdWorld,
  withinSnapDelta,
  rectSnapGuides,
} from './snapping';
export type { SnapGuide, SnapResult } from './snapping';
export { entityBounds, hitTest, unionBounds } from './hit-test';
export type { WorldBox } from './hit-test';
export {
  connectorBounds,
  anchorPoint,
  nearestAnchor,
  resolveEndpoints,
  routePoints,
  elbowPoints,
  orthogonalPoints,
  rerouteBoundConnectors,
} from './connector-router';
export type { AnchorName, BindingEndpoints } from './connector-router';
