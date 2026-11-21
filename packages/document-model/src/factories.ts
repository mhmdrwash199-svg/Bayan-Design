/**
 * Factories for entities/pages/documents with canonical defaults (entity.md).
 * IDs and timestamps are injectable for determinism (agent.md §11).
 */
import { createId } from '@bayan/shared-types';
import type { EntityId } from '@bayan/shared-types';
import {
  CanvasConfigSchema,
  DocumentEntitySchema,
  LayerEntitySchema,
  PageEntitySchema,
  ProjectEntitySchema,
  SCHEMA_VERSION,
} from './document';
import { BaseCanvasEntitySchema } from './entities';
import { defaultDrawingStyle } from './value-models';
import type { DrawingStyleModel, DrawingStylePreset, StyleModel, TransformModel } from './value-models';
import type { DocumentEntity, LayerEntity, PageEntity, ProjectEntity } from './document';
import type { BaseCanvasEntity } from './entities';

export interface IdTimeDeps {
  id?: () => EntityId;
  now?: () => string;
}

const defaultDeps: Required<IdTimeDeps> = {
  id: () => createId() as EntityId,
  now: () => new Date().toISOString(),
};

export function defaultTransform(): TransformModel {
  return { x: 0, y: 0, width: 100, height: 100, rotation: 0, scaleX: 1, scaleY: 1 };
}

export function defaultStyle(): StyleModel {
  return {
    fill: { kind: 'solid', color: '#C58A57' },
    stroke: { color: '#242629', width: 1.5, lineCap: 'round', lineJoin: 'round' },
    opacity: 1,
  };
}

/** Create a LayerEntity with defaults. */
export function createLayer(deps: IdTimeDeps = {}): LayerEntity {
  const d = { ...defaultDeps, ...deps };
  return LayerEntitySchema.parse({
    id: d.id(),
    name: 'Layer 1',
    visible: true,
    locked: false,
    opacity: 1,
    entityOrder: [],
  });
}

/** Create a PageEntity with one layer and default canvas config. */
export function createPage(deps: IdTimeDeps = {}, name = 'Page 1'): PageEntity {
  const d = { ...defaultDeps, ...deps };
  const layer = createLayer(deps);
  const canvas = CanvasConfigSchema.parse({
    camera: { x: 0, y: 0, zoom: 1 },
    backgroundColor: 'theme-default',
    grid: { enabled: true, size: 24, snap: true, type: 'dots' },
    rulers: { visible: true, unit: 'px' },
    smartGuides: true,
    guides: [],
  });
  return PageEntitySchema.parse({
    id: d.id(),
    name,
    canvas,
    layerOrder: [layer.id],
    layers: { [layer.id]: layer },
    entities: {},
  });
}

export interface PagesBundle {
  document: DocumentEntity;
  pages: Record<string, PageEntity>;
}

/** The full project bundle: manifest + document + pages (single definition, ERR-008). */
export interface DocumentBundle {
  project: ProjectEntity;
  document: DocumentEntity;
  pages: Record<string, PageEntity>;
}

/** Create a DocumentEntity with one page and its normalized pages map. */
export function createDocument(deps: IdTimeDeps = {}, preset: DrawingStylePreset = 'architect'): PagesBundle {
  const d = { ...defaultDeps, ...deps };
  const page = createPage(deps);
  const document = DocumentEntitySchema.parse({
    id: d.id(),
    activePageId: page.id,
    pageOrder: [page.id],
    defaultDrawingStyle: preset,
  });
  return { document, pages: { [page.id]: page } };
}

export interface ProjectBundle {
  project: ProjectEntity;
  document: DocumentEntity;
  pages: Record<string, PageEntity>;
}

/** Create a ProjectEntity (manifest root) wrapping a fresh document + page. */
export function createProject(
  deps: IdTimeDeps = {},
  options: { name?: string; appVersion?: string; preset?: DrawingStylePreset } = {},
): ProjectBundle {
  const d = { ...defaultDeps, ...deps };
  const { document, pages } = createDocument(deps, options.preset);
  const now = d.now();
  const project = ProjectEntitySchema.parse({
    schemaVersion: SCHEMA_VERSION,
    id: d.id(),
    name: options.name ?? 'Untitled Project',
    createdAt: now,
    updatedAt: now,
    appVersion: options.appVersion ?? '0.1.0',
    documentId: document.id,
    assets: {},
    thumbnailAssetId: null,
  });
  return { project, document, pages };
}

/**
 * Base defaults for a new canvas entity (BaseCanvasEntity — callers extend with
 * the entity-specific fields, including `type`, and run the entity schema).
 */
export function newEntityBase(
  layerId: EntityId,
  drawingPreset: DrawingStylePreset,
  seed: number,
  deps: IdTimeDeps = {},
): BaseCanvasEntity {
  const d = { ...defaultDeps, ...deps };
  return BaseCanvasEntitySchema.parse({
    id: d.id(),
    layerId,
    parentId: null,
    name: 'Entity',
    visible: true,
    locked: false,
    transform: defaultTransform(),
    style: defaultStyle(),
    drawingStyle: defaultDrawingStyle(drawingPreset, seed),
  });
}

export { defaultDrawingStyle };
export type { DrawingStyleModel, TransformModel, StyleModel };
