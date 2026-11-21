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
import type { IRendererAdapter, RenderDiff, RenderOp, RenderTarget } from './types';
import { toFabricObject } from './fabric-objects';
import { needsRebuild } from './render-diff';

type Scene = { canvas: FabricCanvas; viewport: Viewport };

function removeById(canvas: FabricCanvas, objects: Map<string, FabricObject>, entityId: string): void {
  const obj = objects.get(entityId);
  if (obj) {
    canvas.remove(obj);
    objects.delete(entityId);
  }
}

function rebuild(canvas: FabricCanvas, objects: Map<string, FabricObject>, op: RenderOp): void {
  removeById(canvas, objects, op.entityId);
  if (op.kind === 'remove') return;
  const next = toFabricObject(op.entity);
  if (next) {
    objects.set(op.entityId, next);
    canvas.add(next);
  }
}

function applyOp(canvas: FabricCanvas, objects: Map<string, FabricObject>, op: RenderOp): void {
  if (op.kind === 'remove' || op.kind === 'add') {
    rebuild(canvas, objects, op);
    return;
  }
  const existing = objects.get(op.entityId);
  if (!existing || needsRebuild(op.changed)) {
    rebuild(canvas, objects, op);
    return;
  }
  const t = op.entity.transform;
  existing.set({ left: t.x, top: t.y, angle: t.rotation, visible: op.entity.visible, opacity: op.entity.style.opacity });
  existing.setCoords();
}

function syncTransform(canvas: FabricCanvas, camera: Camera, viewport: Viewport): void {
  const origin = worldToScreen({ x: 0, y: 0 } as never, camera, viewport);
  canvas.viewportTransform = [camera.zoom, 0, 0, camera.zoom, origin.x, origin.y];
  canvas.requestRenderAll();
}

export function createFabricRenderer(): IRendererAdapter {
  let scene: Scene | null = null;
  let camera: Camera = { x: 0, y: 0, zoom: 1 };
  const objects = new Map<string, FabricObject>();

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
    dispose(): void {
      objects.clear();
      if (scene) void scene.canvas.dispose();
      scene = null;
    },
  };
}
