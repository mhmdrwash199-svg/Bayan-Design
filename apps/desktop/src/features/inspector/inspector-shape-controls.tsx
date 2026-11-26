/**
 * Contextual shape panel: every section is mounted only when it changes the
 * current shape kind (radius for rectangles, sides for polygons/stars, fill
 * only for closed shapes). Pre-draw it edits the defaults for the active tool.
 */
import { useTranslation } from 'react-i18next';
import type { ShapeEntity } from '@bayan/document-model';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { shapeKindForTool } from '../../stores/doc-store-shapes';
import { PropSection } from './inspector-swatches';
import {
  ColorSections,
  FillStyleControl,
  StrokeControls,
  DrawingStyleControl,
  EdgesControl,
} from './inspector-style-controls';
import { CornerRadiusControl, SidesControl, StarDepthControl } from './inspector-geometry-controls';
import { SelectionFooterControls } from './inspector-footer';

export interface InspectorValues {
  stroke: string | null;
  fill: string | null;
  width: number;
  opacity: number;
  preset: 'architect' | 'artist' | 'cartoonist';
  fillStyle: string;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  edges: 'sharp' | 'rounded';
  cornerRadius: number;
  sides: number;
  /** Star inner radius as a display percentage (10–90). */
  starDepth: number;
}

const RADIUS_KINDS = new Set<ShapeEntity['shapeKind']>(['rect', 'rounded-rect', 'square']);
const SIDES_KINDS = new Set<ShapeEntity['shapeKind']>(['polygon', 'star']);

interface ShapeFlags {
  shapeKind: ShapeEntity['shapeKind'] | undefined;
  showFill: boolean;
  showDrawingStyle: boolean;
  showRadius: boolean;
  showSides: boolean;
  showStarDepth: boolean;
}

function shapeKindOf(entity: AnyCanvasEntity | undefined, activeTool: string): ShapeEntity['shapeKind'] | undefined {
  if (!entity) return shapeKindForTool(activeTool);
  return entity.type === 'shape' ? entity.shapeKind : undefined;
}

/** Pentagon/hexagon/octagon are fixed identities; only the generic polygon
 * and star tools expose the side count before drawing. */
function sidesEditable(entity: AnyCanvasEntity | undefined, shapeKind: ShapeEntity['shapeKind'] | undefined, activeTool: string): boolean {
  if (entity) return shapeKind !== undefined && SIDES_KINDS.has(shapeKind);
  return activeTool === 'polygon' || activeTool === 'star';
}

function starDepthVisible(entity: AnyCanvasEntity | undefined, shapeKind: ShapeEntity['shapeKind'] | undefined, activeTool: string): boolean {
  if (entity) return shapeKind === 'star';
  return activeTool === 'star';
}

function isFillable(shapeKind: ShapeEntity['shapeKind'] | undefined): boolean {
  return shapeKind !== undefined && shapeKind !== 'line';
}

function isRadiusKind(shapeKind: ShapeEntity['shapeKind'] | undefined): boolean {
  return shapeKind !== undefined && RADIUS_KINDS.has(shapeKind);
}

/** Everything the card needs to know about the current tool/selection. */
function shapeFlags(entity: AnyCanvasEntity | undefined, activeTool: string, variant: 'shape' | 'drawing'): ShapeFlags {
  const shapeKind = shapeKindOf(entity, activeTool);
  const known = shapeKind !== undefined;
  return {
    shapeKind,
    showFill: variant === 'shape' && isFillable(shapeKind),
    showDrawingStyle: known,
    showRadius: isRadiusKind(shapeKind),
    showSides: sidesEditable(entity, shapeKind, activeTool),
    showStarDepth: starDepthVisible(entity, shapeKind, activeTool),
  };
}

function OpacitySection({ opacity }: { opacity: number }) {
  const { t } = useTranslation();
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);
  return (
    <PropSection label={`${t('app.inspector.opacity')} (${opacity}%)`}>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={opacity}
        aria-label={t('app.inspector.opacity')}
        onChange={(e) => updateSelectedStyle({ opacity: Number(e.target.value) / 100 })}
        className="h-1.5 w-full cursor-pointer accent-[var(--accent-primary)]"
      />
    </PropSection>
  );
}

function ShapeGeometrySections({
  vals,
  flags,
  maxRadius,
}: {
  vals: InspectorValues;
  flags: ShapeFlags;
  maxRadius: number | undefined;
}) {
  const updateCornerRadius = useDocStore((s) => s.updateCornerRadius);
  const updateShapeGeometry = useDocStore((s) => s.updateShapeGeometry);
  const updateExtendedStyle = useDocStore((s) => s.updateExtendedStyle);
  return (
    <>
      {flags.showRadius ? (
        <>
          <CornerRadiusControl activeRadius={vals.cornerRadius} maxRadius={maxRadius} onRadius={updateCornerRadius} />
          <EdgesControl activeEdges={vals.edges} onEdges={(edges) => updateExtendedStyle({ edges })} />
        </>
      ) : null}
      {flags.showSides ? (
        <SidesControl activeSides={vals.sides} onSides={(sides) => updateShapeGeometry({ sides })} />
      ) : null}
      {flags.showStarDepth ? (
        <StarDepthControl
          activeValue={vals.starDepth}
          onChange={(percent) => updateShapeGeometry({ innerRadiusRatio: percent / 100 })}
        />
      ) : null}
    </>
  );
}

export function ShapeInspectorPanel({
  entity,
  vals,
  activeTool,
  variant = 'shape',
}: {
  entity: AnyCanvasEntity | undefined;
  vals: InspectorValues;
  activeTool: string;
  variant?: 'shape' | 'drawing';
}) {
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);
  const updateExtendedStyle = useDocStore((s) => s.updateExtendedStyle);
  const flags = shapeFlags(entity, activeTool, variant);
  // Radius above half the short side has no visual effect (the renderer
  // clamps to a pill), so offer exactly that as the ceiling for a selection.
  const maxRadius =
    entity?.type === 'shape'
      ? Math.max(24, Math.min(entity.transform.width, entity.transform.height) / 2)
      : undefined;

  return (
    <div className="flex flex-col gap-3">
      <ColorSections
        stroke={vals.stroke}
        fill={vals.fill}
        showFill={flags.showFill}
        onStroke={(strokeColor) => updateSelectedStyle({ strokeColor })}
        onFill={(fillColor) => updateSelectedStyle({ fillColor })}
      />
      {flags.showFill ? (
        <FillStyleControl activeFillStyle={vals.fillStyle} onPick={(fillStyle) => updateExtendedStyle({ fillStyle })} />
      ) : null}
      <StrokeControls
        activeWidth={vals.width}
        activeStrokeStyle={vals.strokeStyle}
        onWidth={(strokeWidth) => updateSelectedStyle({ strokeWidth })}
        onStyle={(strokeStyle) => updateExtendedStyle({ strokeStyle })}
      />
      <ShapeGeometrySections vals={vals} flags={flags} maxRadius={maxRadius} />
      {flags.showDrawingStyle ? (
        <DrawingStyleControl activePreset={vals.preset} onPreset={(drawingPreset) => updateExtendedStyle({ drawingPreset })} />
      ) : null}
      <OpacitySection opacity={vals.opacity} />
      <SelectionFooterControls />
    </div>
  );
}
