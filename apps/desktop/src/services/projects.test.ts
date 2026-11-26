/** Local project registry: save, list, rename, delete and quota-safe reads. */
import { beforeEach, describe, expect, it } from 'vitest';
import { createProject } from '@bayan/document-model';
import type { DocumentBundle } from '@bayan/document-model';
import { deleteProject, listProjects, readProject, renameProject, saveProjectSnapshot } from './projects';

function makeBundle(name: string): DocumentBundle {
  return createProject({}, { name });
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('project registry', () => {
  it('starts empty', () => {
    expect(listProjects()).toEqual([]);
  });

  it('saves a snapshot and lists it', () => {
    const bundle = makeBundle('Algebra lesson');
    saveProjectSnapshot(bundle);
    const [project] = listProjects();
    expect(project?.name).toBe('Algebra lesson');
    expect(project?.pageCount).toBe(1);
    expect(project?.entityCount).toBe(0);
  });

  it('updates instead of duplicating on re-save', () => {
    const bundle = makeBundle('Geometry');
    saveProjectSnapshot(bundle);
    saveProjectSnapshot(bundle);
    expect(listProjects()).toHaveLength(1);
  });

  it('reads a saved project by id', () => {
    const bundle = makeBundle('Physics');
    saveProjectSnapshot(bundle);
    expect(readProject(bundle.project.id)?.project.name).toBe('Physics');
    expect(readProject('01MISSING')).toBeNull();
  });

  it('renames and deletes a project', () => {
    const bundle = makeBundle('Draft');
    saveProjectSnapshot(bundle);
    renameProject(bundle.project.id, 'Final');
    expect(listProjects()[0]?.name).toBe('Final');
    deleteProject(bundle.project.id);
    expect(listProjects()).toEqual([]);
  });

  it('ignores malformed storage content', () => {
    window.localStorage.setItem('bayan:projects:v1', '{not json');
    expect(listProjects()).toEqual([]);
  });
});
