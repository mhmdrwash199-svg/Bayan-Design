/**
 * Region 7 (design.md §8.2): Pages drawer. Each page is an independent canvas
 * inside the same project; switching never mixes their objects.
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Pencil, Plus, Trash2 } from '@bayan/ui-kit';
import { Panel } from '@bayan/ui-kit';
import type { EntityId } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';

const ROW_ACTION_CLASS =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]';

export function PagesPanel() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.pagesCollapsed);
  const toggle = useUiStore((s) => s.togglePages);
  const pageOrder = useDocStore((s) => s.bundle.document.pageOrder);
  const pages = useDocStore((s) => s.bundle.pages);
  const activePageId = useDocStore((s) => s.activePageId);
  const addPage = useDocStore((s) => s.addPage);

  return (
    <Panel title={t('app.panels.pages')} collapsed={collapsed} onToggleCollapsed={toggle} ariaLabel={t('app.panels.pages')}>
      <div className="flex flex-col gap-1.5">
        {pageOrder.map((pageId, index) => {
          const page = pages[pageId];
          if (!page) return null;
          return (
            <PageRow
              key={pageId}
              pageId={pageId}
              index={index}
              name={page.name}
              count={Object.keys(page.entities).length}
              active={pageId === activePageId}
              deletable={pageOrder.length > 1}
            />
          );
        })}
        <button
          type="button"
          onClick={addPage}
          className="flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-input)] border border-dashed border-[var(--border-default)] py-1.5 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
        >
          <Plus size={14} strokeWidth={1.75} aria-hidden />
          {t('app.pages.add')}
        </button>
        <p className="px-0.5 text-[10px] leading-relaxed text-[var(--text-muted)]">{t('app.panels.pagesHint')}</p>
      </div>
    </Panel>
  );
}

function PageNameEditor({ name, onCommit, onDone }: { name: string; onCommit: (name: string) => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(name);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);
  const commit = (): void => {
    onCommit(draft);
    onDone();
  };
  return (
    <input
      ref={inputRef}
      value={draft}
      aria-label={t('app.pages.rename')}
      maxLength={60}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') onDone();
      }}
      className="min-w-0 flex-1 rounded-[var(--radius-input)] border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-xs text-[var(--text-primary)] outline-none"
    />
  );
}

function PageNameButton({
  pageId,
  name,
  count,
  active,
}: {
  pageId: EntityId;
  name: string;
  count: number;
  active: boolean;
}) {
  const { t } = useTranslation();
  const switchPage = useDocStore((s) => s.switchPage);
  return (
    <button
      type="button"
      onClick={() => switchPage(pageId)}
      aria-current={active ? 'page' : undefined}
      className="flex min-w-0 flex-1 flex-col items-start text-start"
    >
      <span className={`w-full truncate text-xs ${active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'}`}>
        {name}
      </span>
      <span className="text-[10px] text-[var(--text-muted)]">{t('app.pages.objects', { count })}</span>
    </button>
  );
}

function EditActionButton({ editing, onEdit, onDone }: { editing: boolean; onEdit: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  if (editing) {
    return (
      <button type="button" onClick={onDone} aria-label={t('app.pages.saveName')} className={ROW_ACTION_CLASS}>
        <Check size={14} strokeWidth={1.75} aria-hidden />
      </button>
    );
  }
  return (
    <button type="button" onClick={onEdit} aria-label={t('app.pages.rename')} className={ROW_ACTION_CLASS}>
      <Pencil size={13} strokeWidth={1.75} aria-hidden />
    </button>
  );
}

function PageRow({
  pageId,
  index,
  name,
  count,
  active,
  deletable,
}: {
  pageId: EntityId;
  index: number;
  name: string;
  count: number;
  active: boolean;
  deletable: boolean;
}) {
  const { t } = useTranslation();
  const renamePage = useDocStore((s) => s.renamePage);
  const deletePage = useDocStore((s) => s.deletePage);
  const [editing, setEditing] = useState(false);
  return (
    <div
      className={`flex items-center gap-1 rounded-[var(--radius-input)] border px-1.5 py-1 transition-colors ${
        active
          ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)]'
          : 'border-[var(--border-default)] bg-[var(--bg-secondary)]'
      }`}
    >
      <span className="num flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-[var(--bg-surface)] text-[10px] text-[var(--text-muted)]">
        {index + 1}
      </span>
      {editing ? (
        <PageNameEditor name={name} onCommit={(draft) => renamePage(pageId, draft)} onDone={() => setEditing(false)} />
      ) : (
        <PageNameButton pageId={pageId} name={name} count={count} active={active} />
      )}
      <EditActionButton editing={editing} onEdit={() => setEditing(true)} onDone={() => setEditing(false)} />
      {deletable ? (
        <button type="button" onClick={() => deletePage(pageId)} aria-label={t('app.pages.delete')} className={ROW_ACTION_CLASS}>
          <Trash2 size={13} strokeWidth={1.75} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
