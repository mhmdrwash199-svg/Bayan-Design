/**
 * Excalidraw-style Floating Properties Card body:
 * Stroke · Background · Fill style · Stroke width · Stroke style ·
 * Drawing Style (Architect/Artist/Cartoonist) · Edges · Opacity · Layers · Actions.
 */
import { useTranslation } from 'react-i18next';
import {
  Minus,
  MoreHorizontal,
  Square,
  SquareRoundCorner,
  Ruler,
  PenTool,
  Sparkles,
  ArrowDownToLine,
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Copy,
  Group,
  Trash2,
  Grid2X2,
  Hash,
  Box,
} from '@bayan/ui-kit';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import type { ActiveDrawDefaults } from '../../stores/doc-store-shapes';
import { STROKE_SWATCH_VARS, FILL_SWATCH_VARS, PropSection, SwatchRow, OptionButton } from './inspector-swatches';

function dashToStrokeStyle(dash: number[] | undefined): 'solid' | 'dashed' | 'dotted' {
  if (!dash) return 'solid';
  return dash[0] === 2 ? 'dotted' : 'dashed';
}

function resolveEntityValues(entity: AnyCanvasEntity, defaults: ActiveDrawDefaults) {
  const edges: 'sharp' | 'rounded' = entity.type === 'shape' && entity.shapeKind === 'rounded-rect' ? 'rounded' : 'sharp';
  return {
    stroke: entity.style.stroke?.color ?? null,
    fill: entity.style.fill?.kind === 'solid' ? entity.style.fill.color : null,
    width: entity.style.stroke?.width ?? defaults.strokeWidth,
    opacity: Math.round(entity.style.opacity * 100),
    preset: entity.drawingStyle.preset,
    fillStyle: entity.drawingStyle.fillStyle,
    strokeStyle: dashToStrokeStyle(entity.style.stroke?.dashArray),
    edges,
  };
}

function resolveInspectorValues(entity: AnyCanvasEntity | undefined, defaults: ActiveDrawDefaults) {
  if (entity) return resolveEntityValues(entity, defaults);
  return {
    stroke: defaults.strokeColor || null,
    fill: defaults.fillColor,
    width: defaults.strokeWidth,
    opacity: Math.round(defaults.opacity * 100),
    preset: defaults.drawingPreset,
    fillStyle: defaults.fillStyle,
    strokeStyle: defaults.strokeStyle,
    edges: defaults.edges,
  };
}

export function InspectorBody() {
  const { t } = useTranslation();
  const selectedIds = useDocStore((s) => s.selectedIds);
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const drawDefaults = useDocStore((s) => s.drawDefaults);
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);
  const updateExtendedStyle = useDocStore((s) => s.updateExtendedStyle);
  const firstId = selectedIds[0];
  const entity = firstId && page ? page.entities[firstId] : undefined;
  const vals = resolveInspectorValues(entity, drawDefaults);

  return (
    <div className="flex flex-col gap-3">
      <ColorSections stroke={vals.stroke} fill={vals.fill} onStroke={(c) => updateSelectedStyle({ strokeColor: c })} onFill={(c) => updateSelectedStyle({ fillColor: c })} />
      <FillStyleControl activeFillStyle={vals.fillStyle} onPick={(fillStyle) => updateExtendedStyle({ fillStyle })} />
      <StrokeControls activeWidth={vals.width} activeStrokeStyle={vals.strokeStyle} onWidth={(w) => updateSelectedStyle({ strokeWidth: w })} onStyle={(s) => updateExtendedStyle({ strokeStyle: s })} />
      <StyleAndEdgesControls activePreset={vals.preset} activeEdges={vals.edges} onPreset={(p) => updateExtendedStyle({ drawingPreset: p })} onEdges={(e) => updateExtendedStyle({ edges: e })} />
      <PropSection label={`${t('app.inspector.opacity')} (${vals.opacity}%)`}>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={vals.opacity}
          aria-label={t('app.inspector.opacity')}
          onChange={(e) => updateSelectedStyle({ opacity: Number(e.target.value) / 100 })}
          className="h-1.5 w-full cursor-pointer accent-[var(--accent-primary)]"
        />
      </PropSection>
      {selectedIds.length > 0 ? <SelectionFooterControls /> : null}
    </div>
  );
}

