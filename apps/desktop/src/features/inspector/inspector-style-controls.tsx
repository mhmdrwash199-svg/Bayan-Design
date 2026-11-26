/**
 * Reusable style controls for the properties card. Each control is rendered
 * only for the entity kinds where it actually has an effect (edges on
 * rectangles, fill style on shapes, …), so no button ever looks dead.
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
  Grid2X2,
  Hash,
  Box,
} from '@bayan/ui-kit';
import { STROKE_SWATCH_VARS, FILL_SWATCH_VARS, PropSection, SwatchRow, OptionButton } from './inspector-swatches';

export function dashToStrokeStyle(dash: number[] | undefined): 'solid' | 'dashed' | 'dotted' {
  if (!dash) return 'solid';
  return dash[0] === 2 ? 'dotted' : 'dashed';
}

export function ColorSections({
  stroke,
  fill,
  showFill = true,
  onStroke,
  onFill,
}: {
  stroke: string | null;
  fill: string | null;
  showFill?: boolean;
  onStroke: (c: string) => void;
  onFill: (c: string | null) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <PropSection label={t('app.inspector.stroke')}>
        <SwatchRow
          label={t('app.inspector.stroke')}
          vars={STROKE_SWATCH_VARS}
          activeColor={stroke}
          onPick={(c) => {
            if (c) onStroke(c);
          }}
        />
      </PropSection>
      {showFill ? (
        <PropSection label={t('app.inspector.fill')}>
          <SwatchRow label={t('app.inspector.fill')} vars={FILL_SWATCH_VARS} activeColor={fill} allowTransparent onPick={onFill} />
        </PropSection>
      ) : null}
    </>
  );
}

export function FillStyleControl({ activeFillStyle, onPick }: { activeFillStyle: string; onPick: (s: 'solid' | 'hachure' | 'cross-hatch') => void }) {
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

export const MIN_STROKE_WIDTH = 0.5;
export const MAX_STROKE_WIDTH = 32;

export function clampStrokeWidth(width: number): number {
  if (!Number.isFinite(width)) return 2;
  return Math.min(MAX_STROKE_WIDTH, Math.max(MIN_STROKE_WIDTH, width));
}

function formatWidth(width: number): string {
  return Number.isInteger(width) ? String(width) : Number(width.toFixed(1)).toString();
}

/** Slider + exact width field (continuous size, no fixed steps). */
function WidthFields({ width, onWidth }: { width: number; onWidth: (w: number) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={MIN_STROKE_WIDTH}
        max={MAX_STROKE_WIDTH}
        step={0.5}
        value={width}
        aria-label={t('app.inspector.strokeWidth')}
        onChange={(e) => onWidth(clampStrokeWidth(Number(e.target.value)))}
        className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--accent-primary)]"
      />
      <input
        type="number"
        min={MIN_STROKE_WIDTH}
        max={MAX_STROKE_WIDTH}
        step={0.5}
        value={width}
        aria-label={`${t('app.inspector.strokeWidth')} px`}
        onChange={(e) => {
          if (e.target.value === '') return;
          onWidth(clampStrokeWidth(Number(e.target.value)));
        }}
        className="num h-[var(--control-height)] w-16 shrink-0 rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-secondary)] px-1 text-center text-xs text-[var(--text-primary)]"
      />
    </div>
  );
}

/** Quick classroom weights (thin / medium / bold). */
function WidthPresets({ width, onWidth }: { width: number; onWidth: (w: number) => void }) {
  const { t } = useTranslation();
  const presets = [
    { value: 1, strokeWidth: 1.25 },
    { value: 2.5, strokeWidth: 2.25 },
    { value: 4.5, strokeWidth: 3.25 },
  ];
  return (
    <div className="mt-1 flex gap-1.5">
      {presets.map((preset) => (
        <OptionButton
          key={preset.value}
          label={`${t('app.inspector.strokeWidth')} ${preset.value}`}
          active={width === preset.value}
          onClick={() => onWidth(preset.value)}
        >
          <Minus size={14} strokeWidth={preset.strokeWidth} aria-hidden />
        </OptionButton>
      ))}
    </div>
  );
}

function StrokeStyleOptions({
  value,
  onStyle,
}: {
  value: 'solid' | 'dashed' | 'dotted';
  onStyle: (s: 'solid' | 'dashed' | 'dotted') => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex gap-1.5">
      <OptionButton label={t('app.inspector.solid')} active={value === 'solid'} onClick={() => onStyle('solid')}>
        <Minus size={14} strokeWidth={1.75} aria-hidden />
      </OptionButton>
      <OptionButton label={t('app.inspector.dashed')} active={value === 'dashed'} onClick={() => onStyle('dashed')}>
        <MoreHorizontal size={14} strokeWidth={2} aria-hidden />
      </OptionButton>
      <OptionButton label={t('app.inspector.dotted')} active={value === 'dotted'} onClick={() => onStyle('dotted')}>
        <MoreHorizontal size={14} strokeWidth={1.25} aria-hidden />
      </OptionButton>
    </div>
  );
}

/**
 * Free stroke size: a continuous slider plus an exact value field (no more
 * three fixed steps), with quick presets for the common classroom weights.
 */
export function StrokeControls({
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
  const width = clampStrokeWidth(activeWidth);
  return (
    <>
      <PropSection label={`${t('app.inspector.strokeWidth')} · ${formatWidth(width)}px`}>
        <WidthFields width={width} onWidth={onWidth} />
        <WidthPresets width={width} onWidth={onWidth} />
      </PropSection>
      <PropSection label={t('app.inspector.strokeStyle')}>
        <StrokeStyleOptions value={activeStrokeStyle} onStyle={onStyle} />
      </PropSection>
    </>
  );
}

export function DrawingStyleControl({ activePreset, onPreset }: { activePreset: 'architect' | 'artist' | 'cartoonist'; onPreset: (p: 'architect' | 'artist' | 'cartoonist') => void }) {
  const { t } = useTranslation();
  return (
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
  );
}

/** Edges only affect rectangles/squares; everything else has no corners to round. */
export function EdgesControl({ activeEdges, onEdges }: { activeEdges: 'sharp' | 'rounded'; onEdges: (e: 'sharp' | 'rounded') => void }) {
  const { t } = useTranslation();
  return (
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
  );
}

export function supportsEdges(entityType: string, shapeKind?: string): boolean {
  return entityType === 'shape' && (shapeKind === 'rect' || shapeKind === 'rounded-rect' || shapeKind === 'square');
}
