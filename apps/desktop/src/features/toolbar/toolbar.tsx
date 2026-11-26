import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MoreHorizontal, Tooltip } from '@bayan/ui-kit';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { useUiStore } from '../../stores/ui-store';
import { TOOL_GROUP_ORDER, TOOL_GROUP_LABEL_KEYS, groupDefaultTool, toolsByGroup } from './tool-definitions';
import type { ToolDefinition, ToolGroupId } from './tool-definitions';
import { ToolButton } from './tool-button';
import { ColorPanel } from './color-panel';

/**
 * Main horizontal toolbar (design.md §7): grouped tools with flyouts, dockable
 * top/bottom, overflow menu. Docking preserves tool state because all state
 * lives in the store, not the component.
 */

interface GroupedTool {
  group: ToolGroupId;
  tools: ToolDefinition[];
}

const GROUPS: GroupedTool[] = TOOL_GROUP_ORDER.map((group) => ({ group, tools: toolsByGroup(group) }));

export function Toolbar() {
  const { t } = useTranslation();
  const dock = useUiStore((s) => s.toolbarDock);
  const activeTool = useUiStore((s) => s.activeTool);
  const setActiveTool = useUiStore((s) => s.setActiveTool);
  /** Last-used tool per group (design.md §7.2: click = activate last-used). */
  const [lastUsedByGroup, setLastUsedByGroup] = useState<Record<ToolGroupId, string>>(
    () => Object.fromEntries(TOOL_GROUP_ORDER.map((g) => [g, groupDefaultTool(g).id])) as Record<ToolGroupId, string>,
  );

  const labelFor = (tool: ToolDefinition): string =>
    tool.shortcut ? `${t(`app.toolbar.tools.${tool.labelKey}`)} (${tool.shortcut})` : t(`app.toolbar.tools.${tool.labelKey}`);

  const select = (toolId: string, group: ToolGroupId): void => {
    setActiveTool(toolId);
    setLastUsedByGroup((prev) => ({ ...prev, [group]: toolId }));
  };

  const faceToolFor = (group: ToolGroupId): ToolDefinition => {
    const lastUsed = lastUsedByGroup[group];
    return toolsByGroup(group).find((tool) => tool.id === lastUsed) ?? groupDefaultTool(group);
  };

  return (
    <div
      role="toolbar"
      aria-label={t('app.name')}
      data-dock={dock}
      className="pointer-events-auto z-[var(--z-toolbar)] flex items-center justify-center gap-0.5 rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-panel)]"
    >
      <ToolbarGroups
        activeTool={activeTool}
        dock={dock}
        faceToolFor={faceToolFor}
        labelFor={labelFor}
        onSelect={select}
      />
      <span aria-hidden className="mx-1.5 h-7 w-px bg-[var(--border-default)]" />
      <ColorPanel />
      <OverflowMenu labelFor={labelFor} onSelect={setActiveTool} />
    </div>
  );
}

function ToolbarGroups({
  activeTool,
  dock,
  faceToolFor,
  labelFor,
  onSelect,
}: {
  activeTool: string;
  dock: 'top' | 'bottom';
  faceToolFor: (group: ToolGroupId) => ToolDefinition;
  labelFor: (tool: ToolDefinition) => string;
  onSelect: (toolId: string, group: ToolGroupId) => void;
}) {
  const { t } = useTranslation();
  return GROUPS.map(({ group, tools }, index) => (
    <div key={group} className="flex items-center gap-0.5">
      {index > 0 ? <span aria-hidden className="mx-1.5 h-7 w-px bg-[var(--border-default)]" /> : null}
      <ToolButton
        group={group}
        tools={tools}
        faceTool={faceToolFor(group)}
        activeToolId={activeTool}
        dock={dock}
        labelFor={labelFor}
        title={t(`app.toolbar.groups.${TOOL_GROUP_LABEL_KEYS[group]}`)}
        onSelect={(id) => onSelect(id, group)}
      />
    </div>
  ));
}

/** Overflow menu: secondary access to every tool (design.md §7.2, narrow windows). */
function OverflowMenu({ labelFor, onSelect }: { labelFor: (t: ToolDefinition) => string; onSelect: (id: string) => void }) {
  const { t } = useTranslation();
  const dock = useUiStore((s) => s.toolbarDock);
  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label={t('app.toolbar.overflow')}
          className="flex h-[var(--toolbutton-size)] w-11 items-center justify-center rounded-[var(--radius-tool)] border border-transparent text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
        >
          <Tooltip label={t('app.toolbar.overflow')}>
            <span className="inline-flex">
              <MoreHorizontal size={20} strokeWidth={1.75} aria-hidden />
            </span>
          </Tooltip>
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={dock === 'top' ? 'bottom' : 'top'}
          sideOffset={6}
          data-overflow-menu
          className="z-[var(--z-flyouts)] max-h-80 w-56 overflow-auto rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-2 shadow-[var(--shadow-flyout)]"
        >
          {TOOL_GROUP_ORDER.map((group) => (
            <OverflowGroup key={group} group={group} labelFor={labelFor} onSelect={onSelect} />
          ))}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

function OverflowGroup({
  group,
  labelFor,
  onSelect,
}: {
  group: ToolGroupId;
  labelFor: (t: ToolDefinition) => string;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="mb-1 last:mb-0">
      <p className="px-2 py-1 text-xs font-medium text-[var(--text-muted)]">{t(`app.toolbar.groups.${TOOL_GROUP_LABEL_KEYS[group]}`)}</p>
      {toolsByGroup(group).map((tool) => (
        <button
          key={tool.id}
          type="button"
          onClick={() => onSelect(tool.id)}
          className="flex w-full items-center gap-2 rounded-[var(--radius-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
        >
          <tool.icon size={16} strokeWidth={1.75} aria-hidden />
          <span className="flex-1 text-start">{labelFor(tool)}</span>
        </button>
      ))}
    </div>
  );
}
