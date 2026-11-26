/**
 * @bayan/graphics-engine — IRendererAdapter, Fabric.js v6 adapter, Rough.js style renderer.
 * The ONLY package allowed to import fabric/roughjs (ERR-001).
 */
export type {
  IRendererAdapter,
  RenderDiff,
  RenderOp,
  RenderTarget,
  Disposer,
  RendererAdapterFactory,
  BitmapExportOptions,
  BitmapExportResult,
} from './types';
export { computeRenderDiff, changedFields, deepEqual, needsRebuild, painterOrder } from './render-diff';
export { paintOptions, fabricClassForShape, rectRadius, polygonPoints, textOptions, connectorEndpoints, isDrawableEntity } from './entity-mapping';
export type { PaintedOptions } from './entity-mapping';
export { StyleRenderer, roughOptions, isArchitectClean } from './style-renderer';
export { geometryHash, roughCacheKey, fnv1a } from './geometry-hash';
export {
  dedupePoints,
  polylinePathData,
  smoothPathData,
  jitterPathPoints,
  brushRibbonPathData,
} from './path-geometry';
export type { GeometryPoint } from './path-geometry';
export { createFabricRenderer } from './renderer';
