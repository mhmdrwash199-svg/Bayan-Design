/**
 * Projects manager: several local projects with create/open/rename/delete, plus
 * the portable `.bayan` file format actions (one container, like .xlsx / .pdf).
 */
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { FileDown, FolderOpen } from '@bayan/ui-kit';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { deleteProject, listProjects, saveProjectSnapshot } from '../../services/projects';
import type { ProjectSummary } from '../../services/projects';
import { openProjectFile, saveCurrentProject } from '../../services/document-io';
import { createNewProject, openSavedProject, renameSavedProject } from '../../services/project-actions';
import { ProjectRow } from './project-row';

function renameAndRefresh(id: string, name: string, refresh: () => void): void {
  renameSavedProject(id, name);
  refresh();
}

function useProjectList() {
  const [items, setItems] = useState<ProjectSummary[]>([]);
  const refresh = useCallback(() => setItems(listProjects()), []);
  useEffect(() => {
    saveProjectSnapshot(useDocStore.getState().bundle);
    refresh();
  }, [refresh]);
  return { items, refresh };
}

function NewProjectRow({ onCreate }: { onCreate: (name: string) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const submit = (): void => {
    onCreate(name.trim() || t('app.projects.untitled'));
    setName('');
  };
  return (
    <div className="flex gap-2">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
        }}
        placeholder={t('app.projects.newPlaceholder')}
        aria-label={t('app.projects.newPlaceholder')}
        className="h-9 min-w-0 flex-1 rounded-[var(--radius-input)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--text-primary)]"
      />
      <button
        type="button"
        onClick={submit}
        className="h-9 rounded-[var(--radius-input)] bg-[var(--accent-primary)] px-3 text-sm font-medium text-[var(--bg-surface)] hover:bg-[var(--accent-hover)]"
      >
        {t('app.projects.create')}
      </button>
    </div>
  );
}

function ProjectsPanel() {
  const { t } = useTranslation();
  const locale = useUiStore((s) => s.locale);
  const activeId = useDocStore((s) => s.bundle.project.id);
  const { items, refresh } = useProjectList();

  const create = (name: string): void => {
    createNewProject(name);
    refresh();
  };

  return (
    <div className="mt-3 flex flex-col gap-3">
      <NewProjectRow onCreate={create} />
      {items.length === 0 ? (
        <p className="py-4 text-center text-sm text-[var(--text-muted)]">{t('app.projects.empty')}</p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto pe-1">
          {items.map((project) => (
            <ProjectRow
              key={project.id}
              project={project}
              active={project.id === activeId}
              locale={locale}
              onOpen={() => openSavedProject(project.id)}
              onRename={(value) => renameAndRefresh(project.id, value, refresh)}
              onDelete={() => {
                deleteProject(project.id);
                refresh();
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function BayanFileActions() {
  const { t } = useTranslation();
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border-default)] pt-3">
      <div className="flex gap-2">
        <button type="button" onClick={() => void saveCurrentProject(true)} className={FILE_BUTTON}>
          <FileDown size={15} strokeWidth={1.75} aria-hidden />
          {t('app.projects.copyFile')}
        </button>
        <button type="button" onClick={() => void openProjectFile()} className={FILE_BUTTON}>
          <FolderOpen size={15} strokeWidth={1.75} aria-hidden />
          {t('app.projects.openFile')}
        </button>
      </div>
      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">{t('app.projects.nativeFormat')}</p>
    </div>
  );
}

const FILE_BUTTON =
  'flex flex-1 items-center justify-center gap-1.5 rounded-[var(--radius-input)] border border-[var(--border-default)] px-2 py-1.5 text-xs text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]';

export function ProjectsDialog() {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.projectsOpen);
  const setOpen = useUiStore((s) => s.setProjectsOpen);
  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-dialogs)] bg-black/40" />
        <DialogPrimitive.Content className="fixed left-1/2 top-[8%] z-[var(--z-dialogs)] max-h-[84vh] w-[min(640px,calc(100vw-32px))] -translate-x-1/2 overflow-y-auto rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-elevated)] p-4 shadow-[var(--shadow-panel)]">
          <DialogPrimitive.Title className="text-md font-semibold text-[var(--text-primary)]">
            {t('app.projects.title')}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-sm text-[var(--text-secondary)]">
            {t('app.projects.subtitle')}
          </DialogPrimitive.Description>
          <ProjectsPanel />
          <BayanFileActions />
          <div className="mt-3 flex justify-end">
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                className="rounded-[var(--radius-input)] border border-[var(--border-default)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
              >
                {t('app.settings.close')}
              </button>
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
