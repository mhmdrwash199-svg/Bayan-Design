import type { LucideIcon } from 'lucide-react';

/** Allowed icon sizes (design.md §4) — arbitrary sizes fail code review. */
export type IconSize = 16 | 18 | 20 | 24;

const STROKE_WIDTH = 1.75;

export interface IconProps {
  /** Lucide icon component (imported inside ui-kit by consumers via wrappers). */
  icon: LucideIcon;
  size: IconSize;
  /** Required for icon-only usage; mirrors aria-label (design.md §4 Tooltips). */
  title?: string;
  className?: string;
}

/**
 * Single icon wrapper enforcing Lucide-only usage, unified stroke width and the
 * four allowed sizes (design.md §4, §16.3). All other components must render
 * icons through this wrapper.
 */
export function Icon({ icon: IconComponent, size, title, className }: IconProps) {
  return (
    <IconComponent
      size={size}
      strokeWidth={STROKE_WIDTH}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      className={className}
    />
  );
}
