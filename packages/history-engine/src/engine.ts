/**
 * HistoryEngine (entity.md §7): command-pattern undo/redo with mergeKey
 * coalescing. The engine owns the current DocumentBundle; commands are pure
 * state transitions built from document-model operations.
 */
import type { EntityId } from '@bayan/shared-types';
import type { DocumentBundle } from '@bayan/document-model';
import type { AnyCanvasEntity, GroupEntity } from '@bayan/document-model';
import {
  addEntities,
  removeEntities,
  updateEntity,
  reorderInLayer,
  groupEntities,
  ungroupEntities,
} from '@bayan/document-model';

/** History command (entity.md §7): reversible mutation with optional merge key. */
export interface HistoryCommand {
  readonly id: EntityId;
  readonly label: string;
  readonly timestamp: number;
  /** Continuous interactions (drags/sliders) coalesce by mergeKey (ERR-011). */
  readonly mergeKey?: string;
  apply(doc: DocumentBundle): DocumentBundle;
  revert(doc: DocumentBundle): DocumentBundle;
}

interface HistoryEntry {
  command: HistoryCommand;
  /** Revert of the FIRST command in a merged run (full before-state, ERR-010). */
  revert: HistoryCommand['revert'];
  label: string;
  timestamp: number;
}

export interface HistoryState {
  canUndo: boolean;
  canRedo: boolean;
  /** Labels oldest to newest; `position` = number of undoable entries. */
  entries: Array<{ label: string; timestamp: number }>;
  position: number;
}

export interface HistoryDeps {
  now?: () => number;
  /** Undo/redo stack depth (default 100; entries beyond drop from the bottom). */
  maxEntries?: number;
}

export class HistoryEngine {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private doc: DocumentBundle;
  private readonly maxEntries: number;

  constructor(doc: DocumentBundle, deps: HistoryDeps = {}) {
    this.doc = doc;
    this.maxEntries = deps.maxEntries ?? 100;
  }

  /** Current document state. */
  get document(): DocumentBundle {
    return this.doc;
  }

  /** Apply a command and record it (coalescing by mergeKey, ERR-011). */
  execute(command: HistoryCommand): DocumentBundle {
    const after = command.apply(this.doc);
    this.doc = after;
    if (command.mergeKey !== undefined && this.undoStack.length > 0) {
      const top = this.undoStack[this.undoStack.length - 1];
      if (top && top.command.mergeKey === command.mergeKey) {
        // merge: keep the ORIGINAL revert (first before-state); take the new apply.
        this.undoStack[this.undoStack.length - 1] = {
          command,
          revert: top.revert,
          label: top.label,
          timestamp: command.timestamp,
        };
        this.redoStack = [];
        return after;
      }
    }
    this.undoStack.push({
      command,
      // wrap (do not detach) the method so `this` stays bound if the command uses it
      revert: (doc) => command.revert(doc),
      label: command.label,
      timestamp: command.timestamp,
    });
    if (this.undoStack.length > this.maxEntries) this.undoStack.shift();
    this.redoStack = [];
    return after;
  }

  /** Undo the top entry — its revert holds the full before-state (ERR-010). */
  undo(): DocumentBundle | null {
    const entry = this.undoStack.pop();
    if (!entry) return null;
    this.doc = entry.revert(this.doc);
    this.redoStack.push(entry);
    return this.doc;
  }

