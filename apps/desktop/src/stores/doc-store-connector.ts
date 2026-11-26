/**
 * Connector (arrow) actions: endpoint dragging with edge binding and arrow-head
 * / routing style changes. Arrows are lines with two endpoints — never a
 * resizable box — so their geometry is always derived from start/end points.
 */
import { createId } from '@bayan/shared-types';
import type { EntityId, WorldPoint } from '@bayan/shared-types';
import { bindingForAnchor, edgeBindingAt, nearestAnchorPoint, resolveEndpoints } from '@bayan/canvas-controller';
import type { EdgeBindingHit } from '@bayan/canvas-controller';
import type { HistoryEngine } from '@bayan/history-engine';
import { updateEntity } from '@bayan/document-model';
import type { AnchorBinding, AnyCanvasEntity, ConnectorEntity } from '@bayan/document-model';
import type { StoreApi } from './doc-store-actions';
import { commitTransition } from './doc-store-actions';

export type EndpointSide = 'start' | 'end';

/**
 * Snap an arrow endpoint to a shape's connection points first (edge midpoints
 * and corners), then to the nearest outline point for free-edge attachment.
 */
export function bindToEdge(
  point: { x: number; y: number },
  entities: Record<string, AnyCanvasEntity>,
  tolerance = 16,
): { point: { x: number; y: number }; binding: AnchorBinding | null } {
  const anchor = nearestAnchorPoint(point as WorldPoint, entities, tolerance);
  if (anchor) return { point: anchor.point, binding: bindingForAnchor(anchor) };
  const hit = edgeBindingAt(point as WorldPoint, entities, tolerance);
  if (!hit) return { point, binding: null };
  return { point: hit.point, binding: hit.binding };
}

/** Store slice wiring for connectors (kept out of the store body's line budget). */
export function connectorActions(api: StoreApi, engine: HistoryEngine) {
  return {
    setConnectorEndpoint: (
      id: EntityId,
      side: EndpointSide,
      point: { x: number; y: number },
      binding: AnchorBinding | null,
      mergeKey?: string,
    ): void => actionSetConnectorEndpoint(api, engine, id, side, point, binding, mergeKey),
    updateConnector: (patch: ConnectorStylePatch): void => actionUpdateConnector(api, engine, patch),
    attachConnectorEnds: (id: EntityId): void => actionAttachConnectorEnds(api, engine, id),
    detachConnectorEnds: (id: EntityId): void => actionDetachConnectorEnds(api, engine, id),
  };
}

/** Re-attach both ends of an existing arrow to the shapes they sit on/near. */
function pickPoint(hit: EdgeBindingHit | null, fallback: WorldPoint): WorldPoint {
  return hit ? hit.point : fallback;
}

function pickBinding(hit: EdgeBindingHit | null, fallback: AnchorBinding | null): AnchorBinding | null {
  return hit ? hit.binding : fallback;
}

export function actionAttachConnectorEnds(api: StoreApi, engine: HistoryEngine, id: EntityId): void {
  const { bundle, activePageId } = api.get();
  const page = bundle.pages[activePageId];
  const entity = page?.entities[id];
  if (!page || !entity || entity.type !== 'connector') return;
  const entities = page.entities;
  const startHit = edgeBindingAt(entity.startPoint as WorldPoint, entities, 24, entity.id);
  const endHit = edgeBindingAt(entity.endPoint as WorldPoint, entities, 24, entity.id);
  if (!startHit && !endHit) return;
  const after = withEndpoints(
    entity,
    pickPoint(startHit, entity.startPoint as WorldPoint),
    pickPoint(endHit, entity.endPoint as WorldPoint),
    pickBinding(startHit, entity.startBinding),
    pickBinding(endHit, entity.endBinding),
  );
  const prev = engine.document;
  engine.execute({
    id: `cmd-attach-${createId()}` as EntityId,
    label: 'Attach arrow ends',
    timestamp: Date.now(),
    apply: (doc) =>
      updateEntity(doc, activePageId, id, {
        startPoint: after.startPoint,
        endPoint: after.endPoint,
        startBinding: after.startBinding,
        endBinding: after.endBinding,
        transform: after.transform,
      }),
    revert: (doc) =>
      updateEntity(doc, activePageId, id, {
        startPoint: entity.startPoint,
        endPoint: entity.endPoint,
        startBinding: entity.startBinding,
        endBinding: entity.endBinding,
        transform: entity.transform,
      }),
  });
  commitTransition(api, engine, prev, activePageId);
}

