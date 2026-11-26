/**
 * Multi-page project actions: add, switch, rename and delete pages. Every
 * change runs through the shared HistoryEngine, so pages undo like everything
 * else and autosave persists the whole bundle.
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import { createPage } from '@bayan/document-model';
import type { DocumentBundle, PageEntity } from '@bayan/document-model';
import type { HistoryEngine } from '@bayan/history-engine';
import type { StoreApi } from './doc-store-actions';
import { commitTransition, idDeps } from './doc-store-actions';

type PageMap = DocumentBundle['pages'];

function removePageEntry(pages: PageMap, id: EntityId): PageMap {
  const next: Record<string, PageEntity> = {};
  for (const [key, value] of Object.entries(pages)) {
    if (key !== id) next[key] = value;
  }
  return next;
}

function withActivePage(bundle: DocumentBundle, pageId: EntityId): DocumentBundle {
  return { ...bundle, document: { ...bundle.document, activePageId: pageId } };
}

/** Next unused "Page N" name, independent of which pages were deleted. */
export function nextPageName(names: readonly string[]): string {
  const used = new Set(names);
  let n = names.length + 1;
  while (used.has(`Page ${n}`)) n += 1;
  return `Page ${n}`;
}

function actionAddPage(api: StoreApi, engine: HistoryEngine): void {
  const before = api.get();
  const page = createPage(idDeps, nextPageName(Object.values(before.bundle.pages).map((p) => p.name)));
  const prev = engine.document;
  engine.execute({
    id: `cmd-page-add-${createId()}` as EntityId,
    label: 'Add page',
    timestamp: Date.now(),
    apply: (doc) => ({
      ...doc,
      pages: { ...doc.pages, [page.id]: page },
      document: {
        ...doc.document,
        pageOrder: [...doc.document.pageOrder, page.id],
        activePageId: page.id,
      },
    }),
    revert: (doc) => ({
      ...doc,
      pages: removePageEntry(doc.pages, page.id),
      document: {
        ...doc.document,
        pageOrder: doc.document.pageOrder.filter((id) => id !== page.id),
        activePageId: before.activePageId,
      },
    }),
  });
  commitTransition(api, engine, prev, page.id);
  api.set({ selectedIds: [] });
}

function actionSwitchPage(api: StoreApi, engine: HistoryEngine, pageId: EntityId): void {
  const before = api.get();
  if (pageId === before.activePageId || !before.bundle.pages[pageId]) return;
  const prev = engine.document;
  const previousPage = before.activePageId;
  engine.execute({
    id: `cmd-page-switch-${createId()}` as EntityId,
    label: 'Switch page',
    timestamp: Date.now(),
    apply: (doc) => withActivePage(doc, pageId),
    revert: (doc) => withActivePage(doc, previousPage),
  });
  commitTransition(api, engine, prev, pageId);
  api.set({ selectedIds: [] });
}

function actionRenamePage(api: StoreApi, engine: HistoryEngine, pageId: EntityId, name: string): void {
  const page = api.get().bundle.pages[pageId];
  const nextName = name.trim();
  if (!page || nextName === '' || nextName === page.name) return;
  const prev = engine.document;
  engine.execute({
    id: `cmd-page-rename-${createId()}` as EntityId,
    label: 'Rename page',
    timestamp: Date.now(),
    apply: (doc) => {
      const target = doc.pages[pageId];
      if (!target) return doc;
      return { ...doc, pages: { ...doc.pages, [pageId]: { ...target, name: nextName } } };
    },
    revert: (doc) => {
      const target = doc.pages[pageId];
      if (!target) return doc;
      return { ...doc, pages: { ...doc.pages, [pageId]: { ...target, name: page.name } } };
    },
  });
  commitTransition(api, engine, prev, api.get().activePageId);
}

function actionDeletePage(api: StoreApi, engine: HistoryEngine, pageId: EntityId): void {
  const before = api.get();
  const { pageOrder } = before.bundle.document;
  if (pageOrder.length <= 1 || !before.bundle.pages[pageId]) return;
  const index = pageOrder.indexOf(pageId);
  const fallback = pageOrder[index + 1] ?? pageOrder[index - 1];
  if (index < 0 || !fallback) return;
  const nextActive = before.activePageId === pageId ? fallback : before.activePageId;
  const prev = engine.document;
  engine.execute({
    id: `cmd-page-delete-${createId()}` as EntityId,
    label: 'Delete page',
    timestamp: Date.now(),
    apply: (doc) => ({
      ...doc,
      pages: removePageEntry(doc.pages, pageId),
      document: {
        ...doc.document,
        pageOrder: doc.document.pageOrder.filter((id) => id !== pageId),
        activePageId: nextActive,
      },
    }),
    revert: (doc) => ({
      ...doc,
      pages: before.bundle.pages,
      document: {
        ...doc.document,
        pageOrder: before.bundle.document.pageOrder,
        activePageId: before.activePageId,
      },
    }),
  });
  commitTransition(api, engine, prev, nextActive);
  api.set({ selectedIds: [] });
}

/** Store slice wiring for pages (keeps the main store body under its budget). */
export function pageActions(api: StoreApi, engine: HistoryEngine) {
  return {
    addPage: (): void => actionAddPage(api, engine),
    switchPage: (pageId: EntityId): void => actionSwitchPage(api, engine, pageId),
    renamePage: (pageId: EntityId, name: string): void => actionRenamePage(api, engine, pageId, name),
    deletePage: (pageId: EntityId): void => actionDeletePage(api, engine, pageId),
    nextPage: (): void => {
      const { bundle, activePageId } = api.get();
      const order = bundle.document.pageOrder;
      const next = order[order.indexOf(activePageId) + 1];
      if (next) actionSwitchPage(api, engine, next);
    },
    prevPage: (): void => {
      const { bundle, activePageId } = api.get();
      const order = bundle.document.pageOrder;
      const prev = order[order.indexOf(activePageId) - 1];
      if (prev) actionSwitchPage(api, engine, prev);
    },
  };
}
