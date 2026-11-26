/**
 * Fabric.js v6 adapter (ADR-002/ADR-006): scene lifecycle + diffs.
 * Object construction lives in fabric-objects.ts; this file owns the canvas
 * binding, camera sync, and disposal (ERR-016).
 */
import { Canvas as FabricCanvas } from 'fabric';
import type { FabricObject } from 'fabric';
import type { Camera } from '@bayan/shared-types';
import { worldToScreen } from '@bayan/canvas-controller';
import type { Viewport } from '@bayan/canvas-controller';
import type { BitmapExportOptions, BitmapExportResult, IRendererAdapter, RenderDiff, RenderOp, RenderTarget } from './types';
import { toFabricObjects } from './fabric-objects';
import { needsRebuild } from './render-diff';
import { exportSceneBitmap } from './bitmap-export';

type Scene = { canvas: FabricCanvas; viewport: Viewport };

function removeById(canvas: FabricCanvas, objects: Map<string, FabricObject[]>, entityId: string): void {
  const existing = objects.get(entityId);
  if (existing && existing.length > 0) {
    canvas.remove(...existing);
    objects.delete(entityId);
  }
}

function rebuild(canvas: FabricCanvas, objects: Map<string, FabricObject[]>, op: RenderOp): void {
  removeById(canvas, objects, op.entityId);
  if (op.kind === 'remove') return;
  const next = toFabricObjects(op.entity);
  if (next.length > 0) {
    objects.set(op.entityId, next);
    canvas.add(...next);
  }
}

function applyOp(canvas: FabricCanvas, objects: Map<string, FabricObject[]>, op: RenderOp): void {
  if (op.kind === 'remove' || op.kind === 'add') {
    rebuild(canvas, objects, op);
    return;
  }
  const existing = objects.get(op.entityId);
  if (!existing || existing.length !== 1 || needsRebuild(op.changed)) {
    rebuild(canvas, objects, op);
    return;
  }
  const single = existing[0];
  if (!single) return;
  const t = op.entity.transform;
  single.set({ left: t.x, top: t.y, angle: t.rotation, visible: op.entity.visible, opacity: op.entity.style.opacity });
  single.setCoords();
}

function syncTransform(canvas: FabricCanvas, camera: Camera, viewport: Viewport): void {
  const origin = worldToScreen({ x: 0, y: 0 } as never, camera, viewport);
  canvas.viewportTransform = [camera.zoom, 0, 0, camera.zoom, origin.x, origin.y];
  canvas.requestRenderAll();
}

export function createFabricRenderer(): IRendererAdapter {
  let scene: Scene | null = null;
  let camera: Camera = { x: 0, y: 0, zoom: 1 };
  const objects = new Map<string, FabricObject[]>();

  return {
    mount(target: RenderTarget): void {
      const viewport = { width: target.width, height: target.height };
      const canvas = new FabricCanvas(target.canvas, {
        width: target.width,
        height: target.height,
        backgroundColor: 'transparent',
        selection: false,
        preserveObjectStacking: true,
        enableRetinaScaling: true,
      });
      scene = { canvas, viewport };
      syncTransform(canvas, camera, viewport);
    },
    applyDiff(diff: RenderDiff): void {
      if (!scene) return;
      for (const op of diff.ops) applyOp(scene.canvas, objects, op);
      scene.canvas.requestRenderAll();
    },
    setCamera(next: Camera): void {
      camera = next;
      if (scene) syncTransform(scene.canvas, camera, scene.viewport);
    },
    async exportBitmap(options: BitmapExportOptions): Promise<BitmapExportResult> {
      if (!scene) throw new Error('Canvas is not ready for export');
      return exportSceneBitmap(scene.canvas, options);
    },
    dispose(): void {
      objects.clear();
      if (scene) void scene.canvas.dispose();
      scene = null;
    },
  };
}
