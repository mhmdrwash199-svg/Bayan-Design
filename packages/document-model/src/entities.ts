/**
 * Canvas entity types (entity.md §5) — BaseCanvasEntity + discriminated union.
 */
import { z } from 'zod';
import {
  AnchorBindingSchema,
  ArrowHeadSchema,
  DrawingStyleModelSchema,
  EntityIdSchema,
  FiniteNumber,
  PathPointSchema,
  StyleModelSchema,
  TransformModelSchema,
} from './value-models';

export const BaseCanvasEntitySchema = z.object({
  id: EntityIdSchema,
  layerId: EntityIdSchema,
  parentId: EntityIdSchema.nullable(),
  name: z.string().min(1),
  visible: z.boolean(),
  locked: z.boolean(),
  transform: TransformModelSchema,
  style: StyleModelSchema,
  drawingStyle: DrawingStyleModelSchema,
  zIndex: z.number().int().optional(),
  // entity.md §10.1: optional shared-style references, keyed by style kind.
  // (Explicit optional fields — z.record with an enum key would require ALL keys.)
  styleRefs: z
    .object({
      fill: EntityIdSchema.optional(),
      stroke: EntityIdSchema.optional(),
      text: EntityIdSchema.optional(),
      effect: EntityIdSchema.optional(),
      'drawing-style': EntityIdSchema.optional(),
    })
    .optional(),
});
export type BaseCanvasEntity = z.infer<typeof BaseCanvasEntitySchema>;

export const ShapeKindSchema = z.enum([
  'rect',
  'rounded-rect',
  'square',
  'circle',
  'ellipse',
  'triangle',
  'polygon',
  'star',
  'diamond',
  'line',
  'custom',
  'parallelogram',
  'trapezoid',
  'cross',
  'chevron',
  'block-arrow',
  'speech-bubble',
  // Diagram shapes for flowcharts, planning and teaching boards.
  'document',
  'database',
  'cloud',
]);

export const ShapeEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('shape'),
  shapeKind: ShapeKindSchema,
  cornerRadius: z.number().nonnegative().optional(),
  sides: z.number().int().min(3).optional(),
  innerRadiusRatio: z.number().min(0).max(1).optional(),
  customPathData: z.string().optional(),
});
export type ShapeEntity = z.infer<typeof ShapeEntitySchema>;

export const PathEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('path'),
  tool: z.enum(['pen', 'pencil', 'freehand', 'brush', 'highlighter']),
  points: z.array(PathPointSchema).min(1),
  closed: z.boolean(),
  smoothing: z.number().min(0).max(1),
});
export type PathEntity = z.infer<typeof PathEntitySchema>;

export const TextEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('text'),
  variant: z.enum(['text', 'sticky-note', 'callout', 'comment', 'label']),
  content: z.string(),
  fontFamily: z.string().min(1),
  fontSize: z.number().positive(),
  fontWeight: z.number().int().min(100).max(1000),
  lineHeight: z.number().positive(),
  textAlign: z.enum(['start', 'center', 'end', 'justify']),
  direction: z.enum(['auto', 'ltr', 'rtl']),
  noteColor: z.string().optional(),
  calloutTarget: z.object({ x: FiniteNumber, y: FiniteNumber }).optional(),
});
export type TextEntity = z.infer<typeof TextEntitySchema>;

export const ImageEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('image'),
  assetId: EntityIdSchema,
  naturalWidth: z.number().nonnegative(),
  naturalHeight: z.number().nonnegative(),
  cropRect: z
    .object({
      x: z.number().nonnegative(),
      y: z.number().nonnegative(),
      width: z.number().nonnegative(),
      height: z.number().nonnegative(),
    })
    .optional(),
});
export type ImageEntity = z.infer<typeof ImageEntitySchema>;

export const PdfPageEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('pdf-page'),
  assetId: EntityIdSchema,
  pageNumber: z.number().int().min(1),
  sourceWidth: z.number().nonnegative(),
  sourceHeight: z.number().nonnegative(),
  renderDpiHint: z.number().positive(),
  annotationsLocked: z.boolean().optional(),
});
export type PdfPageEntity = z.infer<typeof PdfPageEntitySchema>;

export type CellValue = string | number | boolean | null;

export const SpreadsheetEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('spreadsheet'),
  assetId: EntityIdSchema.nullable(),
  sheetName: z.string().min(1),
  range: z.string().min(1),
  headers: z.array(z.string()),
  rows: z.array(z.array(z.union([z.string(), z.number(), z.boolean(), z.null()]))),
  convertedTableId: EntityIdSchema.nullable().optional(),
});
export type SpreadsheetEntity = z.infer<typeof SpreadsheetEntitySchema>;

export const TableCellSchema = z.object({
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  align: z.enum(['start', 'center', 'end']),
  bg: z.string().optional(),
  textColor: z.string().optional(),
});
export type TableCell = z.infer<typeof TableCellSchema>;

export const TableEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('table'),
  rows: z.number().int().min(0),
  columns: z.number().int().min(0),
  colWidths: z.array(z.number().nonnegative()),
  rowHeights: z.array(z.number().nonnegative()),
  cells: z.record(z.string().regex(/^\d+:\d+$/), TableCellSchema),
});
export type TableEntity = z.infer<typeof TableEntitySchema>;

export const ConnectorKindSchema = z.enum([
  'straight',
  'curved',
  'double-arrow',
  'elbow',
  'orthogonal',
  'flowchart',
  'relationship',
  // One trunk that forks into two arrow heads (teaching diagrams).
  'branch',
]);

export const ConnectorEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('connector'),
  connectorKind: ConnectorKindSchema,
  startPoint: z.object({ x: FiniteNumber, y: FiniteNumber }),
  endPoint: z.object({ x: FiniteNumber, y: FiniteNumber }),
  startBinding: AnchorBindingSchema.nullable(),
  endBinding: AnchorBindingSchema.nullable(),
  waypoints: z.array(z.object({ x: FiniteNumber, y: FiniteNumber })),
  startArrow: ArrowHeadSchema,
  endArrow: ArrowHeadSchema,
  label: z.string().optional(),
});
export type ConnectorEntity = z.infer<typeof ConnectorEntitySchema>;

export const GroupEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('group'),
  childIds: z.array(EntityIdSchema),
});
export type GroupEntity = z.infer<typeof GroupEntitySchema>;

export const FrameEntitySchema = BaseCanvasEntitySchema.extend({
  type: z.literal('frame'),
  title: z.string().min(1),
  clipContent: z.boolean(),
  childIds: z.array(EntityIdSchema),
  backgroundColor: z.string().optional(),
});
export type FrameEntity = z.infer<typeof FrameEntitySchema>;

/** Discriminated union of every canvas entity (entity.md §5). */
export const AnyCanvasEntitySchema = z.discriminatedUnion('type', [
  ShapeEntitySchema,
  PathEntitySchema,
  TextEntitySchema,
  ImageEntitySchema,
  PdfPageEntitySchema,
  SpreadsheetEntitySchema,
  TableEntitySchema,
  ConnectorEntitySchema,
  GroupEntitySchema,
  FrameEntitySchema,
]);
export type AnyCanvasEntity = z.infer<typeof AnyCanvasEntitySchema>;

export type CanvasEntityType = AnyCanvasEntity['type'];
