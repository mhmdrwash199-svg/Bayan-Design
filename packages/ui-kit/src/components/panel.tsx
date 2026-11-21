import { ChevronDown } from 'lucide-react';
import { Icon } from './icon';

export interface PanelProps {
  title: string;
  /** Optional inline-end header actions (icon buttons). */
  actions?: React.ReactNode;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  children?: React.ReactNode;
  /** Accessible name for the landmark region. */
  ariaLabel?: string;
}

/**
 * Panel: 12px padding, 32px header with title + collapse chevron (design.md §11).
 * Collapse chevron rotates; rotation (not mirroring) keeps RTL/LTR identical
 * because the control is non-directional (design.md §14).
 */
export function Panel({ title, actions, collapsed = false, onToggleCollapsed, children, ariaLabel }: PanelProps) {
  return (
    <section
      aria-label={ariaLabel ?? title}
      className="flex min-h-0 flex-col border-[var(--border-default)] bg-[var(--bg-surface)]"
    >
      <header className="flex h-8 items-center justify-between border-b border-[var(--border-default)] px-3">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-expanded={!collapsed}
          className="inline-flex items-center gap-1 text-md font-semibold text-[var(--text-primary)]"
        >
          <span aria-hidden className={`inline-flex transition-transform ${collapsed ? '-rotate-90' : 'rotate-0'}`}>
            <Icon icon={ChevronDown} size={16} />
          </span>
          {title}
        </button>
        {actions ? <div className="flex items-center gap-1">{actions}</div> : null}
      </header>
      {collapsed ? null : <div className="min-h-0 flex-1 overflow-auto p-3">{children}</div>}
    </section>
  );
}
