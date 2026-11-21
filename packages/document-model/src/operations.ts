/**
 * Pure document operations (structural copies — agent.md §11 immutability).
 * Every history command composes these; nothing mutates in place.
 * Local maps use plain string keys (EntityId is a branded string at runtime);
 * the branded Record types are restored at the single copyPage boundary.
 */
import type { EntityId } from '@bayan/shared-types';
import type { AnyCanvasEntity, GroupEntity } from './entities';
import type { LayerEntity, PageEntity } from './document';
import type { DocumentBundle } from './factories';

type EntityMap = Record<string, AnyCanvasEntity>;
type LayerMap = Record<string, LayerEntity>;

/** Structural copy of the bundle with a transformed target page. */
function withPage(bundle: DocumentBundle, pageId: EntityId, transform: (p: PageEntity) => PageEntity): DocumentBundle {
  const current = bundle.pages[pageId];
  if (!current) throw new Error(`page ${pageId} missing`);
  return { project: { ...bundle.project }, document: { ...bundle.document }, pages: { ...bundle.pages, [pageId]: transform(current) } };
}

/** Copy a page's mutable buckets before editing (single branded-type boundary). */
function copyPage(page: PageEntity, entities: EntityMap, layers: LayerMap, layerOrder?: string[]): PageEntity {
  return {
    ...page,
    entities,
    layers,
    layerOrder: layerOrder ?? [...page.layerOrder],
  } as PageEntity;
}

/** Add entities to a page and list them at the top of their layer order. */
export function addEntities(bundle: DocumentBundle, pageId: EntityId, entities: AnyCanvasEntity[]): DocumentBundle {
  return withPage(bundle, pageId, (page) => {
    const nextEntities: EntityMap = { ...page.entities };
    for (const entity of entities) {
      if (nextEntities[entity.id] !== undefined) throw new Error(`entity ${entity.id} already exists`);
      nextEntities[entity.id] = entity;
    }
    const nextLayers: LayerMap = { ...page.layers };
    const byLayer = new Map<string, string[]>();
    for (const entity of entities) {
      const list = byLayer.get(entity.layerId) ?? [];
      list.push(entity.id);
      byLayer.set(entity.layerId, list);
    }
    for (const [layerId, ids] of byLayer) {
      const layer = nextLayers[layerId];
      if (!layer) throw new Error(`layer ${layerId} missing`);
      nextLayers[layerId] = { ...layer, entityOrder: [...layer.entityOrder, ...ids] as EntityId[] };
    }
    return copyPage(page, nextEntities, nextLayers);
  });
}

/** Remove entities; fixes layer orders and parent childIds (entity.md §13). */
export function removeEntities(bundle: DocumentBundle, pageId: EntityId, ids: EntityId[]): DocumentBundle {
  return withPage(bundle, pageId, (page) => {
    const idSet = new Set<string>(ids);
    const nextEntities: EntityMap = {};
    for (const [key, value] of Object.entries(page.entities)) {
      if (!idSet.has(key)) nextEntities[key] = value;
    }
    const nextLayers: LayerMap = { ...page.layers };
    for (const [layerId, layer] of Object.entries(page.layers)) {
      const filtered = layer.entityOrder.filter((id) => !idSet.has(id));
      if (filtered.length !== layer.entityOrder.length) {
        nextLayers[layerId] = { ...layer, entityOrder: filtered };
      }
    }
    // clear removed ids from any parent childIds (invariant 2)
    for (const [id, entity] of Object.entries(nextEntities)) {
      if ((entity.type === 'group' || entity.type === 'frame') && entity.childIds.some((c) => idSet.has(c))) {
        nextEntities[id] = { ...entity, childIds: entity.childIds.filter((c) => !idSet.has(c)) };
      }
    }
    return copyPage(page, nextEntities, nextLayers);
  });
}

