/**
 * Shape/connector/text/frame/table + extended style actions (project.md §9.4).
 */
import type { EntityId } from '@bayan/shared-types';
import { addEntitiesCommand, updateStyleCommand, updateDrawingStyleCommand } from '@bayan/history-engine';
import type { HistoryEngine } from '@bayan/history-engine';
import {
  branchAltEnd,
  newEntityBase,
  defaultTransform,
  ShapeEntitySchema,
  ConnectorEntitySchema,
} from '@bayan/document-model';
import type { AnyCanvasEntity, ConnectorEntity, DrawingStylePreset, ShapeEntity } from '@bayan/document-model';
import type { ActiveDrawDefaults, ToolDragGeometry } from './doc-draw-defaults';
import type { StoreApi } from './doc-store-actions';
import { commitTransition, idDeps } from './doc-store-actions';
import { buildTextOrFrame } from './doc-store-text-build';
import { applyEdgePatch } from './doc-store-edges';
import { bindToEdge } from './doc-store-connector';
import { buildBaseStyle, buildDrawingStyle, dashArrayFor } from './doc-store-style-build';

export type { ActiveDrawDefaults, ToolDragGeometry } from './doc-draw-defaults';

const SHAPE_TOOL_MAP: Record<string, ShapeEntity['shapeKind']> = {
  rect: 'rect', roundedRect: 'rounded-rect', square: 'square', circle: 'circle',
  ellipse: 'ellipse', triangle: 'triangle', polygon: 'polygon', pentagon: 'polygon',
  hexagon: 'polygon', octagon: 'polygon', star: 'star', diamond: 'diamond', line: 'line',
  parallelogram: 'parallelogram', cross: 'cross', chevron: 'chevron',
  blockArrow: 'block-arrow', speechBubble: 'speech-bubble',
  trapezoid: 'trapezoid', document: 'document', database: 'database', cloud: 'cloud',
};

/** Read-only tool -> shape kind lookup for the contextual properties card. */
export function shapeKindForTool(tool: string): ShapeEntity['shapeKind'] | undefined {
  return SHAPE_TOOL_MAP[tool];
}

/** Side counts for the fixed-side polygon tools (UI id -> ShapeEntity.sides). */
const TOOL_SIDES: Record<string, number> = { pentagon: 5, hexagon: 6, octagon: 8 };

const CONNECTOR_TOOL_MAP: Record<
  string,
  { kind: ConnectorEntity['connectorKind']; start: ConnectorEntity['startArrow']['kind']; end: ConnectorEntity['endArrow']['kind'] }
> = {
  arrowPlain: { kind: 'straight', start: 'none', end: 'none' },
  arrowStraight: { kind: 'straight', start: 'none', end: 'arrow' },
  arrowBranch: { kind: 'branch', start: 'none', end: 'arrow' },
  arrowCurved: { kind: 'curved', start: 'none', end: 'arrow' },
  arrowDouble: { kind: 'double-arrow', start: 'arrow', end: 'arrow' },
  connectorElbow: { kind: 'elbow', start: 'none', end: 'arrow' },
  connectorOrthogonal: { kind: 'orthogonal', start: 'none', end: 'arrow' },
  connectorFlowchart: { kind: 'flowchart', start: 'dot', end: 'triangle' },
  connectorRelationship: { kind: 'relationship', start: 'bar', end: 'arrow' },
};

const ROUNDABLE_KINDS = new Set<ShapeEntity['shapeKind']>(['rect', 'rounded-rect', 'square']);

interface ShapeGeometry {
  shapeKind: ShapeEntity['shapeKind'];
  cornerRadius?: number;
  sides?: number;
  innerRadiusRatio?: number;
  squareSize?: number;
}

function roundableRadius(shapeKind: ShapeEntity['shapeKind'], defaults: ActiveDrawDefaults): number | undefined {
  if (!ROUNDABLE_KINDS.has(shapeKind)) return undefined;
  return Math.max(0, defaults.cornerRadius);
}

/** A plain rectangle with a live radius becomes the rounded-rect kind. */
function resolvedKindFor(shapeKind: ShapeEntity['shapeKind'], cornerRadius: number | undefined): ShapeEntity['shapeKind'] {
  if (shapeKind !== 'rect') return shapeKind;
  return (cornerRadius ?? 0) > 0 ? 'rounded-rect' : shapeKind;
}

