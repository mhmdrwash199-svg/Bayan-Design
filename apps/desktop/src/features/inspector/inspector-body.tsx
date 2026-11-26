/**
 * Excalidraw-style Floating Properties Card body. Renders only the controls
 * that actually affect the current selection: typography for text, arrows for
 * connectors, fill/edges for shapes, and colors/opacity for everything.
 */
import type { AnyCanvasEntity, ShapeEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { TOOL_DEFINITIONS } from '../toolbar/tool-definitions';
import type { ActiveDrawDefaults } from '../../stores/doc-store-shapes';
import { dashToStrokeStyle } from './inspector-style-controls';
import { TextInspectorPanel, TextDefaultsPanel } from './inspector-text-controls';
import { ConnectorInspectorPanel } from './inspector-connector-controls';
import { ShapeInspectorPanel } from './inspector-shape-controls';
import { MediaInspectorPanel } from './inspector-media-controls';
import type { InspectorValues } from './inspector-shape-controls';

/** Entities whose look is fixed by their source (image/PDF/table/frame/group). */
const MEDIA_TYPES = new Set(['image', 'pdf-page', 'spreadsheet', 'table', 'frame', 'group']);

const DRAWING_TOOL_IDS = new Set(TOOL_DEFINITIONS.filter((tool) => tool.group === 'drawing').map((tool) => tool.id));
const TEXT_TOOL_IDS = new Set(TOOL_DEFINITIONS.filter((tool) => tool.group === 'text').map((tool) => tool.id));

function isConnectorTool(tool: string): boolean {
  return tool.startsWith('arrow') || tool.startsWith('connector');
}

function edgesFor(entity: AnyCanvasEntity): 'sharp' | 'rounded' {
  if (entity.type !== 'shape') return 'sharp';
  if (entity.shapeKind === 'rounded-rect') return 'rounded';
  return (entity.cornerRadius ?? 0) > 0 ? 'rounded' : 'sharp';
}

function defaultsValues(defaults: ActiveDrawDefaults): InspectorValues {
  return {
    stroke: defaults.strokeColor || null,
    fill: defaults.fillColor,
    width: defaults.strokeWidth,
    opacity: Math.round(defaults.opacity * 100),
    preset: defaults.drawingPreset,
    fillStyle: defaults.fillStyle,
    strokeStyle: defaults.strokeStyle,
    edges: defaults.edges,
    cornerRadius: defaults.cornerRadius,
    sides: defaults.shapeSides,
    starDepth: Math.round(defaults.starInnerRadius * 100),
  };
}

function fillColorOf(entity: AnyCanvasEntity): string | null {
  const fill = entity.style.fill;
  if (fill?.kind !== 'solid') return null;
  return fill.color;
}

/** Read a geometry value from a shape, or the fallback for other entity types. */
function shapeValue<T>(entity: AnyCanvasEntity, pick: (shape: ShapeEntity) => T, fallback: T): T {
  return entity.type === 'shape' ? pick(entity) : fallback;
}

function entityValues(entity: AnyCanvasEntity, defaults: ActiveDrawDefaults): InspectorValues {
  return {
    stroke: entity.style.stroke?.color ?? null,
    fill: fillColorOf(entity),
    width: entity.style.stroke?.width ?? defaults.strokeWidth,
    opacity: Math.round(entity.style.opacity * 100),
    preset: entity.drawingStyle.preset,
    fillStyle: entity.drawingStyle.fillStyle,
    strokeStyle: dashToStrokeStyle(entity.style.stroke?.dashArray),
    edges: edgesFor(entity),
    cornerRadius: shapeValue(entity, (shape) => shape.cornerRadius ?? 0, 0),
    sides: shapeValue(entity, (shape) => shape.sides ?? 6, 6),
    starDepth: shapeValue(entity, (shape) => Math.round((shape.innerRadiusRatio ?? 0.5) * 100), 50),
  };
}

function resolveInspectorValues(entity: AnyCanvasEntity | undefined, defaults: ActiveDrawDefaults): InspectorValues {
  if (!entity) return defaultsValues(defaults);
  return entityValues(entity, defaults);
}

/** Freehand strokes and connector/freehand tools have no fill to edit. */
function isStrokeOnly(entity: AnyCanvasEntity | undefined, activeTool: string): boolean {
  if (entity) return entity.type === 'path';
  return DRAWING_TOOL_IDS.has(activeTool) || isConnectorTool(activeTool);
}

function InspectorFor({
  entity,
  vals,
  activeTool,
}: {
  entity: AnyCanvasEntity | undefined;
  vals: InspectorValues;
  activeTool: string;
}) {
  if (entity?.type === 'text') return <TextInspectorPanel entity={entity} opacity={vals.opacity} />;
  if (entity?.type === 'connector') {
    return (
      <ConnectorInspectorPanel
        entity={entity}
        opacity={vals.opacity}
        stroke={vals.stroke}
        activeWidth={vals.width}
        activeStrokeStyle={vals.strokeStyle}
      />
    );
  }
  if (entity && MEDIA_TYPES.has(entity.type)) return <MediaInspectorPanel opacity={vals.opacity} />;
  if (!entity && TEXT_TOOL_IDS.has(activeTool)) return <TextDefaultsPanel tool={activeTool} />;
  const variant = isStrokeOnly(entity, activeTool) ? 'drawing' : 'shape';
  return <ShapeInspectorPanel entity={entity} vals={vals} activeTool={activeTool} variant={variant} />;
}

export function InspectorBody() {
  const selectedIds = useDocStore((s) => s.selectedIds);
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const drawDefaults = useDocStore((s) => s.drawDefaults);
  const activeTool = useUiStore((s) => s.activeTool);
  const firstId = selectedIds[0];
  const entity = firstId && page ? page.entities[firstId] : undefined;
  const vals = resolveInspectorValues(entity, drawDefaults);
  return <InspectorFor entity={entity} vals={vals} activeTool={activeTool} />;
}