/** Shallow-merge a patch into one entity (structural copy of the page). */
export function updateEntity(
  bundle: DocumentBundle,
  pageId: EntityId,
  id: EntityId,
  patch: Partial<AnyCanvasEntity>,
): DocumentBundle {
  return withPage(bundle, pageId, (page) => {
    const entity = page.entities[id];
    if (!entity) throw new Error(`entity ${id} missing`);
    const nextEntities: EntityMap = { ...page.entities, [id]: { ...entity, ...patch } };
    return copyPage(page, nextEntities, { ...page.layers });
  });
}

/** Reorder within a layer: move entityId to targetIndex in that layer's order. */
export function reorderInLayer(
  bundle: DocumentBundle,
  pageId: EntityId,
  layerId: EntityId,
  entityId: EntityId,
  targetIndex: number,
): DocumentBundle {
  return withPage(bundle, pageId, (page) => {
    const layer = page.layers[layerId];
    if (!layer) throw new Error(`layer ${layerId} missing`);
    const order = layer.entityOrder.filter((id) => id !== entityId);
    const index = Math.max(0, Math.min(targetIndex, order.length));
    order.splice(index, 0, entityId);
    const nextLayers: LayerMap = { ...page.layers, [layerId]: { ...layer, entityOrder: order } };
    return copyPage(page, { ...page.entities }, nextLayers);
  });
}

/** Group entities: creates a GroupEntity parent, rewires children membership. */
export function groupEntities(
  bundle: DocumentBundle,
  pageId: EntityId,
  childIds: EntityId[],
  groupId: EntityId,
): DocumentBundle {
  return withPage(bundle, pageId, (page) => {
    const firstChildId = childIds[0];
    const first = firstChildId !== undefined ? page.entities[firstChildId] : undefined;
    if (!first) throw new Error('no children to group');
    const group = { ...first, id: groupId, type: "group" as const, name: "Group", childIds: [...childIds] } as GroupEntity;
    const nextEntities: EntityMap = { ...page.entities };
    for (const childId of childIds) {
      const child = nextEntities[childId];
      if (!child) throw new Error(`child ${childId} missing`);
      nextEntities[childId] = { ...child, parentId: groupId };
    }
    nextEntities[groupId] = group;
    // group takes the first child's slot in the layer order
    const layer = page.layers[first.layerId];
    const nextLayers: LayerMap = { ...page.layers };
    if (layer) {
      nextLayers[first.layerId] = {
        ...layer,
        entityOrder: layer.entityOrder.flatMap((id) =>
          id === firstChildId ? [groupId] : childIds.includes(id) ? [] : [id],
        ),
      };
    }
    return copyPage(page, nextEntities, nextLayers);
  });
}

/** Ungroup: removes the group, restores children to the layer order at its slot. */
export function ungroupEntities(bundle: DocumentBundle, pageId: EntityId, groupId: EntityId): DocumentBundle {
  return withPage(bundle, pageId, (page) => {
    const group = page.entities[groupId];
    if (!group || group.type !== 'group') throw new Error(`group ${groupId} missing`);
    const nextEntities: EntityMap = {};
    for (const [key, value] of Object.entries(page.entities)) {
      if (key !== groupId) nextEntities[key] = value;
    }
    for (const childId of group.childIds) {
      const child = nextEntities[childId];
      if (child) nextEntities[childId] = { ...child, parentId: null };
    }
    const layer = page.layers[group.layerId];
    const nextLayers: LayerMap = { ...page.layers };
    if (layer) {
      nextLayers[group.layerId] = {
        ...layer,
        entityOrder: layer.entityOrder.flatMap((id) => (id === groupId ? group.childIds : [id])),
      };
    }
    return copyPage(page, nextEntities, nextLayers);
  });
}

/** Stamp updatedAt on the manifest (call after user-level mutations). */
export function touchProject(bundle: DocumentBundle, now: () => string = () => new Date().toISOString()): DocumentBundle {
  return { ...bundle, project: { ...bundle.project, updatedAt: now() } };
}
