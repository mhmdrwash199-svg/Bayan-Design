/**
 * Excalidraw-style swatch rows & segmented option buttons for the floating
 * Properties Card. All colors come strictly from CSS tokens (ERR-007).
 */
import type { ReactNode } from 'react';
import { Pipette, Slash } from '@bayan/ui-kit';

export const STROKE_SWATCH_VARS = [
  '--swatch-stroke-1',
  '--swatch-stroke-2',
  '--swatch-stroke-3',
  '--swatch-stroke-4',
  '--swatch-stroke-5',
  '--swatch-stroke-6',
  '--swatch-stroke-7',
  '--swatch-stroke-8',
  '--swatch-stroke-9',
  '--swatch-stroke-10',
  '--swatch-stroke-11',
  '--swatch-stroke-12',
] as const;

export const FILL_SWATCH_VARS = [
  '--swatch-fill-1',
  '--swatch-fill-2',
  '--swatch-fill-3',
  '--swatch-fill-4',
  '--swatch-fill-5',
  '--swatch-fill-6',
  '--swatch-fill-7',
  '--swatch-fill-8',
  '--swatch-fill-9',
  '--swatch-fill-10',
] as const;

export function readCssVar(name: string): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function PropSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-[var(--text-secondary)]">{label}</span>
      {children}
    </div>
  );
}

function SwatchButton({
  label,
  cssVar,
  activeColor,
  onPick,
}: {
  label: string;
  cssVar: string;
  activeColor: string | null;
  onPick: (color: string | null) => void;
}) {
  const resolved = readCssVar(cssVar);
  const isActive = activeColor !== null && resolved !== '' && activeColor.toLowerCase() === resolved.toLowerCase();
  return (
    <button
      type="button"
      aria-label={`${label} ${cssVar}`}
      aria-pressed={isActive}
      onClick={() => onPick(readCssVar(cssVar) || null)}
      className={`h-[var(--swatch-size)] w-[var(--swatch-size)] shrink-0 rounded-[var(--radius-input)] border transition-transform hover:scale-110 ${
        isActive ? 'border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]' : 'border-[var(--border-default)]'
      }`}
      style={{ background: `var(${cssVar})` }}
    />
  );
}

export function SwatchRow({
  label,
  vars,
  activeColor,
  allowTransparent = false,
  onPick,
}: {
  label: string;
  vars: readonly string[];
  activeColor: string | null;
  allowTransparent?: boolean;
  onPick: (color: string | null) => void;
}) {
  const pickerValue = activeColor && activeColor.startsWith('#') ? activeColor : readCssVar('--accent-primary');
  return (
    <div className="flex flex-wrap items-center gap-1">
      {allowTransparent ? (
        <button
          type="button"
          aria-label={`${label}: transparent`}
          aria-pressed={activeColor === null}
          onClick={() => onPick(null)}
          className={`flex h-[var(--swatch-size)] w-[var(--swatch-size)] shrink-0 items-center justify-center rounded-[var(--radius-input)] border bg-[var(--bg-secondary)] text-[var(--text-muted)] transition-transform hover:scale-110 ${
            activeColor === null ? 'border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]' : 'border-[var(--border-default)]'
          }`}
        >
          <Slash size={14} strokeWidth={1.75} aria-hidden />
        </button>
      ) : null}
      {vars.map((v) => (
        <SwatchButton key={v} label={label} cssVar={v} activeColor={activeColor} onPick={onPick} />
      ))}
      <label
        aria-label={`${label} custom`}
        className="relative inline-flex h-[var(--swatch-size)] w-[var(--swatch-size)] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-secondary)]"
      >
        <Pipette size={14} strokeWidth={1.75} aria-hidden className="text-[var(--text-secondary)]" />
        <input
          type="color"
          aria-label={label}
          className="absolute inset-0 cursor-pointer opacity-0"
          value={pickerValue}
          onChange={(e) => onPick(e.target.value)}
        />
      </label>
    </div>
  );
}

export function OptionButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`flex h-[var(--control-height)] flex-1 items-center justify-center rounded-[var(--radius-input)] border text-xs transition-colors ${
        active
          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
          : 'border-[var(--border-default)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  );
}
