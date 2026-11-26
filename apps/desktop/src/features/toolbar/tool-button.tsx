import { useEffect, useRef, useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { ChevronDown, Icon, Tooltip } from '@bayan/ui-kit';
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
  /** Group name shown as the flyout header. */
  title: string;
  /** Roving tabindex index for keyboard navigation (design.md §15). */
  tabIndex?: number;
}

const LONG_PRESS_MS = 320;

// Active state is icon colour only: no filled square under the glyph (design.md §7.2).
const buttonClass = (groupHasActive: boolean): string =>
  `relative flex h-[var(--toolbutton-size)] w-[var(--toolbutton-size)] items-center justify-center rounded-[var(--radius-tool)] border border-transparent transition-[background-color,color,transform] duration-[120ms] ease-out active:scale-[0.96] hover:bg-[var(--bg-secondary)] ${
    groupHasActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
  }`;

function useLongPressFlyout(enabled: boolean, onOpen: () => void) {
  const timerRef = useRef<number | null>(null);
  const triggeredRef = useRef(false);

  const cancel = (): void => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const onPointerDown = (): void => {
    triggeredRef.current = false;
    if (!enabled) return;
    cancel();
    timerRef.current = window.setTimeout(() => {
      triggeredRef.current = true;
      onOpen();
    }, LONG_PRESS_MS);
  };

  const consumeClick = (): boolean => {
    cancel();
    if (!triggeredRef.current) return false;
    triggeredRef.current = false;
    return true;
  };

  return { onPointerDown, cancel, consumeClick };
}

/**
 * Single square tool button (Excalidraw-style):
 * - Click activates the tool immediately.
 * - Long-press (320ms) or right-click opens the icon-only group flyout.
 * No corner dot / label under the icon — the toolbar stays clean.
 */
export function ToolButton({ faceTool, tools, activeToolId, dock, labelFor, onSelect, title, tabIndex }: ToolButtonProps) {
  const [open, setOpen] = useState(false);
  const hasFlyout = tools.length > 1;
  const groupHasActive = tools.some((t) => t.id === activeToolId);
  const hold = useLongPressFlyout(hasFlyout, () => { setOpen(true); });
  const faceLabel = labelFor(faceTool);

  // Picking any tool of the group dismisses the flyout (also covers keyboard).
  useEffect(() => { setOpen(false); }, [activeToolId]);

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Anchor asChild>
        <button
          type="button"
          title={faceLabel}
          aria-label={faceLabel}
          aria-pressed={faceTool.id === activeToolId}
          aria-haspopup={hasFlyout ? 'menu' : undefined}
          tabIndex={tabIndex}
          data-active={groupHasActive}
          className={buttonClass(groupHasActive)}
          onPointerDown={hold.onPointerDown}
          onPointerUp={hold.cancel}
          onPointerLeave={hold.cancel}
          onClick={() => { if (!hold.consumeClick()) onSelect(faceTool.id); }}
          onContextMenu={(e) => { if (!hasFlyout) return; e.preventDefault(); hold.cancel(); setOpen((prev) => !prev); }}
        >
          <Icon icon={faceTool.icon} size={24} />
          {hasFlyout ? (
            <ChevronDown
              size={10}
              strokeWidth={2}
              aria-hidden
              className="pointer-events-none absolute bottom-1 end-1 text-[var(--text-muted)]"
            />
          ) : null}
        </button>
      </PopoverPrimitive.Anchor>
      {hasFlyout ? (
        <FlyoutPopover
          tools={tools}
          activeToolId={activeToolId}
          side={dock === 'top' ? 'bottom' : 'top'}
          title={title}
          labelFor={labelFor}
          onSelect={(id) => { onSelect(id); setOpen(false); }}
        />
      ) : null}
    </PopoverPrimitive.Root>
  );
}

function FlyoutPopover({
  tools,
  activeToolId,
  side,
  title,
  labelFor,
  onSelect,
}: {
  tools: ToolDefinition[];
  activeToolId: string;
  side: 'top' | 'bottom';
  title: string;
  labelFor: (tool: ToolDefinition) => string;
  onSelect: (toolId: string) => void;
}) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        side={side}
        sideOffset={10}
        align="center"
        aria-label={title}
        className="toolbar-flyout z-[var(--z-flyouts)] rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-2.5 shadow-[var(--shadow-flyout)]"
        onOpenAutoFocus={(e) => { e.preventDefault(); }}
      >
        <p className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.09em] text-[var(--text-muted)]">{title}</p>
        <div className="grid grid-cols-5 gap-1.5">
          {tools.map((tool) => (
            <FlyoutItem
              key={tool.id}
              tool={tool}
              active={tool.id === activeToolId}
              label={labelFor(tool)}
              side={side === 'bottom' ? 'top' : 'bottom'}
              onSelect={onSelect}
            />
          ))}
        </div>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}

function FlyoutItem({
  tool,
  active,
  label,
  side,
  onSelect,
}: {
  tool: ToolDefinition;
  active: boolean;
  label: string;
  side: 'top' | 'bottom';
  onSelect: (toolId: string) => void;
}) {
  return (
    <Tooltip label={label} side={side}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        onClick={() => onSelect(tool.id)}
        className={`flex h-11 w-11 items-center justify-center rounded-[var(--radius-tool)] border transition-colors duration-[120ms] ${
          active
            ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
            : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--border-default)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        <Icon icon={tool.icon} size={24} />
      </button>
    </Tooltip>
  );
}
