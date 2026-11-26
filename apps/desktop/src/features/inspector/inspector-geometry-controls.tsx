/**
 * Per-shape geometry controls for the contextual properties card: corner
 * radius (rectangle family), polygon side count and star point depth. Each
 * control is only mounted for the kinds where it has an effect.
 */
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from '@bayan/ui-kit';
import { PropSection, OptionButton } from './inspector-swatches';

const RADIUS_PRESETS = [0, 16, 32, 64, 120];
/** Pre-draw default ceiling; a selected shape allows up to half its short side. */
export const DEFAULT_MAX_RADIUS = 512;
const MIN_SIDES = 3;
const MAX_SIDES = 24;

export function clampRadius(radius: number, maxRadius: number): number {
  return Math.min(Math.max(0, Math.round(maxRadius)), Math.max(0, Math.round(radius)));
}

const SQUARE_BUTTON_CLASS =
  'flex h-[var(--control-height)] w-[var(--control-height)] items-center justify-center rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]';

/** Slider + exact value for the corner radius. */
function RadiusFields({ value, limit, onRadius }: { value: number; limit: number; onRadius: (radius: number) => void }) {
  const { t } = useTranslation();
  return (
    <div className="mt-1 flex items-center gap-2">
      <input
        type="range"
        min={0}
        max={limit}
        step={2}
        value={value}
        aria-label={t('app.inspector.cornerRadius')}
        onChange={(e) => onRadius(Number(e.target.value))}
        className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--accent-primary)]"
      />
      <input
        type="number"
        min={0}
        max={limit}
        step={1}
        value={value}
        aria-label={`${t('app.inspector.cornerRadius')} px`}
        onChange={(e) => {
          if (e.target.value === '') return;
          onRadius(clampRadius(Number(e.target.value), limit));
        }}
        className="num h-[var(--control-height)] w-16 shrink-0 rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-secondary)] px-1 text-center text-xs text-[var(--text-primary)]"
      />
    </div>
  );
}

/**
 * Corner radius with presets, a slider and an exact value. The ceiling follows
 * the shape: half the short side turns a box into a pill, so large boards can
 * reach far rounder corners than the old fixed 64px limit.
 */
export function CornerRadiusControl({
  activeRadius,
  maxRadius = DEFAULT_MAX_RADIUS,
  onRadius,
}: {
  activeRadius: number;
  maxRadius?: number;
  onRadius: (radius: number) => void;
}) {
  const { t } = useTranslation();
  const limit = Math.max(24, Math.round(maxRadius), Math.ceil(activeRadius));
  const value = Math.min(limit, Math.max(0, Math.round(activeRadius)));
  return (
    <PropSection label={`${t('app.inspector.cornerRadius')} · ${value}px`}>
      <div className="grid grid-cols-5 gap-1">
        {RADIUS_PRESETS.map((radius) => (
          <OptionButton
            key={radius}
            label={radius === 0 ? t('app.inspector.sharp') : `${t('app.inspector.cornerRadius')} ${radius}`}
            active={value === radius}
            onClick={() => onRadius(clampRadius(radius, limit))}
          >
            <span className="text-xs leading-none">{radius === 0 ? t('app.inspector.sharp') : radius}</span>
          </OptionButton>
        ))}
      </div>
      <RadiusFields value={value} limit={limit} onRadius={onRadius} />
    </PropSection>
  );
}

/** Side/point count stepper for regular polygons and stars. */
export function SidesControl({ activeSides, onSides }: { activeSides: number; onSides: (sides: number) => void }) {
  const { t } = useTranslation();
  const value = Math.min(MAX_SIDES, Math.max(MIN_SIDES, Math.round(activeSides)));
  return (
    <PropSection label={t('app.inspector.sides')}>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label={`${t('app.inspector.sides')} -`}
          onClick={() => onSides(value - 1)}
          disabled={value <= MIN_SIDES}
          className={`${SQUARE_BUTTON_CLASS} disabled:opacity-40`}
        >
          <Minus size={14} strokeWidth={1.75} aria-hidden />
        </button>
        <span className="num flex h-[var(--control-height)] flex-1 items-center justify-center rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-secondary)] text-xs text-[var(--text-primary)]">
          {value}
        </span>
        <button
          type="button"
          aria-label={`${t('app.inspector.sides')} +`}
          onClick={() => onSides(value + 1)}
          disabled={value >= MAX_SIDES}
          className={`${SQUARE_BUTTON_CLASS} disabled:opacity-40`}
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden />
        </button>
      </div>
    </PropSection>
  );
}

/** How deep the inner vertices of a star cut towards its centre. */
export function StarDepthControl({ activeValue, onChange }: { activeValue: number; onChange: (percent: number) => void }) {
  const { t } = useTranslation();
  const percent = Math.min(90, Math.max(10, Math.round(activeValue)));
  return (
    <PropSection label={`${t('app.inspector.pointDepth')} · ${percent}%`}>
      <input
        type="range"
        min={10}
        max={90}
        step={5}
        value={percent}
        aria-label={t('app.inspector.pointDepth')}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-[var(--accent-primary)]"
      />
    </PropSection>
  );
}
