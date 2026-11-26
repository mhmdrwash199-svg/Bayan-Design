/**
 * Per-tool marks for freehand drawing: every tool writes a visibly different
 * stroke (thin pen, dry pencil, smooth ink, soft brush, translucent marker)
 * from the user's chosen colour, width and opacity.
 */
import { defaultStyle } from '@bayan/document-model';
import type { AnyCanvasEntity } from '@bayan/document-model';

export type FreehandTool = 'pen' | 'pencil' | 'freehand' | 'brush' | 'highlighter';

export interface PathDrawStyle {
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
}

const TOOL_STYLE: Record<FreehandTool, { scale: number; opacity?: number }> = {
  pen: { scale: 1 },
  pencil: { scale: 0.7, opacity: 0.9 },
  freehand: { scale: 1.1 },
  brush: { scale: 2.4 },
  highlighter: { scale: 3.2, opacity: 0.35 },
};

export const PATH_SMOOTHING: Record<FreehandTool, number> = {
  pen: 0,
  pencil: 0.15,
  freehand: 0.55,
  brush: 0.45,
  highlighter: 0.4,
};

export const PATH_NAMES: Record<FreehandTool, string> = {
  pen: 'Pen path',
  pencil: 'Pencil line',
  freehand: 'Ink line',
  brush: 'Brush stroke',
  highlighter: 'Highlighter',
};

/** Base style with the tool's stroke width/opacity applied. */
export function pathStyleFor(
  baseStyle: AnyCanvasEntity['style'],
  tool: FreehandTool,
  defaults: PathDrawStyle,
): AnyCanvasEntity['style'] {
  const spec = TOOL_STYLE[tool];
  const opacity = Math.min(defaults.opacity, spec.opacity ?? 1);
  const stroke = baseStyle.stroke;
  if (!stroke) return { ...baseStyle, opacity };
  return {
    ...baseStyle,
    stroke: {
      ...stroke,
      color: defaults.strokeColor || stroke.color,
      width: Math.max(0.75, defaults.strokeWidth * spec.scale),
    },
    opacity,
  };
}

/** Final on-canvas stroke values for the live preview (must match pathStyleFor). */
export function pathPreviewStyle(
  tool: FreehandTool,
  defaults: PathDrawStyle,
): { color: string; width: number; opacity: number } {
  const base = defaultStyle();
  const style = pathStyleFor(base, tool, defaults);
  return {
    color: style.stroke?.color ?? base.stroke?.color ?? '',
    width: style.stroke?.width ?? 1,
    opacity: style.opacity,
  };
}
