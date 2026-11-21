import * as PopoverPrimitive from '@radix-ui/react-popover';
import { ChevronDown } from '@bayan/ui-kit';
import { Icon } from '@bayan/ui-kit';
import type { ToolDefinition, ToolGroupId } from './tool-definitions';

export interface ToolButtonProps {
  group: ToolGroupId;
  /** All tools of the group in flyout order. */
  tools: ToolDefinition[];
  /** Tool shown on the face of the button (last-used per group). */
  faceTool: ToolDefinition;
  activeToolId: string;
  dock: 'top' | 'bottom';
  labelFor: (tool: ToolDefinition) => string;
  onSelect: (toolId: string) => void;
  /** Roving tabindex index for keyboard navigation (design.md §15). */
  tabIndex?: number;
}

/**
 * ToolButton (design.md §11): 36x36, radius-tool, 20px icon; click activates
 * the last-used tool, chevron/long-press opens the flyout toward the canvas.
 */
export function ToolButton({ faceTool, tools, activeToolId, dock, labelFor, onSelect, tabIndex }: ToolButtonProps) {
  const active = faceTool.id === activeToolId;
  const groupHasActive = tools.some((t) => t.id === activeToolId);
  const openSide = dock === 'top' ? 'bottom' : 'top';

  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={labelFor(faceTool)}
          aria-pressed={active}
          tabIndex={tabIndex}
          data-active={groupHasActive}
          className={`relative flex h-[var(--toolbutton-size)] w-[var(--toolbutton-size)] items-center justify-center rounded-[var(--radius-tool)] border transition-colors duration-[120ms] ease-out ${
            groupHasActive
              ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
              : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Icon icon={faceTool.icon} size={20} />
          {tools.length > 1 ? (
            <span
              aria-hidden
              className="absolute bottom-0.5 inline-end-0 text-[var(--text-muted)]"
              style={{ insetInlineEnd: 2 }}
            >
              <Icon icon={ChevronDown} size={16} />
            </span>
          ) : null}
        </button>
      </PopoverPrimitive.Trigger>
      {tools.length > 1 ? (
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            side={openSide}
            sideOffset={6}
            align="center"
            className="z-[var(--z-flyouts)] grid grid-cols-4 gap-1 rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-2 shadow-[var(--shadow-flyout)]"
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            {tools.map((tool) => (
              <FlyoutItem key={tool.id} tool={tool} active={tool.id === activeToolId} label={labelFor(tool)} onSelect={onSelect} />
            ))}
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      ) : null}
    </PopoverPrimitive.Root>
  );
}

function FlyoutItem({
  tool,
  active,
  label,
  onSelect,
}: {
  tool: ToolDefinition;
  active: boolean;
  label: string;
  onSelect: (toolId: string) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={() => onSelect(tool.id)}
      className={`flex h-10 w-10 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-tool)] border ${
        active
          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
      }`}
    >
      <Icon icon={tool.icon} size={18} />
      <span className="max-w-[38px] truncate text-[9px] leading-none text-[var(--text-muted)]">{label}</span>
    </button>
  );
}
