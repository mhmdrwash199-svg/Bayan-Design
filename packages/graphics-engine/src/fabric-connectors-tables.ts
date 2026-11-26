/**
 * Fabric builders for ConnectorEntity and TableEntity (split from fabric-objects.ts
 * for the 300-line file limit, project.md §9.4).
 */
import { Rect, Circle, Triangle, Line, Path, Polyline, FabricText, Shadow as FabricShadow } from 'fabric';
import type { FabricObject } from 'fabric';
import { branchAltEnd, branchFork } from '@bayan/document-model';
import type { AnyCanvasEntity, ConnectorEntity, TableEntity } from '@bayan/document-model';
import { paintOptions } from './entity-mapping';
import { isArchitectClean } from './style-renderer';
import type { StyleRenderer } from './style-renderer';

export function commonPaint(entity: AnyCanvasEntity): Record<string, unknown> {
  const paint = paintOptions(entity);
  return {
    ...paint,
    selectable: false,
    evented: false,
    shadow: paint.shadow
      ? new FabricShadow({ color: paint.shadow.color, blur: paint.shadow.blur, offsetX: paint.shadow.offsetX, offsetY: paint.shadow.offsetY })
      : undefined,
  };
}

/** Convert rough OpSets to an SVG path d-string (vector, never rasterized). */
export function drawableOpsToSvgPath(
  sets: Array<{ type: string; ops: Array<{ op: string; data: number[] }> }>,
  filterType: 'path' | 'fillSketch' = 'path',
): string {
  const parts: string[] = [];
  for (const set of sets) {
    if (set.type !== filterType) continue;
    const segments: string[] = [];
    for (const op of set.ops) {
      const segment = opToSegment(op);
      if (segment !== '') segments.push(segment);
    }
    if (segments.length > 0) parts.push(segments.join(' '));
  }
  return parts.join(' ');
}

function opToSegment(op: { op: string; data: number[] }): string {
  if (op.op === 'move') {
    const [x, y] = op.data as unknown as [number, number];
    return `M${x} ${y}`;
  }
  if (op.op === 'lineTo') {
    const [x, y] = op.data as unknown as [number, number];
    return `L${x} ${y}`;
  }
  if (op.op !== 'bcurveTo') return '';
  const [x1, y1, x2, y2, x, y] = op.data as unknown as [number, number, number, number, number, number];
  return `C${x1} ${y1} ${x2} ${y2} ${x} ${y}`;
}

function connectorWaypoints(entity: ConnectorEntity): Array<{ x: number; y: number }> {
  const s = entity.startPoint;
  const e = entity.endPoint;
  if (entity.connectorKind === 'elbow') return [s, { x: e.x, y: s.y }, e];
  if (entity.connectorKind === 'orthogonal' || entity.connectorKind === 'flowchart') {
    const midX = (s.x + e.x) / 2;
    return [s, { x: midX, y: s.y }, { x: midX, y: e.y }, e];
  }
  return [s, e];
}

function buildArrowMarker(
  kind: ConnectorEntity['endArrow']['kind'],
  at: { x: number; y: number },
  from: { x: number; y: number },
  color: string,
  opacity: number,
): FabricObject | null {
  if (kind === 'none') return null;
  if (kind === 'dot') {
    return new Circle({ left: at.x, top: at.y, radius: 5, originX: 'center', originY: 'center', fill: color, opacity, selectable: false, evented: false });
  }
  const angleDeg = (Math.atan2(at.y - from.y, at.x - from.x) * 180) / Math.PI + 90;
  if (kind === 'bar') {
    return new Rect({ left: at.x, top: at.y, width: 14, height: 3, angle: angleDeg, originX: 'center', originY: 'center', fill: color, opacity, selectable: false, evented: false });
  }
  return new Triangle({ left: at.x, top: at.y, width: 13, height: 15, angle: angleDeg, originX: 'center', originY: 'center', fill: color, opacity, selectable: false, evented: false });
}

function buildCurvedConnector(entity: ConnectorEntity, common: Record<string, unknown>, strokeColor: string): FabricObject[] {
  const s = entity.startPoint;
  const e = entity.endPoint;
  const dx = e.x - s.x;
  const dy = e.y - s.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const offset = Math.min(80, len * 0.28);
  const cx = (s.x + e.x) / 2 - (dy / len) * offset;
  const cy = (s.y + e.y) / 2 + (dx / len) * offset;
  const d = `M ${s.x} ${s.y} Q ${cx} ${cy} ${e.x} ${e.y}`;
  const items: FabricObject[] = [new Path(d, { ...common, left: undefined, top: undefined, fill: undefined })];
  const startHead = buildArrowMarker(entity.startArrow.kind, s, { x: cx, y: cy }, strokeColor, entity.style.opacity);
  const endHead = buildArrowMarker(entity.endArrow.kind, e, { x: cx, y: cy }, strokeColor, entity.style.opacity);
  if (startHead) items.push(startHead);
  if (endHead) items.push(endHead);
  return items;
}