/** Fixed-side tools keep their identity; polygon/star honor the live count. */
function sidesFor(tool: string, shapeKind: ShapeEntity['shapeKind'], defaults: ActiveDrawDefaults): number | undefined {
  const fixed = TOOL_SIDES[tool];
  if (fixed !== undefined) return fixed;
  return shapeKind === 'polygon' || shapeKind === 'star' ? defaults.shapeSides : undefined;
}

function squareSizeFor(shapeKind: ShapeEntity['shapeKind'], rect: ToolDragGeometry): number | undefined {
  if (shapeKind !== 'square' && shapeKind !== 'circle') return undefined;
  return Math.max(rect.width, rect.height);
}

/** Resolve live draw defaults (radius, sides, star depth, sizing) for one shape. */
function resolveShapeGeometry(
  tool: string,
  shapeKind: ShapeEntity['shapeKind'],
  rect: ToolDragGeometry,
  defaults: ActiveDrawDefaults,
): ShapeGeometry {
  const cornerRadius = roundableRadius(shapeKind, defaults);
  const resolvedKind = resolvedKindFor(shapeKind, cornerRadius);
  return {
    shapeKind: resolvedKind,
    cornerRadius,
    sides: sidesFor(tool, resolvedKind, defaults),
    innerRadiusRatio: resolvedKind === 'star' ? defaults.starInnerRadius : undefined,
    squareSize: squareSizeFor(shapeKind, rect),
  };
}

function buildShapeEntity(
  tool: string,
  shapeKind: ShapeEntity['shapeKind'],
  rect: ToolDragGeometry,
  base: ReturnType<typeof newEntityBase>,
  defaults: ActiveDrawDefaults,
): AnyCanvasEntity {
  const geometry = resolveShapeGeometry(tool, shapeKind, rect, defaults);
  return ShapeEntitySchema.parse({
    ...base,
    name: tool,
    type: 'shape',
    shapeKind: geometry.shapeKind,
    cornerRadius: geometry.cornerRadius,
    sides: geometry.sides,
    innerRadiusRatio: geometry.innerRadiusRatio,
    style: buildBaseStyle(defaults),
    drawingStyle: buildDrawingStyle(defaults.drawingPreset, defaults.fillStyle, base.drawingStyle.seed),
    transform: {
      ...defaultTransform(),
      x: rect.x,
      y: rect.y,
      width: geometry.squareSize ?? rect.width,
      height: geometry.squareSize ?? rect.height,
    },
  });
}

function buildConnectorEntity(
  tool: string,
  rect: ToolDragGeometry,
  base: ReturnType<typeof newEntityBase>,
  defaults: ActiveDrawDefaults,
  entities: Record<string, AnyCanvasEntity>,
): AnyCanvasEntity {
  const spec = CONNECTOR_TOOL_MAP[tool] ?? { kind: 'straight', start: 'none', end: 'arrow' };
  // Both ends attach when released on/near a connection point, so arrows stay
  // glued to shapes as they move. A release far from any shape stays free.
  const start = bindToEdge({ x: rect.startX ?? rect.x, y: rect.startY ?? rect.y }, entities);
  const end = bindToEdge({ x: rect.endX ?? rect.x + rect.width, y: rect.endY ?? rect.y + rect.height }, entities);
  const startPoint = start.point;
  const endPoint = end.point;
  const waypoints = spec.kind === 'branch' ? [branchAltEnd(startPoint, endPoint)] : [];
  return ConnectorEntitySchema.parse({
    ...base,
    name: tool,
    type: 'connector',
    connectorKind: spec.kind,
    startPoint,
    endPoint,
    startBinding: start.binding,
    endBinding: end.binding,
    waypoints,
    startArrow: { kind: spec.start },
    endArrow: { kind: spec.end },
    style: buildBaseStyle(defaults),
    drawingStyle: buildDrawingStyle(defaults.drawingPreset, defaults.fillStyle, base.drawingStyle.seed),
    transform: {
      ...defaultTransform(),
      x: Math.min(startPoint.x, endPoint.x),
      y: Math.min(startPoint.y, endPoint.y),
      width: Math.max(1, Math.abs(endPoint.x - startPoint.x)),
      height: Math.max(1, Math.abs(endPoint.y - startPoint.y)),
    },
  });
}