/** Freeze both ends where they currently sit (the arrow stops following shapes). */
export function actionDetachConnectorEnds(api: StoreApi, engine: HistoryEngine, id: EntityId): void {
  const { bundle, activePageId } = api.get();
  const page = bundle.pages[activePageId];
  const entity = page?.entities[id];
  if (!page || !entity || entity.type !== 'connector') return;
  if (!entity.startBinding && !entity.endBinding) return;
  const resolved = resolveEndpoints(entity, page.entities);
  const after = withEndpoints(entity, resolved.start, resolved.end, null, null);
  const prev = engine.document;
  engine.execute({
    id: `cmd-detach-${createId()}` as EntityId,
    label: 'Detach arrow ends',
    timestamp: Date.now(),
    apply: (doc) =>
      updateEntity(doc, activePageId, id, {
        startPoint: after.startPoint,
        endPoint: after.endPoint,
        startBinding: null,
        endBinding: null,
        transform: after.transform,
      }),
    revert: (doc) =>
      updateEntity(doc, activePageId, id, {
        startPoint: entity.startPoint,
        endPoint: entity.endPoint,
        startBinding: entity.startBinding,
        endBinding: entity.endBinding,
        transform: entity.transform,
      }),
  });
  commitTransition(api, engine, prev, activePageId);
}

export interface ConnectorStylePatch {
  connectorKind?: ConnectorEntity['connectorKind'];
  startArrow?: ConnectorEntity['startArrow']['kind'];
  endArrow?: ConnectorEntity['endArrow']['kind'];
}

function withEndpoints(
  entity: ConnectorEntity,
  startPoint: ConnectorEntity['startPoint'],
  endPoint: ConnectorEntity['endPoint'],
  startBinding: AnchorBinding | null,
  endBinding: AnchorBinding | null,
): ConnectorEntity {
  return {
    ...entity,
    startPoint,
    endPoint,
    startBinding,
    endBinding,
    transform: {
      ...entity.transform,
      x: Math.min(startPoint.x, endPoint.x),
      y: Math.min(startPoint.y, endPoint.y),
      width: Math.max(1, Math.abs(endPoint.x - startPoint.x)),
      height: Math.max(1, Math.abs(endPoint.y - startPoint.y)),
    },
  };
}

/** Move one endpoint of a connector, optionally snapping it onto an entity edge. */
export function actionSetConnectorEndpoint(
  api: StoreApi,
  engine: HistoryEngine,
  id: EntityId,
  side: EndpointSide,
  point: { x: number; y: number },
  binding: AnchorBinding | null,
  mergeKey?: string,
): void {
  const { bundle, activePageId } = api.get();
  const entity = bundle.pages[activePageId]?.entities[id];
  if (!entity || entity.type !== 'connector') return;
  const after = withEndpoints(
    entity,
    side === 'start' ? point : entity.startPoint,
    side === 'end' ? point : entity.endPoint,
    side === 'start' ? binding : entity.startBinding,
    side === 'end' ? binding : entity.endBinding,
  );
  const prev = engine.document;
  engine.execute({
    id: `cmd-endpoint-${createId()}` as EntityId,
    label: 'Move endpoint',
    timestamp: Date.now(),
    mergeKey,
    apply: (doc) =>
      updateEntity(doc, activePageId, id, {
        startPoint: after.startPoint,
        endPoint: after.endPoint,
        startBinding: after.startBinding,
        endBinding: after.endBinding,
        transform: after.transform,
      }),
    revert: (doc) =>
      updateEntity(doc, activePageId, id, {
        startPoint: entity.startPoint,
        endPoint: entity.endPoint,
        startBinding: entity.startBinding,
        endBinding: entity.endBinding,
        transform: entity.transform,
      }),
  });
  commitTransition(api, engine, prev, activePageId);
}

function patchConnector(entity: ConnectorEntity, patch: ConnectorStylePatch): ConnectorEntity {
  return {
    ...entity,
    connectorKind: patch.connectorKind ?? entity.connectorKind,
    startArrow: patch.startArrow ? { ...entity.startArrow, kind: patch.startArrow } : entity.startArrow,
    endArrow: patch.endArrow ? { ...entity.endArrow, kind: patch.endArrow } : entity.endArrow,
  };
}

/** Routing kind and arrow heads for every selected connector (one undo entry). */
export function actionUpdateConnector(api: StoreApi, engine: HistoryEngine, patch: ConnectorStylePatch): void {
  const { bundle, activePageId, selectedIds } = api.get();
  const page = bundle.pages[activePageId];
  if (!page) return;
  const targets = selectedIds
    .map((id) => page.entities[id])
    .filter((e): e is ConnectorEntity => e !== undefined && e.type === 'connector');
  if (targets.length === 0) return;
  const prev = engine.document;
  for (const entity of targets) {
    const after = patchConnector(entity, patch);
    engine.execute({
      id: `cmd-connector-${createId()}` as EntityId,
      label: 'Change connector',
      timestamp: Date.now(),
      apply: (doc) =>
        updateEntity(doc, activePageId, entity.id, {
          connectorKind: after.connectorKind,
          startArrow: after.startArrow,
          endArrow: after.endArrow,
        }),
      revert: (doc) =>
        updateEntity(doc, activePageId, entity.id, {
          connectorKind: entity.connectorKind,
          startArrow: entity.startArrow,
          endArrow: entity.endArrow,
        }),
    });
  }
  commitTransition(api, engine, prev, activePageId);
}

