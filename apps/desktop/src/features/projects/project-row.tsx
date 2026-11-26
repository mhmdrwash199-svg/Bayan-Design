/** One saved project row: open, rename in place, or delete. */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, FolderOpen, Pencil, Trash2 } from '@bayan/ui-kit';
import type { ProjectSummary } from '../../services/projects';

const ROW_ACTION =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]';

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

function ProjectInfo({ project, locale, onOpen }: { project: ProjectSummary; locale: string; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-start" aria-label={`${t('app.projects.open')} ${project.name}`}>
      <span className="block truncate text-sm font-medium text-[var(--text-primary)]">{project.name}</span>
      <span className="block text-[11px] text-[var(--text-muted)]">
        {t('app.projects.meta', { objects: project.entityCount, pages: project.pageCount, date: formatDate(project.updatedAt, locale) })}
      </span>
    </button>
  );
}

function RenameField({ initial, onCommit }: { initial: string; onCommit: (name: string) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initial);
  const commit = (): void => {
    const name = draft.trim();
    if (name.length > 0) onCommit(name);
  };
  return (
    <>
      <input
        value={draft}
        aria-label={t('app.projects.rename')}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
        className="min-w-0 flex-1 rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-sm text-[var(--text-primary)]"
      />
      <button type="button" onClick={commit} aria-label={t('app.projects.saveName')} className={ROW_ACTION}>
        <Check size={16} strokeWidth={1.75} aria-hidden />
      </button>
    </>
  );
}

export function ProjectRow({
  project,
  active,
  locale,
  onOpen,
  onDelete,
  onRename,
}: {
  project: ProjectSummary;
  active: boolean;
  locale: string;
  onOpen: () => void;
  onDelete: () => void;
  onRename: (name: string) => void;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  return (
    <li
      className={`flex items-center gap-2 rounded-[var(--radius-input)] border px-2.5 py-2 ${
        active ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]' : 'border-[var(--border-default)] hover:bg-[var(--bg-secondary)]'
      }`}
    >
      {editing ? (
        <RenameField
          initial={project.name}
          onCommit={(name) => {
            onRename(name);
            setEditing(false);
          }}
        />
      ) : (
        <>
          <ProjectInfo project={project} locale={locale} onOpen={onOpen} />
          <button type="button" onClick={onOpen} aria-label={t('app.projects.open')} className={ROW_ACTION}>
            <FolderOpen size={16} strokeWidth={1.75} aria-hidden />
          </button>
          <button type="button" onClick={() => setEditing(true)} aria-label={t('app.projects.rename')} className={ROW_ACTION}>
            <Pencil size={16} strokeWidth={1.75} aria-hidden />
          </button>
          <button type="button" onClick={onDelete} aria-label={t('app.projects.delete')} className={ROW_ACTION}>
            <Trash2 size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </>
      )}
    </li>
  );
}
