/**
 * Arabic-first start screen: prominent New Project, open native .bayan file,
 * recent local projects, and the current project continue path. Rendered above
 * the canvas shell; Esc or "continue" reveals the workspace without data loss.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { getAppInfo } from '../../services/preferences';
import { createNewProject, openSavedProject, recentProjects } from '../../services/project-actions';
import { openProjectFile } from '../../services/document-io';
import type { ProjectSummary } from '../../services/projects';
import { StartRail } from './start-rail';
import { StartMain } from './start-main';

function useAppVersion(): string {
  const [version, setVersion] = useState('1.0.0');
  useEffect(() => {
    void getAppInfo().then((result) => {
      if (result.ok) setVersion(result.value.version);
    });
  }, []);
  return version;
}

function useStartActions(open: boolean, setOpen: (open: boolean) => void) {
  const [busy, setBusy] = useState(false);
  const [recents, setRecents] = useState<ProjectSummary[]>([]);
  useEffect(() => {
    if (open) setRecents(recentProjects());
  }, [open]);
  const startNew = (name: string): void => {
    createNewProject(name);
    setOpen(false);
  };
  const openFile = async (): Promise<void> => {
    setBusy(true);
    await openProjectFile();
    setBusy(false);
  };
  const openRecent = (id: string): void => {
    if (openSavedProject(id)) setRecents(recentProjects());
  };
  return { busy, recents, startNew, openFile, openRecent };
}

export function StartScreen() {
  const { t } = useTranslation();
  const open = useUiStore((s) => s.startScreenOpen);
  const setOpen = useUiStore((s) => s.setStartScreenOpen);
  const setProjectsOpen = useUiStore((s) => s.setProjectsOpen);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);
  const locale = useUiStore((s) => s.locale);
  const projectName = useDocStore((s) => s.bundle.project.name);
  const version = useAppVersion();
  const { busy, recents, startNew, openFile, openRecent } = useStartActions(open, setOpen);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[var(--z-dialogs)] bg-[var(--bg-app)]" />
        <DialogPrimitive.Content className="fixed inset-0 z-[var(--z-dialogs)] grid min-h-0 grid-rows-[auto_1fr] bg-[var(--bg-app)] outline-none md:grid-cols-[280px_1fr] md:grid-rows-1">
          <StartRail
            version={version}
            onNew={() => startNew(t('app.start.untitled'))}
            onOpen={() => void openFile()}
            onProjects={() => setProjectsOpen(true)}
            onSettings={() => setSettingsOpen(true)}
          />
          <StartMain
            projectName={projectName}
            recents={recents}
            locale={locale}
            busy={busy}
            onStart={startNew}
            onContinue={() => setOpen(false)}
            onRecent={openRecent}
            onProjects={() => setProjectsOpen(true)}
          />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
