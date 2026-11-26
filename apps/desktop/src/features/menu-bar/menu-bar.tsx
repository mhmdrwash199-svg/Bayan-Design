import { useTranslation } from 'react-i18next';
import {
  Menu,
  Sun,
  Moon,
  Languages,
  Settings,
  Command as CommandIcon,
  ArrowUpToLine,
  ArrowDownToLine,
  Grid3X3,
  Magnet,
  Layers,
  SlidersHorizontal,
  Bug,
} from '@bayan/ui-kit';
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu';
import { useUiStore } from '../../stores/ui-store';
import { commandRegistry } from '../../app/commands/command-registry';
import type { Command } from '../../app/commands/command-registry';

/** Excalidraw-style Floating Top-Start Hamburger Menu. */
export function MenuBar() {
  const { t } = useTranslation();
  return (
    <div className="pointer-events-auto flex items-center gap-2">
      <DropdownMenuPrimitive.Root>
        <DropdownMenuPrimitive.Trigger asChild>
          <button
            type="button"
            aria-label={t('app.menu.file')}
            className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-tool)] border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-panel)] transition-colors hover:bg-[var(--bg-secondary)]"
          >
            <Menu size={18} strokeWidth={1.75} aria-hidden />
          </button>
        </DropdownMenuPrimitive.Trigger>
        <DropdownMenuPrimitive.Portal>
          <MenuDropdownContent />
        </DropdownMenuPrimitive.Portal>
      </DropdownMenuPrimitive.Root>
    </div>
  );
}

function MenuDropdownContent() {
  return (
    <DropdownMenuPrimitive.Content
      sideOffset={8}
      align="start"
      className="z-[var(--z-flyouts)] max-h-[82vh] w-60 overflow-y-auto rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-1.5 shadow-[var(--shadow-flyout)]"
    >
      <RegistryMenuItem commandId="project.manager" />
      <Divider />
      <RegistryMenuItem commandId="document.new" />
      <RegistryMenuItem commandId="document.open" />
      <RegistryMenuItem commandId="document.save" />
      <RegistryMenuItem commandId="document.saveAs" />
      <Divider />
      <RegistryMenuItem commandId="export.page" />
      <RegistryMenuItem commandId="export.png" />
      <RegistryMenuItem commandId="export.jpeg" />
      <RegistryMenuItem commandId="export.webp" />
      <RegistryMenuItem commandId="export.svg" />
      <RegistryMenuItem commandId="export.pdf" />
      <RegistryMenuItem commandId="export.xlsx" />
      <Divider />
      <RegistryMenuItem commandId="import.svg" />
      <RegistryMenuItem commandId="import.excel" />
      <Divider />
      <RegistryMenuItem commandId="view.layers" icon={Layers} />
      <RegistryMenuItem commandId="view.inspector" icon={SlidersHorizontal} />
      <RegistryMenuItem commandId="view.grid" icon={Grid3X3} />
      <RegistryMenuItem commandId="view.snap" icon={Magnet} />
      <RegistryMenuItem commandId="view.dockTop" icon={ArrowUpToLine} />
      <RegistryMenuItem commandId="view.dockBottom" icon={ArrowDownToLine} />
      <Divider />
      <PreferenceMenuItems />
      <Divider />
      <RegistryMenuItem commandId="app.palette" icon={CommandIcon} />
      <RegistryMenuItem commandId="app.settings" icon={Settings} />
      <RegistryMenuItem commandId="app.devOverlay" icon={Bug} />
    </DropdownMenuPrimitive.Content>
  );
}

function PreferenceMenuItems() {
  const { t } = useTranslation();
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const locale = useUiStore((s) => s.locale);
  const setLocale = useUiStore((s) => s.setLocale);
  return (
    <>
      <DropdownMenuPrimitive.Item className={MENU_ITEM_CLASS} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? <Sun size={16} strokeWidth={1.75} aria-hidden /> : <Moon size={16} strokeWidth={1.75} aria-hidden />}
        <span className="flex-1">{theme === 'dark' ? t('app.settings.themeLight') : t('app.settings.themeDark')}</span>
      </DropdownMenuPrimitive.Item>
      <DropdownMenuPrimitive.Item className={MENU_ITEM_CLASS} onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')}>
        <Languages size={16} strokeWidth={1.75} aria-hidden />
        <span className="flex-1">{locale === 'ar' ? t('app.settings.languageEn') : t('app.settings.languageAr')}</span>
      </DropdownMenuPrimitive.Item>
    </>
  );
}

function Divider() {
  return <DropdownMenuPrimitive.Separator className="my-1 h-px bg-[var(--border-default)]" />;
}

const MENU_ITEM_CLASS =
  'flex cursor-default select-none items-center gap-2 rounded-[var(--radius-input)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[highlighted]:bg-[var(--bg-secondary)]';

function RegistryMenuItem({ commandId, icon }: { commandId: string; icon?: Command['icon'] }) {
  const { t } = useTranslation();
  const cmd = commandRegistry.get(commandId);
  const IconComponent = icon ?? cmd.icon;
  return (
    <DropdownMenuPrimitive.Item className={MENU_ITEM_CLASS} disabled={cmd.disabled} onClick={() => commandRegistry.run(commandId)}>
      <IconComponent size={16} strokeWidth={1.75} aria-hidden />
      <span className="flex-1">{t(cmd.labelKey)}</span>
      {cmd.shortcut ? (
        <span className="num text-xs text-[var(--text-muted)]" dir="ltr">
          {cmd.shortcut}
        </span>
      ) : null}
    </DropdownMenuPrimitive.Item>
  );
}
