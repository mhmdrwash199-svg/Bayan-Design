/**
 * Typography panel for text entities: family, size, weight, alignment and
 * text colour. This is the panel teachers/presenters use most, so every
 * change is a single undo step and reflects live on the canvas.
 */
import { useTranslation } from 'react-i18next';
import { AlignLeft, AlignCenter, AlignRight, Minus, Plus } from '@bayan/ui-kit';
import type { TextEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import type { TextStylePatch } from '../../stores/doc-store-text';
import { textDefaultsFor } from '../../stores/doc-store-text';
import { STROKE_SWATCH_VARS, PropSection, SwatchRow, OptionButton, readCssVar } from './inspector-swatches';
import { SelectionFooterControls } from './inspector-footer';

const FONT_FAMILIES: { label: string; value: string }[] = [
  { label: 'Inter', value: 'Inter, sans-serif' },
  { label: 'Plex Arabic', value: '"IBM Plex Sans Arabic", Inter, sans-serif' },
  { label: 'Mono', value: 'JetBrains Mono, ui-monospace, monospace' },
  { label: 'Serif', value: 'Georgia, serif' },
];

const WEIGHTS: { labelKey: string; value: number }[] = [
  { labelKey: 'app.inspector.weightRegular', value: 400 },
  { labelKey: 'app.inspector.weightMedium', value: 600 },
  { labelKey: 'app.inspector.weightBold', value: 700 },
];

const MIN_SIZE = 8;
const MAX_SIZE = 200;

function clampSize(size: number): number {
  if (!Number.isFinite(size)) return 20;
  return Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(size)));
}

function FamilyPicker({ active, onPick }: { active: string; onPick: (value: string) => void }) {
  const { t } = useTranslation();
  return (
    <PropSection label={t('app.inspector.fontFamily')}>
      <div className="flex gap-1">
        {FONT_FAMILIES.map((font) => (
          <OptionButton key={font.value} label={font.label} active={active === font.value} onClick={() => onPick(font.value)}>
            <span style={{ fontFamily: font.value }} className="text-[13px] leading-none">
              Aa
            </span>
          </OptionButton>
        ))}
      </div>
    </PropSection>
  );
}

function SizePicker({ value, onPick }: { value: number; onPick: (size: number) => void }) {
  const { t } = useTranslation();
  return (
    <PropSection label={t('app.inspector.fontSize')}>
      <div className="flex items-center gap-1.5">
        <OptionButton label={t('app.inspector.smaller')} active={false} onClick={() => onPick(clampSize(value - 2))}>
          <Minus size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <input
          type="number"
          min={MIN_SIZE}
          max={MAX_SIZE}
          value={Math.round(value)}
          aria-label={t('app.inspector.fontSize')}
          onChange={(e) => onPick(clampSize(Number(e.target.value)))}
          className="h-8 w-14 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-center text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
        />
        <OptionButton label={t('app.inspector.larger')} active={false} onClick={() => onPick(clampSize(value + 2))}>
          <Plus size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
      </div>
    </PropSection>
  );
}

function WeightPicker({ active, onPick }: { active: number; onPick: (weight: number) => void }) {
  const { t } = useTranslation();
  return (
    <PropSection label={t('app.inspector.weight')}>
      <div className="flex gap-1.5">
        {WEIGHTS.map((weight) => (
          <OptionButton key={weight.value} label={t(weight.labelKey)} active={active === weight.value} onClick={() => onPick(weight.value)}>
            <span style={{ fontWeight: weight.value }} className="text-[13px] leading-none">
              A
            </span>
          </OptionButton>
        ))}
      </div>
    </PropSection>
  );
}

