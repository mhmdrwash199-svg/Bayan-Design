/** Live draw defaults shared by the toolbar, inspector and entity builders. */
import type { DrawingStylePreset } from '@bayan/document-model';

/** Typography for text-family tools, editable before anything is drawn. */
export interface TextDefaults {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  textAlign: 'start' | 'center' | 'end';
}

/** Per-tool overrides; omitted values fall back to that tool's preset. */
export type TextDefaultsOverrides = Record<string, Partial<TextDefaults>>;

export interface ActiveDrawDefaults {
  strokeColor: string;
  fillColor: string | null;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  fillStyle: 'solid' | 'hachure' | 'cross-hatch';
  edges: 'sharp' | 'rounded';
  /** Corner radius for the next rectangle/square (0 = sharp). */
  cornerRadius: number;
  /** Side/point count for the next polygon or star. */
  shapeSides: number;
  /** Star inner-radius ratio (0.2 = sharp spikes, 0.9 = round). */
  starInnerRadius: number;
  opacity: number;
  drawingPreset: DrawingStylePreset;
  /** Typography overrides keyed by text tool id. */
  textDefaults: TextDefaultsOverrides;
}

export interface ToolDragGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
}
