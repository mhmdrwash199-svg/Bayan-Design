/**
 * Project switching actions shared by the start screen and the projects dialog.
 * Always snapshots the outgoing project before replacing document state.
 */
import { useDocStore } from '../stores/doc-store';
import { useUiStore } from '../stores/ui-store';
import { hasProjectContent, listProjects, readProject, renameProject, saveProjectSnapshot } from './projects';
import { newProject } from './document-io';
import type { ProjectSummary } from './projects';

/** Replace the active document with a saved project and close the start screen. */
export function openSavedProject(id: string): boolean {
  const outgoing = useDocStore.getState().bundle;
  if (hasProjectContent(outgoing)) saveProjectSnapshot(outgoing);
  const bundle = readProject(id);
  if (!bundle) return false;
  useDocStore.getState().loadBundle(bundle);
  useUiStore.getState().setStartScreenOpen(false);
  return true;
}

/** Snapshot, start a fresh project and register it. */
export function createNewProject(name: string): void {
  newProject(name);
  saveProjectSnapshot(useDocStore.getState().bundle);
}

export function renameSavedProject(id: string, name: string): void {
  renameProject(id, name);
  if (useDocStore.getState().bundle.project.id === id) useDocStore.getState().renameProject(name);
}

/** Most recent projects for the start screen. */
export function recentProjects(limit = 6): ProjectSummary[] {
  return listProjects().slice(0, limit);
}