function AlignPicker({ active, onPick }: { active: string; onPick: (align: 'start' | 'center' | 'end') => void }) {
  const { t } = useTranslation();
  return (
    <PropSection label={t('app.inspector.align')}>
      <div className="flex gap-1.5">
        <OptionButton label={t('app.inspector.alignStart')} active={active === 'start'} onClick={() => onPick('start')}>
          <AlignLeft size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.inspector.alignCenter')} active={active === 'center'} onClick={() => onPick('center')}>
          <AlignCenter size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
        <OptionButton label={t('app.inspector.alignEnd')} active={active === 'end'} onClick={() => onPick('end')}>
          <AlignRight size={14} strokeWidth={1.75} aria-hidden />
        </OptionButton>
      </div>
    </PropSection>
  );
}

function OpacitySlider({ value, onChange }: { value: number; onChange: (percent: number) => void }) {
  const { t } = useTranslation();
  return (
    <PropSection label={`${t('app.inspector.opacity')} (${value}%)`}>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        aria-label={t('app.inspector.opacity')}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-[var(--accent-primary)]"
      />
    </PropSection>
  );
}

export function TextInspectorPanel({ entity, opacity }: { entity: TextEntity; opacity: number }) {
  const { t } = useTranslation();
  const updateTextStyle = useDocStore((s) => s.updateTextStyle);
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);
  const apply = (patch: TextStylePatch) => updateTextStyle(patch);
  const textColor = entity.style.fill?.kind === 'solid' ? entity.style.fill.color : null;

  return (
    <div className="flex flex-col gap-3">
      <FamilyPicker active={entity.fontFamily} onPick={(fontFamily) => apply({ fontFamily })} />
      <SizePicker value={entity.fontSize} onPick={(fontSize) => apply({ fontSize })} />
      <WeightPicker active={entity.fontWeight} onPick={(fontWeight) => apply({ fontWeight })} />
      <AlignPicker active={entity.textAlign} onPick={(textAlign) => apply({ textAlign })} />
      <PropSection label={t('app.inspector.textColor')}>
        <SwatchRow
          label={t('app.inspector.textColor')}
          vars={STROKE_SWATCH_VARS}
          activeColor={textColor}
          onPick={(c) => {
            if (c) updateSelectedStyle({ fillColor: c });
          }}
        />
      </PropSection>
      <OpacitySlider value={opacity} onChange={(percent) => updateSelectedStyle({ opacity: percent / 100 })} />
      <SelectionFooterControls showGroup={false} />
    </div>
  );
}

/**
 * Pre-draw typography for the active text tool. Every value is a live default
 * for the next text object, so the card is useful before the first click.
 */
export function TextDefaultsPanel({ tool }: { tool: string }) {
  const { t } = useTranslation();
  const drawDefaults = useDocStore((s) => s.drawDefaults);
  const updateDrawDefaults = useDocStore((s) => s.updateDrawDefaults);
  const updateTextDefaults = useDocStore((s) => s.updateTextDefaults);
  const typography = textDefaultsFor(tool, drawDefaults.textDefaults);
  const strokeColor = drawDefaults.strokeColor || readCssVar('--swatch-stroke-1');
  const opacity = Math.round(drawDefaults.opacity * 100);

  return (
    <div className="flex flex-col gap-3">
      <FamilyPicker active={typography.fontFamily} onPick={(fontFamily) => updateTextDefaults(tool, { fontFamily })} />
      <SizePicker value={typography.fontSize} onPick={(fontSize) => updateTextDefaults(tool, { fontSize })} />
      <WeightPicker active={typography.fontWeight} onPick={(fontWeight) => updateTextDefaults(tool, { fontWeight })} />
      <AlignPicker active={typography.textAlign} onPick={(textAlign) => updateTextDefaults(tool, { textAlign })} />
      <PropSection label={t('app.inspector.textColor')}>
        <SwatchRow
          label={t('app.inspector.textColor')}
          vars={STROKE_SWATCH_VARS}
          activeColor={strokeColor}
          onPick={(c) => {
            if (c) updateDrawDefaults({ strokeColor: c });
          }}
        />
      </PropSection>
      <OpacitySlider value={opacity} onChange={(percent) => updateDrawDefaults({ opacity: percent / 100 })} />
    </div>
  );
}