function ColorSections({
  stroke,
  fill,
  onStroke,
  onFill,
}: {
  stroke: string | null;
  fill: string | null;
  onStroke: (c: string) => void;
  onFill: (c: string | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <PropSection label={t('app.inspector.stroke')}>
        <SwatchRow label={t('app.inspector.stroke')} vars={STROKE_SWATCH_VARS} activeColor={stroke} onPick={(c) => { if (c) onStroke(c); }} />
      </PropSection>
      <PropSection label={t('app.inspector.fill')}>
        <SwatchRow label={t('app.inspector.fill')} vars={FILL_SWATCH_VARS} activeColor={fill} allowTransparent onPick={onFill} />
      </PropSection>
    </>
  );
}

function FillStyleControl({ activeFillStyle, onPick }: { activeFillStyle: string; onPick: (s: 'solid' | 'hachure' | 'cross-hatch') => void }) {
  const { t } = useTranslation();
  return (
    <PropSection label={t('app.inspector.fillStyle')}>
      <div className="flex gap-1.5">
        <OptionButton label={t('app.inspector.hachure')} active={activeFillStyle === 'hachure'} onClick={() => onPick('hachure')}>
          <Hash size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.inspector.crossHatch')} active={activeFillStyle === 'cross-hatch'} onClick={() => onPick('cross-hatch')}>
          <Grid2X2 size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.inspector.solid')} active={activeFillStyle === 'solid'} onClick={() => onPick('solid')}>
          <Box size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
      </div>
    </PropSection>
  );
}

function StrokeControls({
  activeWidth,
  activeStrokeStyle,
  onWidth,
  onStyle,
}: {
  activeWidth: number;
  activeStrokeStyle: 'solid' | 'dashed' | 'dotted';
  onWidth: (w: number) => void;
  onStyle: (s: 'solid' | 'dashed' | 'dotted') => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <PropSection label={t('app.inspector.strokeWidth')}>
        <div className="flex gap-1.5">
          <OptionButton label={`${t('app.inspector.strokeWidth')} 1`} active={activeWidth <= 1.5} onClick={() => onWidth(1)}>
            <Minus size={14} strokeWidth={1.25} aria-hidden />
          </OptionButton>
          <OptionButton label={`${t('app.inspector.strokeWidth')} 2.5`} active={activeWidth > 1.5 && activeWidth <= 3.5} onClick={() => onWidth(2.5)}>
            <Minus size={14} strokeWidth={2.25} aria-hidden />
          </OptionButton>
          <OptionButton label={`${t('app.inspector.strokeWidth')} 4.5`} active={activeWidth > 3.5} onClick={() => onWidth(4.5)}>
            <Minus size={14} strokeWidth={3.25} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
      <PropSection label={t('app.inspector.strokeStyle')}>
        <div className="flex gap-1.5">
          <OptionButton label={t('app.inspector.solid')} active={activeStrokeStyle === 'solid'} onClick={() => onStyle('solid')}>
            <Minus size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.dashed')} active={activeStrokeStyle === 'dashed'} onClick={() => onStyle('dashed')}>
            <MoreHorizontal size={14} strokeWidth={2} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.dotted')} active={activeStrokeStyle === 'dotted'} onClick={() => onStyle('dotted')}>
            <MoreHorizontal size={14} strokeWidth={1.25} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
    </>
  );
}

function StyleAndEdgesControls({
  activePreset,
  activeEdges,
  onPreset,
  onEdges,
}: {
  activePreset: 'architect' | 'artist' | 'cartoonist';
  activeEdges: 'sharp' | 'rounded';
  onPreset: (p: 'architect' | 'artist' | 'cartoonist') => void;
  onEdges: (e: 'sharp' | 'rounded') => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <PropSection label={t('app.inspector.sloppiness')}>
        <div className="flex gap-1.5">
          <OptionButton label={t('app.inspector.architect')} active={activePreset === 'architect'} onClick={() => onPreset('architect')}>
            <Ruler size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.artist')} active={activePreset === 'artist'} onClick={() => onPreset('artist')}>
            <PenTool size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.cartoonist')} active={activePreset === 'cartoonist'} onClick={() => onPreset('cartoonist')}>
            <Sparkles size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
      <PropSection label={t('app.inspector.edges')}>
        <div className="flex gap-1.5">
          <OptionButton label={t('app.inspector.sharp')} active={activeEdges === 'sharp'} onClick={() => onEdges('sharp')}>
            <Square size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.rounded')} active={activeEdges === 'rounded'} onClick={() => onEdges('rounded')}>
            <SquareRoundCorner size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
    </>
  );
}

function SelectionFooterControls() {
  const { t } = useTranslation();
  const reorderSelected = useDocStore((s) => s.reorderSelected);
  const duplicateSelected = useDocStore((s) => s.duplicateSelected);
  const groupSelected = useDocStore((s) => s.groupSelected);
  const deleteSelected = useDocStore((s) => s.deleteSelected);
  return (
    <>
      <PropSection label={t('app.inspector.layers')}>
        <div className="flex gap-1">
          <OptionButton label={t('app.inspector.sendBack')} active={false} onClick={() => reorderSelected('back')}>
            <ArrowDownToLine size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.sendBackward')} active={false} onClick={() => reorderSelected('backward')}>
            <ArrowDown size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.bringForward')} active={false} onClick={() => reorderSelected('forward')}>
            <ArrowUp size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.bringFront')} active={false} onClick={() => reorderSelected('front')}>
            <ArrowUpToLine size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
      <PropSection label={t('app.inspector.actions')}>
        <div className="flex gap-1.5">
          <OptionButton label={t('app.edit.duplicate')} active={false} onClick={() => duplicateSelected()}>
            <Copy size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.edit.group')} active={false} onClick={() => groupSelected()}>
            <Group size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
          <OptionButton label={t('app.inspector.delete')} active={false} onClick={() => deleteSelected()}>
            <Trash2 size={14} strokeWidth={1.75} aria-hidden />
          </OptionButton>
        </div>
      </PropSection>
    </>
  );
}