  redo(): DocumentBundle | null {
    const entry = this.redoStack.pop();
    if (!entry) return null;
    this.doc = entry.command.apply(this.doc);
    this.undoStack.push(entry);
    return this.doc;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Entries for the History panel (design.md §11) — undo entries then redo. */
  state(): HistoryState {
    return {
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      entries: [...this.undoStack, ...[...this.redoStack].reverse()].map((e) => ({ label: e.label, timestamp: e.timestamp })),
      position: this.undoStack.length,
    };
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }

  /**
   * Swap in a different document (open/new project) and drop history. Reusing
   * the same engine instance keeps every store action closure valid.
   */
  load(doc: DocumentBundle): void {
    this.doc = doc;
    this.clear();
  }
}

// ---- Command factories (entity.md §7 core command types) ----

export function addEntitiesCommand(entities: AnyCanvasEntity[], pageId: EntityId, deps: HistoryDeps = {}): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-add-${now()}-${entities.length}` as EntityId,
    label: `Add ${entities.length} ${entities.length === 1 ? 'object' : 'objects'}`,
    timestamp: now(),
    apply: (doc) => addEntities(doc, pageId, entities),
    revert: (doc) => removeEntities(doc, pageId, entities.map((e) => e.id)),
  };
}

export function deleteEntitiesCommand(pageId: EntityId, entities: AnyCanvasEntity[], deps: HistoryDeps = {}): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-del-${now()}-${entities.length}` as EntityId,
    label: `Delete ${entities.length} ${entities.length === 1 ? 'object' : 'objects'}`,
    timestamp: now(),
    apply: (doc) => removeEntities(doc, pageId, entities.map((e) => e.id)),
    revert: (doc) => addEntities(doc, pageId, entities),
  };
}

/** Transform drag: mergeKey = `transform:<entityId>` coalesces the whole drag (ERR-011). */
export function updateTransformCommand(
  pageId: EntityId,
  entityId: EntityId,
  before: AnyCanvasEntity,
  after: AnyCanvasEntity,
  mergeKey?: string,
  deps: HistoryDeps = {},
): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-move-${now()}-${entityId}` as EntityId,
    label: 'Move/resize',
    timestamp: now(),
    mergeKey,
    apply: (doc) => updateEntity(doc, pageId, entityId, { transform: after.transform }),
    revert: (doc) => updateEntity(doc, pageId, entityId, { transform: before.transform }),
  };
}

export function updateStyleCommand(
  pageId: EntityId,
  entityId: EntityId,
  before: AnyCanvasEntity,
  after: AnyCanvasEntity,
  mergeKey?: string,
  deps: HistoryDeps = {},
): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-style-${now()}-${entityId}` as EntityId,
    label: 'Change style',
    timestamp: now(),
    mergeKey,
    apply: (doc) => updateEntity(doc, pageId, entityId, { style: after.style }),
    revert: (doc) => updateEntity(doc, pageId, entityId, { style: before.style }),
  };
}

/** Non-destructive style switch (ERR-002): only drawingStyle changes. */
export function updateDrawingStyleCommand(
  pageId: EntityId,
  entityId: EntityId,
  before: AnyCanvasEntity,
  after: AnyCanvasEntity,
  deps: HistoryDeps = {},
): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-dstyle-${now()}-${entityId}` as EntityId,
    label: 'Change drawing style',
    timestamp: now(),
    apply: (doc) => updateEntity(doc, pageId, entityId, { drawingStyle: after.drawingStyle }),
    revert: (doc) => updateEntity(doc, pageId, entityId, { drawingStyle: before.drawingStyle }),
  };
}

export function groupCommand(pageId: EntityId, childIds: EntityId[], groupId: EntityId, deps: HistoryDeps = {}): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-group-${now()}` as EntityId,
    label: 'Group',
    timestamp: now(),
    apply: (doc) => groupEntities(doc, pageId, childIds, groupId),
    revert: (doc) => ungroupEntities(doc, pageId, groupId),
  };
}

export function ungroupCommand(pageId: EntityId, group: GroupEntity, deps: HistoryDeps = {}): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-ungroup-${now()}` as EntityId,
    label: 'Ungroup',
    timestamp: now(),
    apply: (doc) => ungroupEntities(doc, pageId, group.id),
    // exact revert: re-group the same children under the same group id
    revert: (doc) => groupEntities(doc, pageId, group.childIds, group.id),
  };
}

/** Reorder with captured original index so revert is exact. */
export function reorderCommand(
  pageId: EntityId,
  layerId: EntityId,
  entityId: EntityId,
  fromIndex: number,
  toIndex: number,
  deps: HistoryDeps = {},
): HistoryCommand {
  const now = deps.now ?? (() => Date.now());
  return {
    id: `cmd-reorder-${now()}-${entityId}` as EntityId,
    label: 'Reorder',
    timestamp: now(),
    apply: (doc) => reorderInLayer(doc, pageId, layerId, entityId, toIndex),
    revert: (doc) => reorderInLayer(doc, pageId, layerId, entityId, fromIndex),
  };
}