/** Branch arrow: one trunk that forks into two arms, each ending in a head. */
function buildBranchConnector(entity: ConnectorEntity, common: Record<string, unknown>, strokeColor: string): FabricObject[] {
  const s = entity.startPoint;
  const e = entity.endPoint;
  const fork = branchFork(s, e);
  const alt = entity.waypoints[0] ?? branchAltEnd(s, e);
  const items: FabricObject[] = [
    new Polyline([s, fork, e], { ...common, fill: undefined }),
    new Polyline([fork, alt], { ...common, fill: undefined }),
  ];
  const heads = [
    buildArrowMarker(entity.endArrow.kind, e, fork, strokeColor, entity.style.opacity),
    buildArrowMarker(entity.endArrow.kind, alt, fork, strokeColor, entity.style.opacity),
    buildArrowMarker(entity.startArrow.kind, s, fork, strokeColor, entity.style.opacity),
  ];
  for (const head of heads) if (head) items.push(head);
  return items;
}

/** Connector -> Straight, Curved, Double-Arrow, Elbow, Orthogonal, Flowchart, Relationship or Branch vector path + markers. */
export function buildConnector(entity: ConnectorEntity, styleRenderer: StyleRenderer): FabricObject[] {
  const common = commonPaint(entity);
  const strokeColor = (common.stroke as string | null) ?? '#C58A57';
  if (entity.connectorKind === 'curved') return buildCurvedConnector(entity, common, strokeColor);
  if (entity.connectorKind === 'branch') return buildBranchConnector(entity, common, strokeColor);

  const s = entity.startPoint;
  const e = entity.endPoint;
  const pts = connectorWaypoints(entity);
  const items: FabricObject[] = [];
  if (!isArchitectClean(entity)) {
    const drawable = styleRenderer.drawableForPath(entity, pts, false);
    const d = drawableOpsToSvgPath(drawable.sets, 'path');
    items.push(new Path(d, { ...common, left: undefined, top: undefined, fill: undefined }));
  } else {
    items.push(new Polyline(pts, { ...common, fill: undefined }));
  }

  const startHead = buildArrowMarker(entity.startArrow.kind, s, pts[1] ?? e, strokeColor, entity.style.opacity);
  const endHead = buildArrowMarker(entity.endArrow.kind, e, pts[pts.length - 2] ?? s, strokeColor, entity.style.opacity);
  if (startHead) items.push(startHead);
  if (endHead) items.push(endHead);
  return items;
}

function buildTableRowCells(entity: TableEntity, rowIdx: number, left: number, y: number, stroke: string): FabricObject[] {
  const items: FabricObject[] = [];
  let x = left;
  for (let c = 0; c < entity.columns; c++) {
    const cw = entity.colWidths[c] ?? 120;
    const rawVal = entity.cells[`${rowIdx}:${c}`]?.value;
    const val = rawVal !== undefined && rawVal !== null ? String(rawVal) : '';
    if (val) {
      items.push(
        new FabricText(val, {
          left: x + 8,
          top: y + 7,
          fontSize: 13,
          fontWeight: rowIdx === 0 ? '600' : '400',
          fill: stroke,
          selectable: false,
          evented: false,
        }),
      );
    }
    x += cw;
  }
  return items;
}

/** Table entity -> vector grid + text cells (P4.4 Excel import / Table tool). */
export function buildTable(entity: TableEntity): FabricObject[] {
  const paint = paintOptions(entity);
  const stroke = paint.stroke ?? '#8A9096';
  const items: FabricObject[] = [
    new Rect({
      left: paint.left,
      top: paint.top,
      width: paint.width,
      height: paint.height,
      fill: paint.fill ?? 'transparent',
      stroke,
      strokeWidth: Math.max(1, paint.strokeWidth),
      selectable: false,
      evented: false,
    }),
  ];
  let y = paint.top;
  for (let r = 0; r < entity.rows; r++) {
    if (r > 0) {
      items.push(new Line([paint.left, y, paint.left + paint.width, y], { stroke, strokeWidth: 1, selectable: false, evented: false }));
    }
    items.push(...buildTableRowCells(entity, r, paint.left, y, stroke));
    y += entity.rowHeights[r] ?? 32;
  }
  let x = paint.left;
  for (let c = 0; c < entity.columns; c++) {
    if (c > 0) {
      items.push(new Line([x, paint.top, x, paint.top + paint.height], { stroke, strokeWidth: 1, selectable: false, evented: false }));
    }
    x += entity.colWidths[c] ?? 120;
  }
  return items;
}
