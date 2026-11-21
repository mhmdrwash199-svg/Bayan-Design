/**
 * Top-level hierarchy entities (entity.md §3) + Revision 2 document-level
 * entities (entity.md §10: SharedStyle, ColorSwatch, Snapshot, ExportPreset).
 */
import { z } from 'zod';
import { AnyCanvasEntitySchema } from './entities';
import { DrawingStylePresetSchema, EntityIdSchema, EntityIdSchema as EntityId, FiniteNumber, NonNegative } from './value-models';

export const SCHEMA_VERSION = '1.0.0';

// ---- Revision 2 document-level entities (entity.md §10) ----
// Declared first: DocumentEntitySchema references them at module init (no TDZ).

export const SharedStyleSchema = z.object({
  id: EntityIdSchema,
  name: z.string().min(1),
  kind: z.enum(['fill', 'stroke', 'text', 'effect', 'drawing-style']),
  // value matches kind; structural validation of kind<->value pairing happens
  // in validateDocument (FillSpec/StrokeSpec/Shadow/DrawingStyle per kind).
  value: z.unknown(),
});
export type SharedStyle = z.infer<typeof SharedStyleSchema>;

export const ColorSwatchSchema = z.object({
  id: EntityIdSchema,
  name: z.string().min(1),
  value: z.string().min(1),
  group: z.string().optional(),
});
export type ColorSwatch = z.infer<typeof ColorSwatchSchema>;

export const SnapshotSchema = z.object({
  id: EntityIdSchema,
  label: z.string().min(1),
  kind: z.enum(['manual', 'auto', 'pre-restore']),
  createdAt: z.string().min(1),
  scope: z.union([z.literal('document'), z.object({ pageId: EntityId })]),
  payloadRef: z.string().min(1),
  byteSize: NonNegative,
  entityCount: z.number().int().min(0),
});
export type Snapshot = z.infer<typeof SnapshotSchema>;

export const ExportTargetSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('entity'), entityId: EntityId }),
  z.object({ kind: z.literal('frame'), frameId: EntityId }),
  z.object({
    kind: z.literal('rect'),
    x: FiniteNumber,
    y: FiniteNumber,
    width: FiniteNumber,
    height: FiniteNumber,
  }),
  z.object({ kind: z.literal('page') }),
]);
export type ExportTarget = z.infer<typeof ExportTargetSchema>;

export const ExportPresetSchema = z.object({
  id: EntityIdSchema,
  name: z.string().min(1),
  target: ExportTargetSchema,
  format: z.enum(['png', 'jpg', 'webp', 'svg', 'pdf']),
  scale: FiniteNumber.refine((n) => n >= 0.1 && n <= 8, 'scale in [0.1, 8]'),
  quality: FiniteNumber.refine((n) => n >= 0 && n <= 1).optional(),
  background: z.string().optional(),
});
export type ExportPreset = z.infer<typeof ExportPresetSchema>;

// ---- Hierarchy entities (entity.md §3) ----

/** Camera (entity.md §3.3 CanvasConfig.camera; zoom 0.02–64.0). */
export const CameraSchema = z.object({
  x: FiniteNumber,
  y: FiniteNumber,
  zoom: FiniteNumber.refine((v) => v >= 0.02 && v <= 64, 'zoom in [0.02, 64]'),
});
export type CameraConfig = z.infer<typeof CameraSchema>;

/** Guide (entity.md §3.3 CanvasConfig.guides). */
export const GuideSchema = z.object({
  id: EntityIdSchema,
  axis: z.enum(['x', 'y']),
  position: FiniteNumber,
  locked: z.boolean(),
});
export type Guide = z.infer<typeof GuideSchema>;

/** CanvasConfig (entity.md §3.3). */
export const CanvasConfigSchema = z.object({
  camera: CameraSchema,
  backgroundColor: z.string().min(1),
  grid: z.object({
    enabled: z.boolean(),
    size: z.number().positive(),
    snap: z.boolean(),
    type: z.enum(['dots', 'lines']),
  }),
  rulers: z.object({
    visible: z.boolean(),
    unit: z.enum(['px', 'mm', 'cm', 'in']),
  }),
  smartGuides: z.boolean(),
  guides: z.array(GuideSchema),
});
export type CanvasConfig = z.infer<typeof CanvasConfigSchema>;

/** LayerEntity (entity.md §3.4). */
export const LayerEntitySchema = z.object({
  id: EntityIdSchema,
  name: z.string().min(1),
  visible: z.boolean(),
  locked: z.boolean(),
  opacity: FiniteNumber.refine((n) => n >= 0 && n <= 1, 'opacity in [0,1]'),
  entityOrder: z.array(EntityIdSchema),
});
export type LayerEntity = z.infer<typeof LayerEntitySchema>;

/**
 * PageEntity (entity.md §3.3) — canvas + layers + flat normalized entity map.
 * `layers` holds the LayerEntity objects referenced by `layerOrder`
 * (entity.md ER: Page ||--|{ Layer); normalized for O(1) lookup like entities.
 */
export const PageEntitySchema = z.object({
  id: EntityIdSchema,
  name: z.string().min(1),
  canvas: CanvasConfigSchema,
  layerOrder: z.array(EntityIdSchema),
  layers: z.record(EntityIdSchema, LayerEntitySchema),
  entities: z.record(EntityIdSchema, AnyCanvasEntitySchema),
});
export type PageEntity = z.infer<typeof PageEntitySchema>;

/** DocumentEntity (entity.md §3.2). */
export const DocumentEntitySchema = z.object({
  id: EntityIdSchema,
  activePageId: EntityIdSchema,
  pageOrder: z.array(EntityIdSchema),
  defaultDrawingStyle: DrawingStylePresetSchema,
  metadata: z
    .object({
      author: z.string().optional(),
      tags: z.array(z.string()).optional(),
    })
    .optional(),
  // Revision 2 additions (entity.md §10): document-level definitions.
  swatches: z.array(ColorSwatchSchema).default([]),
  sharedStyles: z.array(SharedStyleSchema).default([]),
  exportPresets: z.array(ExportPresetSchema).default([]),
});
export type DocumentEntity = z.infer<typeof DocumentEntitySchema>;

/** AssetEntity (entity.md §6). */
export const AssetEntitySchema = z.object({
  id: EntityIdSchema,
  kind: z.enum(['image', 'pdf', 'xlsx', 'svg', 'font']),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  byteSize: NonNegative,
  sha256: z.string().length(64),
  // Relative path inside .bayan; validated against traversal in file-engine (ERR-013).
  storagePath: z.string().min(1),
});
export type AssetEntity = z.infer<typeof AssetEntitySchema>;

/** ProjectEntity — manifest root (entity.md §3.1). */
export const ProjectEntitySchema = z.object({
  schemaVersion: z.string().regex(/^\d+\.\d+\.\d+$/, 'SemVer'),
  id: EntityIdSchema,
  name: z.string().min(1),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  appVersion: z.string().min(1),
  documentId: EntityIdSchema,
  assets: z.record(EntityIdSchema, AssetEntitySchema),
  thumbnailAssetId: EntityIdSchema.nullable().optional(),
});
export type ProjectEntity = z.infer<typeof ProjectEntitySchema>;
