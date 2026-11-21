import * as TooltipPrimitive from '@radix-ui/react-tooltip';

export interface TooltipProps {
  /** Button label; renders as tooltip body. */
  label: string;
  /** Keyboard shortcut rendered as a KeyCap (design.md §4, §11 Tooltip). */
  shortcut?: string;
  children: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
}

/**
 * Tooltip: --bg-elevated surface, 12px text, shortcut as KeyCap (design.md §11).
 * Keyboard-focusable triggers show it on focus as well as hover.
 */
export function Tooltip({ label, shortcut, children, side = 'bottom' }: TooltipProps) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="z-[var(--z-tooltips)] flex items-center gap-2 rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)] shadow-[var(--shadow-flyout)]"
        >
          <span>{label}</span>
          {shortcut ? <KeyCap value={shortcut} /> : null}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/** KeyCap: pill showing a keyboard shortcut (design.md §11). */
export function KeyCap({ value }: { value: string }) {
  return (
    <kbd className="rounded-[var(--radius-pill)] bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
      {value}
    </kbd>
  );
}

/** App-level tooltip provider; mount once near the root (Radix requirement). */
export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <TooltipPrimitive.Provider delayDuration={400} skipDelayDuration={100}>{children}</TooltipPrimitive.Provider>;
}
