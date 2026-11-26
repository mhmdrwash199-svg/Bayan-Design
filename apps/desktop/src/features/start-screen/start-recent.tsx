/** Recent local projects on the start screen (open only; management lives in Projects). */
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, FolderOpen } from '@bayan/ui-kit';
import type { ProjectSummary } from '../../services/projects';

function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StartRecent({
  items,
  locale,
  onOpen,
}: {
  items: ProjectSummary[];
  locale: string;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  if (items.length === 0) {
    return <p className="rounded-[var(--radius-panel)] border border-dashed border-[var(--border-default)] px-4 py-6 text-center text-sm text-[var(--text-muted)]">{t('app.start.noRecent')}</p>;
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {items.map((project) => (
        <li key={project.id}>
          <button
            type="button"
            onClick={() => onOpen(project.id)}
            className="group flex w-full items-center gap-3 rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2.5 text-start transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-secondary)]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-input)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] group-hover:text-[var(--accent-primary)]">
              <FolderOpen size={16} strokeWidth={1.75} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-[var(--text-primary)]">{project.name}</span>
              <span className="block truncate text-[11px] text-[var(--text-muted)]">
                {t('app.projects.meta', {
                  objects: project.entityCount,
                  pages: project.pageCount,
                  date: formatDate(project.updatedAt, locale),
                })}
              </span>
            </span>
            <ArrowUpRight size={15} strokeWidth={1.75} className="shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
