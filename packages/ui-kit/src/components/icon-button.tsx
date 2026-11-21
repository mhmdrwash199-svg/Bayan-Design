import type { LucideIcon } from 'lucide-react';
import { Icon } from './icon';
import type { IconSize } from './icon';

export interface IconButtonProps {
  icon: LucideIcon;
  /** Accessible name; also used for tooltip text (aria-label mandatory — design.md §9). */
  label: string;
  /** Keyboard shortcut shown in tooltip, e.g. "R". */
  shortcut?: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  size?: IconSize;
  /** Compact (28px) or toolbar (36px) hit target; >= 32px required (design.md §15). */
  variant?: 'compact' | 'toolbar';
  /** aria-pressed for toggle buttons (design.md §15). */
  pressed?: boolean;
}

const buttonBase =
  'inline-flex items-center justify-center border transition-colors duration-[120ms] ease-out select-none';

function variantClasses(variant: NonNullable<IconButtonProps['variant']>): string {
  return variant === 'toolbar'
    ? 'h-[var(--toolbutton-size)] w-[var(--toolbutton-size)] rounded-[var(--radius-tool)]'
    : 'h-7 w-7 rounded-[var(--radius-round)]';
}

function stateClasses(active: boolean, disabled: boolean): string {
  if (disabled) return 'opacity-40 pointer-events-none border-transparent bg-transparent text-secondary';
  if (active)
    return 'bg-[var(--accent-subtle)] border-[var(--accent-primary)] text-[var(--accent-primary)]';
  return 'border-transparent bg-transparent text-secondary hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]';
}

/**
 * Icon-only button implementing the four interactive states (design.md §6) with
 * mandatory aria-label. Tooltip is provided by the caller wrapping in <Tooltip>.
 */
export function IconButton({
  icon,
  label,
  shortcut: _shortcut,
  onClick,
  active = false,
  disabled = false,
  size = 18,
  variant = 'compact',
  pressed,
}: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      className={`${buttonBase} ${variantClasses(variant)} ${stateClasses(active, disabled)}`}
    >
      <Icon icon={icon} size={size} />
    </button>
  );
}
