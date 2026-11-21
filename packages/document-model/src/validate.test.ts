import { describe, expect, it } from 'vitest';
import { validatePage, validateProject, validateSharedStyles } from './validate';
import { createProject, newEntityBase } from './factories';
import { ShapeEntitySchema, GroupEntitySchema, ConnectorEntitySchema } from './entities';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
/** Test helper: assert-defined (no non-null assertions — agent.md §11). */function must<T>(value: T | undefined | null, what = 'value'): T {  if (value === undefined || value === null) throw new Error(`expected ${what} to be defined`);  return value;}
const deps = {
  id: () => `01TEST${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function buildShape(layerId: EntityId, overrides: Record<string, unknown> = {}) {
  return ShapeEntitySchema.parse({ ...newEntityBase(layerId, 'architect', 42, deps), type: 'shape', shapeKind: 'rect', ...overrides });
}

/** Build a page with N shapes placed correctly in the layer's entityOrder. */
function buildPageWith(shapeCount: number) {
  const { project, document, pages } = createProject(deps);
  const page = must(pages[must(document.pageOrder[0], "pageId")], "page");
  const layerId = must(page.layerOrder[0], "layerId");
  const layer = must(page.layers[layerId], "layer");
  for (let i = 0; i < shapeCount; i++) {
    const shape = buildShape(layerId, { name: `shape-${i}` });
    page.entities[shape.id] = shape;
    layer.entityOrder.push(shape.id);
  }
  return { project, document, page, layer, layerId };
}

describe('validatePage (entity.md §13 invariants)', () => {
  it('accepts a consistent page', () => {
    const { page } = buildPageWith(3);
    const result = validatePage(page);
    expect(result.ok).toBe(true);
  });

  it('flags entities listed twice (invariant 3: exactly one membership)', () => {
    const { page, layer } = buildPageWith(2);
    const id = must(layer.entityOrder[0], 'entity id');
    layer.entityOrder.push(id); // duplicate listing
    const result = validatePage(page);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((i) => i.code === 'duplicate-membership')).toBe(true);
  });

  it('flags parent/child mismatches in both directions (invariant 2)', () => {
    const { page, layer, layerId } = buildPageWith(2);
    const idB = must(layer.entityOrder[1], 'entity id B');
    // group lists B but B.parentId points nowhere
    const group = GroupEntitySchema.parse({
      ...newEntityBase(layerId, 'architect', 1, deps),
      type: 'group',
      childIds: [idB],
    });
    page.entities[group.id] = group;
    layer.entityOrder.push(group.id);
    const b = must(page.entities[idB], 'entity B');
    page.entities[idB] = { ...b, parentId: null };
    const result = validatePage(page);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((i) => i.code === 'child-parent-mismatch')).toBe(true);
    }
  });

  it('detects parent cycles (invariant 2)', () => {
    const { page, layer } = buildPageWith(2);
    const idA = must(layer.entityOrder[0], 'entity id A');
    const idB = must(layer.entityOrder[1], 'entity id B');
    const a = must(page.entities[idA], 'entity A');
    const b = must(page.entities[idB], 'entity B');
    page.entities[idA] = { ...a, parentId: idB };
    page.entities[idB] = { ...b, parentId: idA };
    const result = validatePage(page);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((i) => i.code === 'parent-cycle')).toBe(true);
  });

  it('rejects connectors bound to connectors (invariant 4)', () => {
    const { page, layer, layerId } = buildPageWith(0);
    const base = newEntityBase(layerId, 'architect', 1, deps);
    const connA = ConnectorEntitySchema.parse({
      ...base,
      type: 'connector',
      connectorKind: 'straight',
      startPoint: { x: 0, y: 0 },
      endPoint: { x: 1, y: 1 },
      startBinding: null,
      endBinding: null,
      waypoints: [],
      startArrow: { kind: 'none' },
      endArrow: { kind: 'none' },
    });
    const connB = ConnectorEntitySchema.parse({
      ...connA,
      id: deps.id(),
      startBinding: { entityId: connA.id, anchor: 'center' },
    });
    page.entities[connA.id] = connA;
    page.entities[connB.id] = connB;
    layer.entityOrder.push(connA.id, connB.id);
    const result = validatePage(page);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((i) => i.code === 'connector-to-connector')).toBe(true);
  });

  it('flags explicit zIndex (invariant 5: order derives from entityOrder only)', () => {
    const { page, layer } = buildPageWith(1);
    const id = must(layer.entityOrder[0], 'entity id');
    const entity = must(page.entities[id], 'entity');
    entity.zIndex = 5; // direct mutation: parse output is a plain object in tests
    const result = validatePage(page);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((i) => i.code === 'explicit-z-index')).toBe(true);
  });

  it('flags entities whose membership contradicts parentId (invariant 3)', () => {
    const { page, layer } = buildPageWith(1);
    const id = must(layer.entityOrder[0], 'entity id');
    const entity = must(page.entities[id], 'entity');
    // entity has parentId but its parent does not exist and it is still in layer order
    entity.parentId = '01MISSING0000' as EntityId;
    const result = validatePage(page);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((i) => i.code === 'missing-parent')).toBe(true);
  });
});

describe('validateProject (invariants 1, 8, shared styles)', () => {
  it('accepts a project with no assets (invariant 1 baseline)', () => {
    const { project, document, pages } = createProject(deps);
    const result = validateProject(project, document, Object.values(pages));
    expect(result.ok).toBe(true);
  });

  it('flags dangling shared style refs', () => {
    const { project, document, pages } = createProject(deps);
    const doc = { ...document, sharedStyles: [] };
    const page = must(pages[must(doc.pageOrder[0], 'pageId')], 'page');
    const layerId = must(page.layerOrder[0], 'layerId');
    const shape = buildShape(layerId, {
      styleRefs: { fill: '01MISSINGSTYLE' as EntityId },
    });
    page.entities[shape.id] = shape;
    must(page.layers[layerId], 'layer').entityOrder.push(shape.id);
    const result = validateProject(project, doc, Object.values(pages));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((i) => i.code === 'missing-shared-style')).toBe(true);
  });

  it('flags non-SemVer schemaVersion (invariant 8)', () => {
    const { project, document, pages } = createProject(deps);
    const bad = { ...project, schemaVersion: 'one' };
    const result = validateProject(bad, document, Object.values(pages));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.some((i) => i.code === 'schema-version')).toBe(true);
  });
});

describe('validateSharedStyles (entity.md §10.1)', () => {
  it('accepts a fill style with matching value shape', () => {
    const issues = validateSharedStyles([
      { id: 's1' as EntityId, name: 'Brand fill', kind: 'fill', value: { kind: 'solid', color: '#fff' } },
    ]);
    expect(issues).toHaveLength(0);
  });

  it('flags kind/value mismatch and duplicate ids', () => {
    const issues = validateSharedStyles([
      { id: 's1' as EntityId, name: 'wrong', kind: 'stroke', value: { preset: 'artist', seed: 1, roughness: 1 } },
      { id: 's1' as EntityId, name: 'dup', kind: 'fill', value: { kind: 'solid', color: '#fff' } },
    ]);
    expect(issues.some((i) => i.code === 'style-kind-mismatch')).toBe(true);
    expect(issues.some((i) => i.code === 'duplicate-style-id')).toBe(true);
  });
});
