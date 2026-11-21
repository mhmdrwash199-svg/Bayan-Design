/**
 * DocState interface — shared by doc-store (zustand) and doc-store-actions.
 */
import type { EntityId, Camera } from '@bayan/shared-types';
import type { DocumentBundle } from '@bayan/document-model';
import type { RenderDiff } from '@bayan/graphics-engine';

export interface DocState {
  bundle: DocumentBundle;
  activePageId: EntityId;
  camera: Camera;
  selectedIds: EntityId[];
  /** Bumped after every bundle change; UI subscribers re-render on change. */
  revision: number;
  lastDiff: RenderDiff | null;
  /** Non-zero when validateProject (entity.md §13) finds issues in dev mode. */
  validationIssues: number;
}
