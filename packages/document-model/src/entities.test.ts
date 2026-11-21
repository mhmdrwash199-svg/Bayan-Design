import { describe, expect, it } from 'vitest';
import {
  AnyCanvasEntitySchema,
  BaseCanvasEntitySchema,
  ConnectorEntitySchema,
  PathEntitySchema,
  ShapeEntitySchema,
} from './entities';
import { ProjectEntitySchema } from './document';
import { createProject, newEntityBase, defaultTransform, defaultStyle, defaultDrawingStyle } from './factories';
import type { EntityId } from '@bayan/shared-types';

/** Deterministic test deps (entity.md §11.5: fixed seeds, injectable time/IDs). */
let counter = 0;
/** Test helper: assert-defined (no non-null assertions — agent.md §11). */function must<T>(value: T | undefined | null, what = 'value'): T {  if (value === undefined || value === null) throw new Error(`expected ${what} to be defined`);  return value;}
const deps = {
  id: () => `01TEST${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function shapeBase(layerId: EntityId) {
  return newEntityBase(layerId, 'architect', 42, deps);
}

describe('factory defaults (entity.md)', () => {
  it('createProject builds manifest + document + one page, all Zod-valid', () => {
    const { project, document, pages } = createProject(deps, { name: 'Test' });
    expect(project.schemaVersion).toBe('1.0.0');
    expect(project.documentId).toBe(document.id);
    expect(document.pageOrder).toHaveLength(1);
    const page = must(pages[must(document.pageOrder[0], "pageId")], "page");
    expect(page.layerOrder).toHaveLength(1);
    expect(page.canvas.camera).toEqual({ x: 0, y: 0, zoom: 1 });
    expect(page.canvas.grid.size).toBe(24);
    expect(Object.keys(page.layers)).toHaveLength(1);
    expect(ProjectEntitySchema.safeParse(project).success).toBe(true);
  });

  it('defaultTransform matches entity.md §4.1 (width/height >= 0, scale 1)', () => {
    expect(defaultTransform()).toEqual({ x: 0, y: 0, width: 100, height: 100, rotation: 0, scaleX: 1, scaleY: 1 });
  });

  it('defaultStyle fills + strokes + opacity 1 (entity.md §4.2)', () => {
    const style = defaultStyle();
    expect(style.opacity).toBe(1);
    expect(style.fill).toEqual({ kind: 'solid', color: '#C58A57' });
  });

  it('defaultDrawingStyle roughness per preset (entity.md §4.3)', () => {
    expect(defaultDrawingStyle('architect', 1).roughness).toBe(0);
    expect(defaultDrawingStyle('artist', 1).roughness).toBeCloseTo(1.2);
    expect(defaultDrawingStyle('cartoonist', 1).roughness).toBeCloseTo(2.4);
    expect(defaultDrawingStyle('artist', 1).fillStyle).toBe('hachure');
  });
});

describe('entity schemas (entity.md §5)', () => {
  it('accepts a valid shape entity and rejects bad shapeKind', () => {
    const { document, pages } = createDocumentBundle();
    const layerId = must(must(pages[document.activePageId], "page").layerOrder[0], "layerId");
    const base = shapeBase(layerId);
    const shape = ShapeEntitySchema.parse({ ...base, type: 'shape', shapeKind: 'rect' });
    expect(shape.type).toBe('shape');
    expect(ShapeEntitySchema.safeParse({ ...base, type: 'shape', shapeKind: 'hexagon-unknown' }).success).toBe(false);
  });

  it('rejects transform with negative width or non-finite values (invariant 6)', () => {
    const { document, pages } = createDocumentBundle();
    const layerId = must(must(pages[document.activePageId], "page").layerOrder[0], "layerId");
    const base = shapeBase(layerId);
    const badWidth = { ...base, transform: { ...base.transform, width: -5 } };
    expect(BaseCanvasEntitySchema.safeParse(badWidth).success).toBe(false);
    const badFinite = { ...base, transform: { ...base.transform, x: Number.NaN } };
    expect(BaseCanvasEntitySchema.safeParse(badFinite).success).toBe(false);
    const badScale = { ...base, transform: { ...base.transform, scaleX: 0 } };
    expect(BaseCanvasEntitySchema.safeParse(badScale).success).toBe(false);
  });

  it('rejects opacity outside [0,1] (invariant 6)', () => {
    const { document, pages } = createDocumentBundle();
    const layerId = must(must(pages[document.activePageId], "page").layerOrder[0], "layerId");
    const base = shapeBase(layerId);
    expect(BaseCanvasEntitySchema.safeParse({ ...base, style: { ...base.style, opacity: 1.5 } }).success).toBe(false);
  });

  it('connector requires arrows and bindings are nullable (entity.md §5)', () => {
    const { document, pages } = createDocumentBundle();
    const layerId = must(must(pages[document.activePageId], "page").layerOrder[0], "layerId");
    const base = shapeBase(layerId);
    const connector = ConnectorEntitySchema.parse({
      ...base,
      type: 'connector',
      connectorKind: 'elbow',
      startPoint: { x: 0, y: 0 },
      endPoint: { x: 100, y: 100 },
      startBinding: null,
      endBinding: null,
      waypoints: [],
      startArrow: { kind: 'none' },
      endArrow: { kind: 'arrow', size: 8 },
    });
    expect(connector.endArrow.kind).toBe('arrow');
    const bad = { ...base, type: 'connector', connectorKind: 'elbow', startArrow: { kind: 'star' } };
    expect(ConnectorEntitySchema.safeParse(bad).success).toBe(false);
  });

  it('path points enforce mirrored-handle invariant (entity.md §10.11)', () => {
    const { document, pages } = createDocumentBundle();
    const layerId = must(must(pages[document.activePageId], "page").layerOrder[0], "layerId");
    const base = shapeBase(layerId);
    const good = PathEntitySchema.safeParse({
      ...base,
      type: 'path',
      tool: 'pen',
      closed: false,
      smoothing: 0.5,
      points: [
        { x: 0, y: 0, cornerMode: 'mirrored', handleIn: { x: -5, y: 0 }, handleOut: { x: 5, y: 0 } },
      ],
    });
    expect(good.success).toBe(true);
    const bad = PathEntitySchema.safeParse({
      ...base,
      type: 'path',
      tool: 'pen',
      closed: false,
      smoothing: 0.5,
      points: [
        { x: 0, y: 0, cornerMode: 'mirrored', handleIn: { x: -5, y: 0 }, handleOut: { x: 5, y: 5 } },
      ],
    });
    expect(bad.success).toBe(false); // not collinear/equal
  });

  it('discriminated union dispatches by type (ERR-008 single definitions)', () => {
    const { document, pages } = createDocumentBundle();
    const layerId = must(must(pages[document.activePageId], "page").layerOrder[0], "layerId");
    const base = shapeBase(layerId);
    const shape = AnyCanvasEntitySchema.parse({ ...base, type: 'shape', shapeKind: 'rect' });
    expect(shape.type).toBe('shape');
    expect(AnyCanvasEntitySchema.safeParse({ ...base, type: 'unknown-kind' }).success).toBe(false);
  });
});

function createDocumentBundle() {
  return createProject(deps);
}
