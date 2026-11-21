/**
 * Properties Inspector body (P3.5): style fields for the current selection —
 * opacity, fill color, stroke color/width. Fields disabled when nothing is
 * selected (design.md §6 disabled state, never a dead control).
 */
import { useTranslation } from 'react-i18next';
import { useDocStore } from '../../stores/doc-store';
import { EmptyState } from '../empty-state';

/** Extract the common style values of the selection (null when mixed/empty). */
function selectionStyle(pageEntities: Record<string, { style: StyleLike } | undefined>, ids: string[]): StyleLike | null {
  let common: StyleLike | null = null;
  for (const id of ids) {
    const entity = pageEntities[id];
    if (!entity) continue;
    if (common === null) {
      common = entity.style;
      continue;
    }
    if (common.opacity !== entity.style.opacity) return null;
  }
  return common;
}

interface StyleLike {
  opacity: number;
  fill: { kind: string; color: string } | null;
  stroke: { color: string; width: number } | null;
}

export function InspectorBody() {
  const { t } = useTranslation();
  const selectedIds = useDocStore((s) => s.selectedIds);
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const updateSelectedStyle = useDocStore((s) => s.updateSelectedStyle);

  if (selectedIds.length === 0 || !page) {
    return <EmptyState icon={Sliders} message={t('app.panels.emptyInspector')} />;
  }
  const entityMap = page.entities as unknown as Record<string, { style: StyleLike }>;
  const style = selectionStyle(entityMap, selectedIds);
  if (!style) {
    return <EmptyState icon={Sliders} message={t('app.panels.emptyInspector')} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <NumberField label={t('app.inspector.opacity')} value={style.opacity} min={0} max={1} step={0.05} onCommit={(v) => updateSelectedStyle({ opacity: v })} />
      <ColorField label={t('app.inspector.fill')} value={style.fill?.color ?? null} onCommit={(c) => updateSelectedStyle({ fillColor: c })} allowNone />
      <ColorField label={t('app.inspector.stroke')} value={style.stroke?.color ?? null} onCommit={(c) => updateSelectedStyle({ strokeColor: c ?? defaultStroke() })} />
      {style.stroke ? (
        <NumberField label={t('app.inspector.strokeWidth')} value={style.stroke.width} min={0} max={40} step={0.5} onCommit={(w) => updateSelectedStyle({ strokeWidth: w })} />
      ) : null}
    </div>
  );
}

import { Sliders, Pipette } from '@bayan/ui-kit';

function NumberField({
  label,
  value,
  min,
  max,
  step,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onCommit: (v: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-sm text-[var(--text-secondary)]">
      <span>{label}</span>
      <input
        type="number"
        className="num w-20 rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-secondary)] px-2 py-1 text-[var(--text-primary)]"
        value={value}
        min={min}
        max={max}
        step={step}
        dir="ltr"
        onChange={(e) => {
          const v = Number.parseFloat(e.target.value);
          if (Number.isFinite(v)) onCommit(v);
        }}
      />
    </label>
  );
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function defaultStroke(): string {
  return cssVar('--text-primary');
}

function ColorField({
  label,
  value,
  onCommit,
  allowNone = false,
}: {
  label: string;
  value: string | null;
  onCommit: (color: string | null) => void;
  allowNone?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm text-[var(--text-secondary)]">
      <span>{label}</span>
      <span className="flex items-center gap-1">
        {allowNone ? (
          <button
            type="button"
            aria-label={`${label}: none`}
            onClick={() => onCommit(null)}
            className="h-7 w-7 rounded-[var(--radius-input)] border border-[var(--border-default)] text-xs text-[var(--text-muted)]"
          >
            ×
          </button>
        ) : null}
        <label className="relative inline-flex h-7 w-7 cursor-pointer overflow-hidden rounded-[var(--radius-input)] border border-[var(--border-default)]">
          <span aria-hidden className="absolute inset-0" style={{ background: value ?? 'transparent' }} />
          <Pipette size={14} strokeWidth={1.75} aria-hidden className="absolute inset-0 m-auto text-[var(--text-primary)] mix-blend-difference" />
          <input
            type="color"
            aria-label={label}
            className="absolute inset-0 cursor-pointer opacity-0"
            value={value ?? cssVar('--accent-primary')}
            onChange={(e) => onCommit(e.target.value)}
          />
        </label>
      </span>
    </div>
  );
}