/** Create the true canonical entity for any shape/connector/text/frame/table drag. */
export function actionCreateToolEntity(
  api: StoreApi,
  engine: HistoryEngine,
  tool: string,
  rect: ToolDragGeometry,
  defaults: ActiveDrawDefaults,
): EntityId | null {
  const { bundle, activePageId } = api.get();
  const page = bundle.pages[activePageId];
  const layerId = page?.layerOrder[0];
  if (!page || !layerId) return null;
  const base = newEntityBase(layerId, defaults.drawingPreset, Date.now() % 2147483647, idDeps);
  const shapeKind = SHAPE_TOOL_MAP[tool];
  let entity: AnyCanvasEntity | null = null;
  if (shapeKind) entity = buildShapeEntity(tool, shapeKind, rect, base, defaults);
  else if (tool in CONNECTOR_TOOL_MAP) entity = buildConnectorEntity(tool, rect, base, defaults, page.entities);
  else entity = buildTextOrFrame(tool, rect, base, defaults);
  if (!entity) return null;
  const prev = engine.document;
  engine.execute(addEntitiesCommand([entity], activePageId, { now: () => Date.now() }));
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: [entity.id] });
  return entity.id;
}

/** Add a batch of entities (SVG import / Excel table) in one undoable command. */
export function actionAddBatchEntities(api: StoreApi, engine: HistoryEngine, entities: AnyCanvasEntity[]): void {
  if (entities.length === 0) return;
  const { activePageId } = api.get();
  const prev = engine.document;
  engine.execute(addEntitiesCommand(entities, activePageId, { now: () => Date.now() }));
  commitTransition(api, engine, prev, activePageId);
  api.set({ selectedIds: entities.map((e) => e.id) });
}

interface ExtendedStylePatch {
  strokeStyle?: 'solid' | 'dashed' | 'dotted';
  fillStyle?: 'solid' | 'hachure' | 'cross-hatch';
  edges?: 'sharp' | 'rounded';
  drawingPreset?: DrawingStylePreset;
}

function normalizeFillStyle(fs: string): ActiveDrawDefaults['fillStyle'] {
  return fs === 'solid' || fs === 'hachure' || fs === 'cross-hatch' ? fs : 'hachure';
}

function applyExtendedToOne(engine: HistoryEngine, pageId: EntityId, id: EntityId, entity: AnyCanvasEntity, patch: ExtendedStylePatch): void {
  let next: AnyCanvasEntity = entity;
  if (patch.strokeStyle !== undefined && next.style.stroke) {
    next = { ...next, style: { ...next.style, stroke: { ...next.style.stroke, dashArray: dashArrayFor(patch.strokeStyle) } } };
    engine.execute(updateStyleCommand(pageId, id, entity, next, `dash:${id}`, { now: () => Date.now() }));
  }
  if (patch.fillStyle !== undefined || patch.drawingPreset !== undefined) {
    const preset = patch.drawingPreset ?? next.drawingStyle.preset;
    const fillStyle = patch.fillStyle ?? normalizeFillStyle(next.drawingStyle.fillStyle);
    const after = { ...next, drawingStyle: buildDrawingStyle(preset, fillStyle, next.drawingStyle.seed) };
    engine.execute(updateDrawingStyleCommand(pageId, id, next, after, { now: () => Date.now() }));
    next = after;
  }
  if (patch.edges !== undefined) applyEdgePatch(engine, pageId, id, next, patch.edges);
}

/** Extended Excalidraw-style inspector patch (strokeDash, fillStyle, edges, drawingPreset). */
export function actionUpdateExtendedStyle(api: StoreApi, engine: HistoryEngine, patch: ExtendedStylePatch): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page || selectedIds.length === 0) return;
  const prev = engine.document;
  for (const id of selectedIds) {
    const entity = page.entities[id];
    if (entity) applyExtendedToOne(engine, activePageId, id, entity, patch);
  }
  commitTransition(api, engine, prev, activePageId);
}
