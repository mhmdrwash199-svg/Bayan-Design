/**
 * ERR-031 regression: swapping the whole bundle (open project/new/reset) must
 * also adopt that bundle's active page, otherwise canvas actions target a page
 * id that belongs to the previous project.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { createPage, createProject } from '@bayan/document-model';
import type { DocumentBundle } from '@bayan/document-model';
import { resetDocStoreForTests, useDocStore } from './doc-store';

function twoPageBundle(): DocumentBundle {
  const base = createProject(undefined, { name: 'Two pages' });
  const second = createPage(undefined, 'Page 2');
  return {
    ...base,
    pages: { ...base.pages, [second.id]: second },
    document: {
      ...base.document,
      pageOrder: [...base.document.pageOrder, second.id],
      activePageId: second.id,
    },
  };
}

describe('bundle swaps keep the active page in sync (ERR-031)', () => {
  beforeEach(() => {
    resetDocStoreForTests();
  });

  it('loadBundle adopts the incoming activePageId and its page', () => {
    const bundle = twoPageBundle();
    useDocStore.getState().loadBundle(bundle);

    const state = useDocStore.getState();
    expect(state.activePageId).toBe(bundle.document.activePageId);
    expect(state.bundle.pages[state.activePageId]?.name).toBe('Page 2');
  });

  it('switching pages then loading another bundle does not leak the old page id', () => {
    const first = twoPageBundle();
    useDocStore.getState().loadBundle(first);
    const firstPageId = first.document.pageOrder[0];
    if (!firstPageId) throw new Error('expected a first page');
    useDocStore.getState().switchPage(firstPageId);
    expect(useDocStore.getState().activePageId).toBe(firstPageId);

    const second = twoPageBundle();
    useDocStore.getState().loadBundle(second);
    expect(useDocStore.getState().activePageId).toBe(second.document.activePageId);
    expect(useDocStore.getState().bundle.pages[firstPageId]).toBeUndefined();
  });
});
