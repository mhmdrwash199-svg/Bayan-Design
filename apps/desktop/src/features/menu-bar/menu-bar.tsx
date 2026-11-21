import { useTranslation } from 'react-i18next';
import { Magnet, Grid3X3, Settings, Command as CommandIcon, Bug, ArrowUpToLine, ArrowDownToLine } from '@bayan/ui-kit';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { IconButton, Tooltip, TooltipProvider } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { commandRegistry } from '../../app/commands/command-registry';
import { useDocStore } from '../../stores/doc-store';
import type { Command } from '../../app/commands/command-registry';

/**
 * Region 1+2 (design.md §8.2): Application Menu (File, Edit, View, Document,
 * Export, Theme, Help) + Quick Actions. Every item runs through the
 * CommandRegistry (ERR-017) — items for commands that are not yet implemented
 * render disabled (design.md §6), never as dead controls.
 */
export function MenuBar() {
  const { t } = useTranslation();

  return (
    <TooltipProvider>
      <header className="z-[var(--z-panels)] flex h-9 items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-2">
        <div className="flex items-center gap-1">
          <MenuRoot label={t('app.menu.file')}>
            <RegistryMenuItem commandId="document.new" />
            <RegistryMenuItem commandId="document.open" />
            <RegistryMenuItem commandId="document.save" />
            <RegistryMenuItem commandId="document.saveAs" />
          </MenuRoot>
          <MenuRoot label={t('app.menu.edit')}>
            <RegistryMenuItem commandId="edit.undo" />
            <RegistryMenuItem commandId="edit.redo" />
          </MenuRoot>
          <MenuRoot label={t('app.menu.view')}>
            <RegistryMenuItem commandId="view.grid" icon={Grid3X3} />
            <RegistryMenuItem commandId="view.snap" icon={Magnet} />
            <RegistryMenuItem commandId="view.zoomIn" />
            <RegistryMenuItem commandId="view.zoomOut" />
            <RegistryMenuItem commandId="view.zoomReset" />
            <RegistryMenuItem commandId="view.dockTop" icon={ArrowUpToLine} />
            <RegistryMenuItem commandId="view.dockBottom" icon={ArrowDownToLine} />
          </MenuRoot>
          <MenuRoot label={t('app.menu.theme')}>
            <ThemeMenuItems />
          </MenuRoot>
          <MenuRoot label={t('app.menu.help')}>
            <RegistryMenuItem commandId="app.palette" icon={CommandIcon} />
            <RegistryMenuItem commandId="app.devOverlay" icon={Bug} />
            <RegistryMenuItem commandId="app.settings" icon={Settings} />
          </MenuRoot>
        </div>
        <QuickActions />
      </header>
    </TooltipProvider>
  );
}

function QuickActions() {
  const { t } = useTranslation();
  const zoom = useUiStore((s) => s.zoom);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);
  const undo = commandRegistry.get('edit.undo');
  const redo = commandRegistry.get('edit.redo');

  return (
    <div className="flex items-center gap-2">
      <IconButton icon={undo.icon} label={t('app.quickActions.undo')} disabled={undo.disabled} />
      <IconButton icon={redo.icon} label={t('app.quickActions.redo')} disabled={redo.disabled} />
      <span
        className="num rounded-[var(--radius-input)] border border-[var(--border-default)] px-2 py-0.5 text-sm text-[var(--text-primary)]"
        dir="ltr"
        aria-label={t('app.statusBar.zoom')}
      >
        {Math.round(zoom * 100)}%
      </span>
      <SaveStatusBadge />
      <DrawingStyleSwitcher />
      <IconButton icon={Settings} label={t('app.settings.title')} onClick={() => setSettingsOpen(true)} />
    </div>
  );
}

/** Drawing Style quick-pill (design.md §7.2): Architect / Artist / Cartoonist. */
function DrawingStyleSwitcher() {
  const preset = useDocStore((s) => s.bundle.document.defaultDrawingStyle);
  const setDrawingStyle = useDocStore((s) => s.setDrawingStyle);
  return (
    <span role="group" aria-label="Drawing style" className="flex items-center gap-0.5 rounded-[var(--radius-pill)] border border-[var(--border-default)] p-0.5">
      {(['architect', 'artist', 'cartoonist'] as const).map((presetName) => (
        <button
          key={presetName}
          type="button"
          aria-pressed={preset === presetName}
          onClick={() => setDrawingStyle(presetName)}
          className={`rounded-[var(--radius-pill)] px-2 py-0.5 text-xs capitalize transition-colors ${
            preset === presetName
              ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {presetName}
        </button>
      ))}
    </span>
  );
}

function SaveStatusBadge() {
  const { t } = useTranslation();
  const saveStatus = useUiStore((s) => s.saveStatus);
  return (
    <span aria-live="polite" className="text-xs text-[var(--text-secondary)]">
      {t(`app.quickActions.saveStatus.${saveStatus}`)}
    </span>
  );
}

function ThemeMenuItems() {
  const setTheme = useUiStore((s) => s.setTheme);
  const { t } = useTranslation();
  return (
    <>
      <DropdownMenuPrimitive.Item className={MENU_ITEM_CLASS} onClick={() => setTheme('dark')}>
        {t('app.settings.themeDark')}
      </DropdownMenuPrimitive.Item>
      <DropdownMenuPrimitive.Item className={MENU_ITEM_CLASS} onClick={() => setTheme('light')}>
        {t('app.settings.themeLight')}
      </DropdownMenuPrimitive.Item>
    </>
  );
}

const MENU_ITEM_CLASS =
  'flex cursor-default select-none items-center gap-2 rounded-[var(--radius-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-[var(--bg-secondary)]';

function MenuRoot({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <DropdownMenuPrimitive.Root>
      <DropdownMenuPrimitive.Trigger asChild>
        <button
          type="button"
          className="rounded-[var(--radius-input)] px-2 py-1 text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-secondary)]"
        >
          {label}
        </button>
      </DropdownMenuPrimitive.Trigger>
      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          sideOffset={4}
          className="z-[var(--z-flyouts)] min-w-44 rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-1.5 shadow-[var(--shadow-flyout)]"
        >
          {children}
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}

function RegistryMenuItem({ commandId, icon }: { commandId: string; icon?: Command['icon'] }) {
  const { t } = useTranslation();
  const cmd = commandRegistry.get(commandId);
  const IconComponent = icon ?? cmd.icon;
  return (
    <Tooltip label={t(cmd.labelKey)} shortcut={cmd.shortcut}>
      <DropdownMenuPrimitive.Item
        className={MENU_ITEM_CLASS}
        disabled={cmd.disabled}
        onClick={() => commandRegistry.run(commandId)}
      >
        <IconComponent size={16} strokeWidth={1.75} aria-hidden />
        <span className="flex-1">{t(cmd.labelKey)}</span>
        {cmd.shortcut ? (
          <span className="num text-xs text-[var(--text-muted)]" dir="ltr">
            {cmd.shortcut}
          </span>
        ) : null}
      </DropdownMenuPrimitive.Item>
    </Tooltip>
  );
}
