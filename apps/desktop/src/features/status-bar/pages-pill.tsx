/**
 * Bottom page control: switch pages without opening a panel, see the current
 * page number and the project total, and add a page right from the footer.
 */
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Plus } from '@bayan/ui-kit';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { commandRegistry } from '../../app/commands/command-registry';

const NAV_BUTTON =
  'flex h-7 w-7 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent';

function PillButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className={NAV_BUTTON}>
      {children}
    </button>
  );
}

export function PagesPill() {
  const { t, i18n } = useTranslation();
  const pageOrder = useDocStore((s) => s.bundle.document.pageOrder);
  const activePageId = useDocStore((s) => s.activePageId);
  const pageName = useDocStore((s) => s.bundle.pages[s.activePageId]?.name ?? '');
  const prevPage = useDocStore((s) => s.prevPage);
  const nextPage = useDocStore((s) => s.nextPage);
  const addPage = useDocStore((s) => s.addPage);
  const pagesCollapsed = useUiStore((s) => s.pagesCollapsed);
  const index = Math.max(0, pageOrder.indexOf(activePageId));
  const rtl = i18n.dir() === 'rtl';
  const PrevIcon = rtl ? ChevronRight : ChevronLeft;
  const NextIcon = rtl ? ChevronLeft : ChevronRight;

  return (
    <div
      data-pages-pill
      className="flex items-center gap-0.5 rounded-[var(--radius-tool)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 shadow-[var(--shadow-panel)]"
    >
      <PillButton label={t('app.pages.prev')} onClick={prevPage} disabled={index === 0}>
        <PrevIcon size={14} strokeWidth={1.75} aria-hidden />
      </PillButton>
      <button
        type="button"
        onClick={() => {
          if (pagesCollapsed) commandRegistry.run('view.pages');
        }}
        title={t('app.pages.openPages')}
        aria-label={`${pageName} — ${t('app.pages.openPages')}`}
        className="flex max-w-40 items-center gap-1.5 rounded-[var(--radius-input)] px-1.5 py-1 hover:bg-[var(--bg-secondary)]"
      >
        <span className="truncate text-xs text-[var(--text-primary)]">{pageName}</span>
        <span className="num shrink-0 text-[10px] text-[var(--text-muted)]">
          {index + 1}/{pageOrder.length}
        </span>
      </button>
      <PillButton label={t('app.pages.next')} onClick={nextPage} disabled={index === pageOrder.length - 1}>
        <NextIcon size={14} strokeWidth={1.75} aria-hidden />
      </PillButton>
      <PillButton label={t('app.pages.add')} onClick={addPage}>
        <Plus size={14} strokeWidth={1.75} aria-hidden />
      </PillButton>
    </div>
  );
}
