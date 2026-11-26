/** Builders for text, table and frame entities created from the toolbar. */
import { defaultTransform, FrameEntitySchema, TableEntitySchema, TextEntitySchema } from '@bayan/document-model';
import type { AnyCanvasEntity, newEntityBase } from '@bayan/document-model';
import type { ActiveDrawDefaults, ToolDragGeometry } from './doc-draw-defaults';
import { buildBaseStyle, buildDrawingStyle, resolvedStrokeColor } from './doc-store-style-build';
import { TEXT_PRESETS, textDefaultsFor } from './doc-store-text';

function buildTableFromDrag(rect: ToolDragGeometry, base: ReturnType<typeof newEntityBase>, defaults: ActiveDrawDefaults): AnyCanvasEntity {
  const cols = 3;
  const rows = 3;
  const width = Math.max(360, rect.width);
  const height = Math.max(108, rect.height);
  const cells: Record<string, { value: string; align: 'start' | 'center' | 'end' }> = {};
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells[`${r}:${c}`] = { value: r === 0 ? `Col ${c + 1}` : '', align: 'start' };
    }
  }
  return TableEntitySchema.parse({
    ...base,
    name: 'Table',
    type: 'table',
    rows,
    columns: cols,
    colWidths: Array.from({ length: cols }, () => Math.round(width / cols)),
    rowHeights: Array.from({ length: rows }, () => Math.round(height / rows)),
    cells,
    style: buildBaseStyle(defaults),
    drawingStyle: buildDrawingStyle(defaults.drawingPreset, defaults.fillStyle, base.drawingStyle.seed),
    transform: { ...defaultTransform(), x: rect.x, y: rect.y, width, height },
  });
}

/** Text presets, tables and frames share the toolbar drag-creation path. */
export function buildTextOrFrame(
  tool: string,
  rect: ToolDragGeometry,
  base: ReturnType<typeof newEntityBase>,
  defaults: ActiveDrawDefaults,
): AnyCanvasEntity | null {
  const style = buildBaseStyle(defaults);
  const drawingStyle = buildDrawingStyle(defaults.drawingPreset, defaults.fillStyle, base.drawingStyle.seed);
  const preset = TEXT_PRESETS[tool];
  if (preset) {
    const typography = textDefaultsFor(tool, defaults.textDefaults);
    return TextEntitySchema.parse({
      ...base,
      name: preset.name,
      type: 'text',
      variant: preset.variant,
      content: preset.content,
      fontFamily: typography.fontFamily,
      fontSize: typography.fontSize,
      fontWeight: typography.fontWeight,
      lineHeight: 1.4,
      textAlign: typography.textAlign,
      direction: 'auto',
      style: { ...style, fill: { kind: 'solid', color: resolvedStrokeColor(defaults.strokeColor) } },
      drawingStyle,
      transform: {
        ...defaultTransform(),
        x: rect.x,
        y: rect.y,
        width: Math.max(140, rect.width),
        // the box must fit at least one line of the chosen font size
        height: Math.max(Math.round(typography.fontSize * 1.8), rect.height),
      },
    });
  }
  if (tool === 'table') return buildTableFromDrag(rect, base, defaults);
  if (tool === 'frame') {
    return FrameEntitySchema.parse({
      ...base,
      name: 'Frame',
      type: 'frame',
      title: 'Frame',
      clipContent: false,
      childIds: [],
      style,
      drawingStyle,
      transform: { ...defaultTransform(), x: rect.x, y: rect.y, width: Math.max(200, rect.width), height: Math.max(150, rect.height) },
    });
  }
  return null;
}
