/**
 * Multi-shape, connector, text, frame, Z-order, and extended Excalidraw-style
 * actions (split from doc-store-actions.ts for file-size compliance, project.md §9.4).
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import { addEntitiesCommand, updateStyleCommand, updateDrawingStyleCommand } from '@bayan/history-engine';
import type { HistoryEngine } from '@bayan/history-engine';
import {
  newEntityBase,
  defaultTransform,
  updateEntity,
  ShapeEntitySchema,
  ConnectorEntitySchema,
  TextEntitySchema,
  FrameEntitySchema,
} from '@bayan/document-model';
import type { AnyCanvasEntity, DrawingStylePreset, ShapeEntity } from '@bayan/document-model';
import type { StoreApi } from './doc-store-actions';
import { commitTransition, idDeps } from './doc-store-actions';

export interface ActiveDrawDefaults {
  strokeColor: string;
  fillColor: string | null;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  fillStyle: 'solid' | 'hachure' | 'cross-hatch';
  edges: 'sharp' | 'rounded';
  opacity: number;
  drawingPreset: DrawingStylePreset;
}

export interface ToolDragGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
}

export function dashArrayFor(style: 'solid' | 'dashed' | 'dotted'): number[] | undefined {
  if (style === 'dashed') return [10, 6];
  if (style === 'dotted') return [2, 6];
  return undefined;
}

const SHAPE_TOOL_MAP: Record<string, ShapeEntity['shapeKind']> = {
  rect: 'rect',
  roundedRect: 'rounded-rect',
  square: 'square',
  circle: 'circle',
  ellipse: 'ellipse',
  triangle: 'triangle',
  polygon: 'polygon',
  star: 'star',
  diamond: 'diamond',
  line: 'line',
};

function resolvedStrokeColor(strokeColor: string): string {
  if (strokeColor) return strokeColor;
  if (typeof document !== 'undefined') {
    const val = getComputedStyle(document.documentElement).getPropertyValue('--swatch-stroke-1').trim();
    if (val) return val;
  }
  return 'currentColor';
}

function buildBaseStyle(defaults: ActiveDrawDefaults) {
  return {
    fill: defaults.fillColor ? { kind: 'solid' as const, color: defaults.fillColor } : null,
    stroke: {
      color: resolvedStrokeColor(defaults.strokeColor),
      width: defaults.strokeWidth,
      dashArray: dashArrayFor(defaults.strokeStyle),
      lineCap: 'round' as const,
      lineJoin: 'round' as const,
    },
    opacity: defaults.opacity,
  };
}

function buildDrawingStyle(preset: DrawingStylePreset, fillStyle: ActiveDrawDefaults['fillStyle'], seed: number) {
  const roughness = preset === 'architect' ? 0 : preset === 'artist' ? 1.2 : 2.4;
  return {
    preset,
    seed,
    roughness,
    bowing: preset === 'architect' ? 0 : 1,
    fillStyle,
    strokeJitter: preset === 'architect' ? 0 : preset === 'artist' ? 0.5 : 1,
  };
}

function buildShapeEntity(
  tool: string,
  shapeKind: ShapeEntity['shapeKind'],
  rect: ToolDragGeometry,
  base: ReturnType<typeof newEntityBase>,
  defaults: ActiveDrawDefaults,
): AnyCanvasEntity {
  const resolvedKind = shapeKind === 'rect' && defaults.edges === 'rounded' ? 'rounded-rect' : shapeKind;
  const squareSize = shapeKind === 'square' || shapeKind === 'circle' ? Math.max(rect.width, rect.height) : undefined;
  return ShapeEntitySchema.parse({
    ...base,
    name: tool,
    type: 'shape',
    shapeKind: resolvedKind,
    cornerRadius: resolvedKind === 'rounded-rect' ? 14 : undefined,
    style: buildBaseStyle(defaults),
    drawingStyle: buildDrawingStyle(defaults.drawingPreset, defaults.fillStyle, base.drawingStyle.seed),
    transform: { ...defaultTransform(), x: rect.x, y: rect.y, width: squareSize ?? rect.width, height: squareSize ?? rect.height },
  });
}

function buildConnectorEntity(
  tool: string,
  rect: ToolDragGeometry,
  base: ReturnType<typeof newEntityBase>,
  defaults: ActiveDrawDefaults,
): AnyCanvasEntity {
  const kind = tool === 'arrowCurved' ? 'curved' : tool === 'connectorElbow' ? 'elbow' : 'straight';
  return ConnectorEntitySchema.parse({
    ...base,
    name: tool,
    type: 'connector',
    connectorKind: kind,
    startPoint: { x: rect.startX ?? rect.x, y: rect.startY ?? rect.y },
    endPoint: { x: rect.endX ?? rect.x + rect.width, y: rect.endY ?? rect.y + rect.height },
    startArrow: { kind: tool === 'arrowDouble' ? 'arrow' : 'none' },
    endArrow: { kind: 'arrow' },
    style: buildBaseStyle(defaults),
    drawingStyle: buildDrawingStyle(defaults.drawingPreset, defaults.fillStyle, base.drawingStyle.seed),
    transform: { ...defaultTransform(), x: rect.x, y: rect.y, width: Math.max(1, rect.width), height: Math.max(1, rect.height) },
  });
}

function buildShapeOrConnector(
  tool: string,
  rect: ToolDragGeometry,
  base: ReturnType<typeof newEntityBase>,
  defaults: ActiveDrawDefaults,
): AnyCanvasEntity | null {
  const shapeKind = SHAPE_TOOL_MAP[tool];
  if (shapeKind) return buildShapeEntity(tool, shapeKind, rect, base, defaults);
  if (tool.startsWith('arrow') || tool.startsWith('connector')) return buildConnectorEntity(tool, rect, base, defaults);
  return null;
}

function buildTextOrFrame(
  tool: string,
  rect: ToolDragGeometry,
  base: ReturnType<typeof newEntityBase>,
  defaults: ActiveDrawDefaults,
): AnyCanvasEntity | null {
  const style = buildBaseStyle(defaults);
  const drawingStyle = buildDrawingStyle(defaults.drawingPreset, defaults.fillStyle, base.drawingStyle.seed);
  const textVariants: Record<string, 'text' | 'sticky-note' | 'callout' | 'label'> = {
    text: 'text',
    stickyNote: 'sticky-note',
    callout: 'callout',
    label: 'label',
  };
  const variant = textVariants[tool];
  if (variant) {
    return TextEntitySchema.parse({
      ...base,
      name: variant === 'sticky-note' ? 'Sticky Note' : 'Text',
      type: 'text',
      variant,
      content: variant === 'sticky-note' ? 'Note' : 'Text',
      fontFamily: 'Inter, sans-serif',
      fontSize: 20,
      fontWeight: 400,
      lineHeight: 1.4,
      textAlign: 'start',
      direction: 'auto',
      style: { ...style, fill: { kind: 'solid', color: resolvedStrokeColor(defaults.strokeColor) } },
      drawingStyle,
      transform: { ...defaultTransform(), x: rect.x, y: rect.y, width: Math.max(140, rect.width), height: Math.max(40, rect.height) },
    });
  }
  if (tool === 'frame') {
    return FrameEntitySchema.parse({
      ...base,
      name: 'Frame',
      type: 'frame',
      title: 'Frame',
      clipContent: false,
      style,
      drawingStyle,
      transform: { ...defaultTransform(), x: rect.x, y: rect.y, width: Math.max(160, rect.width), height: Math.max(120, rect.height) },
    });
  }
  return null;
}

/** Create the true canonical entity for any shape/connector/text/frame drag. */
export function actionCreateToolEntity(
  api: StoreApi,
  engine: HistoryEngine,
  tool: string,
  rect: ToolDragGeometry,
  defaults: ActiveDrawDefaults,
): EntityId | null {
  const { bundle, activePageId } = api.get();
  const layerId = bundle.pages[activePageId]?.layerOrder[0];
  if (!layerId) return null;
  const base = newEntityBase(layerId, defaults.drawingPreset, Date.now() % 2147483647, idDeps);
  const entity = buildShapeOrConnector(tool, rect, base, defaults) ?? buildTextOrFrame(tool, rect, base, defaults);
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

function applyEdgePatch(
  engine: HistoryEngine,
  pageId: EntityId,
  id: EntityId,
  entity: AnyCanvasEntity,
  edges: 'sharp' | 'rounded',
): void {
  if (entity.type !== 'shape' || (entity.shapeKind !== 'rect' && entity.shapeKind !== 'rounded-rect')) return;
  const shapeKind = edges === 'rounded' ? 'rounded-rect' : 'rect';
  const cornerRadius = edges === 'rounded' ? 14 : undefined;
  engine.execute({
    id: `cmd-edge-${createId()}` as EntityId,
    label: 'Toggle edges',
    timestamp: Date.now(),
    apply: (doc) => updateEntity(doc, pageId, id, { shapeKind, cornerRadius }),
    revert: (doc) => updateEntity(doc, pageId, id, { shapeKind: entity.shapeKind, cornerRadius: entity.cornerRadius }),
  });
}

function applyExtendedToOne(
  engine: HistoryEngine,
  pageId: EntityId,
  id: EntityId,
  entity: AnyCanvasEntity,
  patch: ExtendedStylePatch,
): void {
  let next: AnyCanvasEntity = entity;
  if (patch.strokeStyle !== undefined && next.style.stroke) {
    const style = { ...next.style, stroke: { ...next.style.stroke, dashArray: dashArrayFor(patch.strokeStyle) } };
    next = { ...next, style };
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
