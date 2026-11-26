/**
 * Stroke preview shape and selection: the preview always carries the exact
 * committed tool style, so what the user sees equals what pointer-up creates.
 */
import type { WorldPoint } from '@bayan/shared-types';
import type { FreehandTool } from '../../stores/path-style';
import type { PenDraftPreview } from './use-pen-draft';

/** Live stroke preview carrying the real tool style so size/colour match. */
export interface StrokeDraft {
  tool: FreehandTool;
  points: WorldPoint[];
  /** Pen-only: clicked vertices (the last preview point is the cursor). */
  vertices?: WorldPoint[];
  style: { color: string; width: number; opacity: number };
}

const INK_TOOLS = new Set(['pencil', 'freehand', 'brush', 'highlighter']);

export function previewToolFor(activeTool: string, penActive: boolean): FreehandTool {
  if (penActive) return 'pen';
  return INK_TOOLS.has(activeTool) ? (activeTool as FreehandTool) : 'freehand';
}

export function strokePreviewFor(
  penPreview: PenDraftPreview | null,
  freehandPreview: WorldPoint[] | null,
  activeTool: string,
  style: StrokeDraft['style'],
): StrokeDraft | null {
  if (penPreview) {
    return {
      tool: 'pen',
      points: penPreview.hover ? [...penPreview.points, penPreview.hover] : penPreview.points,
      vertices: penPreview.points,
      style,
    };
  }
  if (freehandPreview && INK_TOOLS.has(activeTool)) return { tool: activeTool as FreehandTool, points: freehandPreview, style };
  return null;
}
