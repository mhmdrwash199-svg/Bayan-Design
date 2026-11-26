/**
 * Colour & size panel body: two sections only — Background and Stroke — each
 * showing the user's own saved palette plus a + picker. A fresh install starts
 * with no saved colours; everything added with + persists on this machine.
 */
import { useTranslation } from 'react-i18next';
import { Minus, Plus, Slash, X } from '@bayan/ui-kit';
import { useCustomColors } from './custom-colors';

const WIDTHS = [
  { value: 1, strokeWidth: 1.25, label: 'S' },
  { value: 2.5, strokeWidth: 2, label: 'M' },
  { value: 4.5, strokeWidth: 2.75, label: 'L' },
  { value: 8, strokeWidth: 3.5, label: 'XL' },
];

/** Which width preset the current value belongs to (tolerant buckets). */
function widthTier(width: number): string {
  if (width <= 1.5) return 'S';
  if (width <= 3.5) return 'M';
  if (width <= 6) return 'L';
  return 'XL';
}

function readVar(name: string): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      {children}
    </div>
  );
}

/** One saved palette colour; the small × removes it from the palette only. */
function SavedSwatch({
  color,
  active,
  onPick,
  onRemove,
}: {
  color: string;
  active: boolean;
  onPick: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <span className="group relative">
      <button
        type="button"
        aria-label={color}
        aria-pressed={active}
        onClick={onPick}
        className={`aspect-square w-full rounded-[var(--radius-input)] border transition-transform hover:scale-105 ${
          active
            ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]'
            : 'border-[var(--border-default)]'
        }`}
        style={{ backgroundColor: color }}
      />
      <button
        type="button"
        aria-label={`${t('app.toolbar.removeColor')} ${color}`}
        onClick={onRemove}
        className="absolute -end-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow hover:text-[var(--text-primary)]"
      >
        <X size={10} strokeWidth={2.5} aria-hidden />
      </button>
    </span>
  );
}

/** + tile: pick any colour, apply it and remember it in the palette. */
function AddColor({ label, value, onAdd }: { label: string; value: string; onAdd: (color: string) => void }) {
  return (
    <label
      aria-label={label}
      title={label}
      className="flex aspect-square w-full cursor-pointer items-center justify-center rounded-[var(--radius-input)] border border-dashed border-[var(--border-default)] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
    >
      <Plus size={18} strokeWidth={2} aria-hidden />
      <input
        type="color"
        aria-label={label}
        className="sr-only"
        value={value}
        onChange={(e) => onAdd(e.target.value)}
      />
    </label>
  );
}

function TransparentSwatch({ active, onPick }: { active: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      title={t('app.toolbar.transparent')}
      aria-label={`${t('app.inspector.fill')}: ${t('app.toolbar.transparent')}`}
      aria-pressed={active}
      onClick={onPick}
      className={`flex aspect-square w-full items-center justify-center rounded-[var(--radius-input)] border bg-[var(--bg-secondary)] text-[var(--text-secondary)] ${
        active ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]' : 'border-[var(--border-default)]'
      }`}
    >
      <Slash size={16} strokeWidth={1.75} aria-hidden />
    </button>
  );
}

/** Saved colours + add tile, shared by both sections. */
function PaletteGrid({
  colors,
  activeColor,
  addLabel,
  fallbackAddColor,
  onAdd,
  onRemove,
  showTransparent,
  transparentActive,
  onTransparent,
}: {
  colors: string[];
  activeColor: string | null;
  addLabel: string;
  fallbackAddColor: string;
  onAdd: (color: string) => void;
  onRemove: (color: string) => void;
  showTransparent?: boolean;
  transparentActive?: boolean;
  onTransparent?: () => void;
}) {
  return (
    <div className="grid grid-cols-6 gap-2" data-color-palette>
      {showTransparent && onTransparent ? <TransparentSwatch active={transparentActive === true} onPick={onTransparent} /> : null}
      {colors.map((color) => (
        <SavedSwatch
          key={color}
          color={color}
          active={activeColor !== null && color.toLowerCase() === activeColor.toLowerCase()}
          onPick={() => onAdd(color)}
          onRemove={() => onRemove(color)}
        />
      ))}
      <AddColor label={addLabel} value={activeColor?.startsWith('#') ? activeColor : fallbackAddColor} onAdd={onAdd} />
    </div>
  );
}

