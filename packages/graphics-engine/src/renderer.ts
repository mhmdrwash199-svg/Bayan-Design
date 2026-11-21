/**
 * Fabric.js v6 adapter (ADR-002/ADR-006): the ONLY file that instantiates
 * Fabric objects. Maps document entities via entity-mapping + style-renderer;
 * never stores Fabric objects in the document (ERR-001).
 */
import { Canvas as FabricCanvas, Rect, Circle, Ellipse, Triangle, Polygon, Line, Path, Text, Shadow as FabricShadow } from 'fabric';
import type { FabricObject } from 'fabric';
import type { AnyCanvasEntity } from '@bayan/document-model';
import type { Camera } from '@bayan/shared-types';
import { worldToScreen, type Viewport } from '@bayan/canvas-controller';
import type { IRendererAdapter, RenderDiff, RenderTarget } from './types';
import {
  paintOptions,
  fabricClassForShape,
  rectRadius,
  polygonPoints,
  textOptions,
  connectorEndpoints,
  isDrawableEntity,
} from './entity-mapping';
import { StyleRenderer } from './style-renderer';
import { needsRebuild } from './render-diff';
import type { RenderOp } from './types';

type SceneObject = FabricObject;

export function createFabricRenderer(): IRendererAdapter {
  let canvas: FabricCanvas | null = null;
  let viewport: Viewport = { width: 0, height: 0 };
  const objects = new Map<string, SceneObject>();
  const styleRenderer = new StyleRenderer();
  let camera: Camera = { x: 0, y: 0, zoom: 1 };

  function toFabricObject(entity: AnyCanvasEntity): SceneObject | null {
    if (!isDrawableEntity(entity)) return null; // image/pdf/table render in P4 pipelines
    const paint = paintOptions(entity);
    const common = {
      ...paint,
      selectable: false,
      evented: false,
      shadow: paint.shadow
        ? new FabricShadow({ color: paint.shadow.color, blur: paint.shadow.blur, offsetX: paint.shadow.offsetX, offsetY: paint.shadow.offsetY })
        : undefined,
    };

    if (entity.type === 'shape') {
      const cls = fabricClassForShape(entity);
      switch (cls) {
        case 'Rect':
          return new Rect({ ...common, rx: rectRadius(entity), ry: rectRadius(entity) });
        case 'Circle':
          return new Circle({ ...common, radius: Math.min(paint.width, paint.height) / 2 });
        case 'Ellipse':
          return new Ellipse({ ...common, rx: paint.width / 2, ry: paint.height / 2 });
        case 'Triangle':
          return new Triangle(common);
        case 'Polygon': {
          const pts = polygonPoints(entity).map((p) => ({ x: p.x * paint.width, y: p.y * paint.height }));
          return new Polygon(pts, common);
        }
        case 'Line':
          return new Line([0, 0, paint.width, paint.height], common);
        case 'Path':
          return entity.customPathData ? new Path(entity.customPathData, common) : new Rect(common);
      }
    }

    if (entity.type === 'text') {
      const t = textOptions(entity);
      return new Text(t.text, {
        left: paint.left,
        top: paint.top,
        fontFamily: t.fontFamily,
        fontSize: t.fontSize,
        fontWeight: t.fontWeight,
        lineHeight: t.lineHeight,
        textAlign: t.textAlign,
        direction: t.direction,
        fill: t.fill,
        opacity: paint.opacity,
        angle: paint.angle,
      });
    }

    if (entity.type === 'connector') {
      const e = connectorEndpoints(entity);
      const points = [e.x1, e.y1, e.x2, e.y2];
      return new Line(points as [number, number, number, number], {
        ...common,
        left: Math.min(e.x1, e.x2),
        top: Math.min(e.y1, e.y2),
      });
    }

    if (entity.type === 'frame') {
      return new Rect({ ...common, fill: entity.backgroundColor ?? null, strokeDashArray: [4, 4] });
    }

    // path entities: clean polyline until Rough integration lands with tools (P3.4)
    if (entity.type === 'path') {
      const pts = entity.points.map((p) => ({ x: p.x, y: p.y }));
      const linePts = pts.slice(0, 2).map((p) => [p.x, p.y]).flat() as number[];
      return new Line(linePts.length >= 4 ? (linePts as [number, number, number, number]) : [0, 0, paint.width, paint.height], common);
    }

    return null;
  }

  function applyOp(op: RenderOp): void {
    if (!canvas) return;
    if (op.kind === 'remove') {
      const obj = objects.get(op.entityId);
      if (obj) {
        canvas.remove(obj);
        objects.delete(op.entityId);
      }
      return;
    }
    const existing = objects.get(op.entityId);
    if (op.kind === 'add' || (op.kind === 'update' && needsRebuild(op.changed))) {
      if (existing) {
        canvas.remove(existing);
        objects.delete(op.entityId);
      }
      const next = toFabricObject(op.entity);
      if (next) {
        objects.set(op.entityId, next);
        canvas.add(next);
      }
      return;
    }
    if (op.kind === 'update' && existing) {
      const paint = paintOptions(op.entity);
      existing.set({ ...paint });
      existing.setCoords();
    }
  }

  return {
    mount(target: RenderTarget): void {
      viewport = { width: target.width, height: target.height };
      canvas = new FabricCanvas(target.canvas, {
        width: target.width,
        height: target.height,
        backgroundColor: 'transparent',
        selection: false,
        preserveObjectStacking: true,
        enableRetinaScaling: true,
      });
      this.setCamera(camera);
    },

    applyDiff(diff: RenderDiff): void {
      for (const op of diff.ops) applyOp(op);
      canvas?.requestRenderAll();
    },

    setCamera(next: Camera): void {
      camera = next;
      if (!canvas) return;
      const topLeft = worldToScreen({ x: 0, y: 0 } as never, camera, viewport);
      canvas.viewportTransform = [
        camera.zoom,
        0,
        0,
        camera.zoom,
        topLeft.x,
        topLeft.y,
      ];
      canvas.requestRenderAll();
    },

    dispose(): void {
      styleRenderer.clearCache();
      objects.clear();
      void canvas?.dispose();
      canvas = null;
    },
  };

  // NOTE: entity param kept for the style path used by P3.4 Rough integration.
  void styleRenderer;
}

/** Exported for tests: type-level guarantee that entities map without fabric leaks. */
export type { AnyCanvasEntity };
