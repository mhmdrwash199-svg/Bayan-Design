import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { commandRegistry } from '../../app/commands/command-registry';
import type { Command, CommandGroupId } from '../../app/commands/command-registry';
import { useUiStore } from '../../stores/ui-store';

const GROUP_ORDER: CommandGroupId[] = ['tools', 'actions', 'settings'];

/**
 * Command Palette (Ctrl+K, design.md §11): centered 560px, top 15%, grouped
 * results with icon + label + shortcut KeyCap, Enter runs, Esc closes.
 * Phase 1 uses prefix/substring search; fuzzy highlight upgrades in Phase 3.
 * Radix Dialog provides initial focus (no autoFocus — jsx-a11y).
 */
export function CommandPalette() {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.paletteOpen);
  const setOpen = useUiStore((s) => s.setPaletteOpen);
  const [query, setQuery] = useState('');

  const close = (): void => {
    setOpen(false);
    setQuery('');
  };

  const results = useMemo(() => commandRegistry.search(query).filter((c) => !c.disabled), [query]);

  const runFirst = (): void => {
    const first = results[0];
    if (first) {
      commandRegistry.run(first.id);
      close();
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-dialogs)] bg-black/40" />
        <DialogPrimitive.Content
          aria-label={t('app.palette.placeholder')}
          className="fixed inset-inline-start-1/2 top-[15%] z-[var(--z-dialogs)] w-[560px] -translate-x-1/2 rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-2 shadow-[var(--shadow-panel)] rtl:translate-x-1/2"
          onKeyDown={(e) => {
            if (e.key === 'Enter') runFirst();
          }}
        >
          <DialogPrimitive.Title className="sr-only">{t('app.palette.placeholder')}</DialogPrimitive.Title>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('app.palette.placeholder')}
            aria-label={t('app.palette.placeholder')}
            className="h-10 w-full rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 text-base text-[var(--text-primary)] outline-none"
          />
          <PaletteResults results={results} onExecuted={close} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function PaletteResults({ results, onExecuted }: { results: Command[]; onExecuted: () => void }) {
  const { t } = useTranslation();
  const grouped = useMemo(
    () =>
      GROUP_ORDER.map((group) => ({
        group,
        commands: results.filter((c) => c.group === group),
      })).filter((g) => g.commands.length > 0),
    [results],
  );

  if (grouped.length === 0) {
    return <p className="px-3 py-6 text-center text-sm text-[var(--text-muted)]">{t('app.palette.empty')}</p>;
  }

  return (
    <div className="mt-2 max-h-80 overflow-auto">
      {grouped.map(({ group, commands }) => (
        <div key={group} className="mb-2 last:mb-0">
          <p className="px-2 py-1 text-xs font-medium text-[var(--text-muted)]">{t(`app.palette.groups.${group}`)}</p>
          {commands.map((cmd) => (
            <PaletteRow key={cmd.id} cmd={cmd} onExecuted={onExecuted} />
          ))}
        </div>
      ))}
    </div>
  );
}

function PaletteRow({ cmd, onExecuted }: { cmd: Command; onExecuted: () => void }) {
  const { t } = useTranslation();
  const I = cmd.icon;
  return (
    <button
      type="button"
      onClick={() => {
        commandRegistry.run(cmd.id);
        onExecuted();
      }}
      className="flex w-full items-center gap-2 rounded-[var(--radius-input)] px-2 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
    >
      <I size={16} strokeWidth={1.75} aria-hidden />
      <span className="flex-1 text-start">{t(cmd.labelKey)}</span>
      {cmd.shortcut ? (
        <kbd className="num rounded-[var(--radius-pill)] bg-[var(--bg-secondary)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)]" dir="ltr">
          {cmd.shortcut}
        </kbd>
      ) : null}
    </button>
  );
}