function WidthRow({ width, onWidth }: { width: number; onWidth: (w: number) => void }) {
  const { t } = useTranslation();
  return (
    <Section label={t('app.inspector.strokeWidth')}>
      <div className="flex gap-1.5">
        {WIDTHS.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-label={`${t('app.inspector.strokeWidth')} ${option.value}`}
            aria-pressed={widthTier(width) === option.label}
            onClick={() => onWidth(option.value)}
            className={`flex h-[var(--control-height)] flex-1 items-center justify-center rounded-[var(--radius-input)] border ${
              widthTier(width) === option.label
                ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                : 'border-[var(--border-default)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Minus size={16} strokeWidth={option.strokeWidth} aria-hidden />
          </button>
        ))}
      </div>
    </Section>
  );
}

function OpacityRow({ opacity, onOpacity }: { opacity: number; onOpacity: (value: number) => void }) {
  const { t } = useTranslation();
  return (
    <Section label={`${t('app.inspector.opacity')} · ${Math.round(opacity * 100)}%`}>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={Math.round(opacity * 100)}
        aria-label={t('app.inspector.opacity')}
        onChange={(e) => onOpacity(Number(e.target.value) / 100)}
        className="h-2 w-full cursor-pointer accent-[var(--accent-primary)]"
      />
    </Section>
  );
}

/** One palette section (Background or Stroke) with its + picker. */
function PaletteSection({
  label,
  addLabel,
  colors,
  activeColor,
  fallbackAddColor,
  onAdd,
  onRemove,
  onTransparent,
}: {
  label: string;
  addLabel: string;
  colors: string[];
  activeColor: string | null;
  fallbackAddColor: string;
  onAdd: (color: string) => void;
  onRemove: (color: string) => void;
  onTransparent?: () => void;
}) {
  return (
    <Section label={label}>
      <PaletteGrid
        colors={colors}
        activeColor={activeColor}
        addLabel={addLabel}
        fallbackAddColor={fallbackAddColor}
        onAdd={onAdd}
        onRemove={onRemove}
        showTransparent={Boolean(onTransparent)}
        transparentActive={activeColor === null}
        onTransparent={onTransparent}
      />
    </Section>
  );
}

interface ColorPanelProps {
  stroke: string;
  fill: string | null;
  opacity: number;
  width: number;
  onStroke: (c: string) => void;
  onFill: (c: string | null) => void;
  onOpacity: (value: number) => void;
  onWidth: (value: number) => void;
}

export function ColorPanelBody({ stroke, fill, opacity, width, onStroke, onFill, onOpacity, onWidth }: ColorPanelProps) {
  const { t } = useTranslation();
  const { colors, add, remove } = useCustomColors();
  const addColor = (apply: (color: string) => void) => (color: string) => {
    add(color);
    apply(color);
  };
  return (
    <div className="flex flex-col gap-3">
      <PaletteSection
        label={t('app.inspector.fill')}
        addLabel={t('app.toolbar.addColor')}
        colors={colors}
        activeColor={fill}
        fallbackAddColor={readVar('--swatch-fill-1')}
        onAdd={addColor(onFill)}
        onRemove={remove}
        onTransparent={() => onFill(null)}
      />
      <PaletteSection
        label={t('app.inspector.stroke')}
        addLabel={t('app.toolbar.addColor')}
        colors={colors}
        activeColor={stroke}
        fallbackAddColor={readVar('--swatch-stroke-2')}
        onAdd={addColor(onStroke)}
        onRemove={remove}
      />
      <p className="text-[10px] leading-relaxed text-[var(--text-muted)]">{t('app.toolbar.paletteHint')}</p>
      <WidthRow width={width} onWidth={onWidth} />
      <OpacityRow opacity={opacity} onOpacity={onOpacity} />
    </div>
  );
}
