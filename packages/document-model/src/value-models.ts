/**
 * Shared value models (entity.md §4) — Zod schemas deriving the TS types.
 * Field names match entity.md EXACTLY (agent.md handoff rule).
 */
import { z } from 'zod';
import type { EntityId } from '@bayan/shared-types';

/**
 * EntityId schema: validates then brands with the SHARED-TYPES EntityId
 * (single brand system — ERR-008; never re-brand with z.brand here).
 */
export const EntityIdSchema = z
  .string()
  .min(1)
  .transform((s): EntityId => s as EntityId);
export type ZEntityId = EntityId;

/** Finite finite-number guard: rejects NaN/Infinity (entity.md §13 invariant 6). */
export const FiniteNumber = z.number(); // Zod 4: z.number() already rejects Infinity

export const NonNegative = FiniteNumber.refine((n) => n >= 0, 'must be >= 0');

/** TransformModel (entity.md §4.1). Rotation in degrees (-180..180 or 0..360). */
export const TransformModelSchema = z.object({
  x: FiniteNumber,
  y: FiniteNumber,
  width: NonNegative,
  height: NonNegative,
  rotation: FiniteNumber,
  scaleX: FiniteNumber.refine((n) => n !== 0, 'scaleX must not be 0'),
  scaleY: FiniteNumber.refine((n) => n !== 0, 'scaleY must not be 0'),
});
export type TransformModel = z.infer<typeof TransformModelSchema>;

/** Gradient stops shared by linear/radial fills. */
export const GradientStopSchema = z.object({
  offset: FiniteNumber.refine((n) => n >= 0 && n <= 1, 'offset in [0,1]'),
  color: z.string().min(1),
});
export type GradientStop = z.infer<typeof GradientStopSchema>;

/** FillSpec: solid color, linear/radial gradient, or null (entity.md §4.2). */
export const FillSpecSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('solid'), color: z.string().min(1) }),
  z.object({
    kind: z.literal('linear'),
    startX: FiniteNumber,
    startY: FiniteNumber,
    endX: FiniteNumber,
    endY: FiniteNumber,
    stops: z.array(GradientStopSchema).min(1),
  }),
  z.object({
    kind: z.literal('radial'),
    centerX: FiniteNumber,
    centerY: FiniteNumber,
    radius: NonNegative,
    stops: z.array(GradientStopSchema).min(1),
  }),
]);
export type FillSpec = z.infer<typeof FillSpecSchema>;

export const StrokeSpecSchema = z.object({
  color: z.string().min(1),
  width: NonNegative,
  dashArray: z.array(NonNegative).optional(),
  lineCap: z.enum(['butt', 'round', 'square']),
  lineJoin: z.enum(['miter', 'round', 'bevel']),
});
export type StrokeSpec = z.infer<typeof StrokeSpecSchema>;

export const ShadowSpecSchema = z.object({
  color: z.string().min(1),
  blur: NonNegative,
  offsetX: FiniteNumber,
  offsetY: FiniteNumber,
});
export type ShadowSpec = z.infer<typeof ShadowSpecSchema>;

export const BlendModeSchema = z.enum([
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
]);
export type BlendMode = z.infer<typeof BlendModeSchema>;

/** StyleModel (entity.md §4.2). */
export const StyleModelSchema = z.object({
  fill: FillSpecSchema.nullable(),
  stroke: StrokeSpecSchema.nullable(),
  opacity: FiniteNumber.refine((n) => n >= 0 && n <= 1, 'opacity in [0,1]'),
  shadow: ShadowSpecSchema.optional(),
  blendMode: BlendModeSchema.optional(),
});
export type StyleModel = z.infer<typeof StyleModelSchema>;

export const DrawingStylePresetSchema = z.enum(['architect', 'artist', 'cartoonist']);
export type DrawingStylePreset = z.infer<typeof DrawingStylePresetSchema>;

export const RoughFillStyleSchema = z.enum(['solid', 'hachure', 'zigzag', 'cross-hatch', 'dots']);

/**
 * DrawingStyleModel (entity.md §4.3) — the non-destructive three-style engine.
 * Roughness defaults per preset: 0 architect, ~1.2 artist, ~2.4 cartoonist.
 */
export const DrawingStyleModelSchema = z.object({
  preset: DrawingStylePresetSchema,
  seed: FiniteNumber,
  roughness: NonNegative,
  bowing: FiniteNumber,
  fillStyle: RoughFillStyleSchema,
  strokeJitter: NonNegative,
});
export type DrawingStyleModel = z.infer<typeof DrawingStyleModelSchema>;

/** PathPoint (entity.md §10.11) — path node model. */
export const PathPointSchema = z
  .object({
    x: FiniteNumber,
    y: FiniteNumber,
    handleIn: z.object({ x: FiniteNumber, y: FiniteNumber }).optional(),
    handleOut: z.object({ x: FiniteNumber, y: FiniteNumber }).optional(),
    cornerMode: z.enum(['sharp', 'mirrored', 'asymmetric', 'auto']),
    pressure: FiniteNumber.optional(),
  })
  .refine(
    (p) => {
      if (p.cornerMode !== 'mirrored') return true;
      if (!p.handleIn || !p.handleOut) return true; // mirrored applies when both exist
      const lenIn = Math.hypot(p.handleIn.x, p.handleIn.y);
      const lenOut = Math.hypot(p.handleOut.x, p.handleOut.y);
      const collinear = Math.abs(p.handleIn.x * p.handleOut.x + p.handleIn.y * p.handleOut.y + lenIn * lenOut) < 1e-6;
      return collinear && Math.abs(lenIn - lenOut) < 1e-6;
    },
    'mirrored requires collinear, equal-length handles (entity.md §10.11 invariant)',
  );
export type PathPoint = z.infer<typeof PathPointSchema>;

/** AnchorBinding (entity.md §5) — connector endpoint attachment. */
export const AnchorBindingSchema = z.object({
  entityId: EntityIdSchema,
  anchor: z.enum(['top', 'right', 'bottom', 'left', 'center', 'custom']),
  offset: z.object({ nx: FiniteNumber, ny: FiniteNumber }).optional(),
});
export type AnchorBinding = z.infer<typeof AnchorBindingSchema>;

/**
 * ArrowHead — connector arrow terminator. entity.md §5 names the field but
 * leaves the shape open; this definition is the recorded contract (documented
 * in entity.md §5 note).
 */
export const ArrowHeadSchema = z.object({
  kind: z.enum(['none', 'arrow', 'triangle', 'dot', 'bar']),
  size: NonNegative.optional(),
});
export type ArrowHead = z.infer<typeof ArrowHeadSchema>;

/** Deterministic style defaults per preset (entity.md §4.3 roughness hints). */
export function defaultDrawingStyle(preset: DrawingStylePreset, seed: number): DrawingStyleModel {
  const roughness = preset === 'architect' ? 0 : preset === 'artist' ? 1.2 : 2.4;
  const fillStyle = preset === 'architect' ? ('solid' as const) : ('hachure' as const);
  const strokeJitter = preset === 'architect' ? 0 : preset === 'artist' ? 0.5 : 1;
  return { preset, seed, roughness, bowing: preset === 'architect' ? 0 : 1, fillStyle, strokeJitter };
}
