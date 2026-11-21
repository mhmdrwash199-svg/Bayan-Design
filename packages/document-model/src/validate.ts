/**
 * validateDocument — entity.md §13 cross-entity invariants, checked on load
 * AND after every command in dev mode (project.md P2.1).
 */
import type { AnyCanvasEntity, CanvasEntityType, FrameEntity, GroupEntity } from './entities';
import type { DocumentEntity, PageEntity, ProjectEntity, SharedStyle } from './document';

export interface ValidationIssue {
  code: string;
  message: string;
  pageId?: string;
  entityId?: string;
}

export type ValidationResult = { ok: true } | { ok: false; issues: ValidationIssue[] };

const CONNECTOR_TYPES: ReadonlySet<CanvasEntityType> = new Set(['connector']);

/** Validate a full project: document + every page. Invariants 1–8 of entity.md §13. */
export function validateProject(
  project: ProjectEntity,
  document: DocumentEntity,
  pages: PageEntity[],
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!/^\d+\.\d+\.\d+$/.test(project.schemaVersion)) {
    issues.push({ code: 'schema-version', message: `schemaVersion "${project.schemaVersion}" is not SemVer` });
  }

  issues.push(...assetRefIssues(project, pages));
  for (const page of pages) {
    issues.push(...validatePageIssues(page));
  }
  issues.push(...sharedStyleRefIssues(document, pages));
  issues.push(...validateSharedStyles(document.sharedStyles));
  return issues.length === 0 ? { ok: true } : { ok: false, issues };
}

/** Invariant 1: assetId references exist in the project asset index. */
function assetRefIssues(project: ProjectEntity, pages: PageEntity[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const assets = project.assets as unknown as Record<string, { id: string }>;
  for (const page of pages) {
    for (const entity of pageEntities(page)) {
      const assetId = assetIdOf(entity);
      if (assetId && assets[assetId] === undefined) {
        issues.push({
          code: 'missing-asset',
          message: `entity ${entity.id} references missing asset ${assetId}`,
          pageId: page.id,
          entityId: entity.id,
        });
      }
    }
  }
  return issues;
}

/** entity.md §10.1: a dangling styleRef is an error (deletion detaches dependents). */
function sharedStyleRefIssues(document: DocumentEntity, pages: PageEntity[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const styleIds = new Set(document.sharedStyles.map((s) => s.id));
  for (const page of pages) {
    for (const entity of pageEntities(page)) {
      const refs = entity.styleRefs ?? {};
      for (const kind of Object.keys(refs)) {
        const refId = refs[kind as keyof typeof refs];
        if (refId !== undefined && !styleIds.has(refId)) {
          issues.push({
            code: 'missing-shared-style',
            message: `entity ${entity.id} references missing shared style ${refId}`,
            pageId: page.id,
            entityId: entity.id,
          });
        }
      }
    }
  }
  return issues;
}

/** Public page-level validation (invariants 2–6). */
export function validatePage(page: PageEntity): ValidationResult {
  const issues = validatePageIssues(page);
  return issues.length === 0 ? { ok: true } : { ok: false, issues };
}

function validatePageIssues(page: PageEntity): ValidationIssue[] {
  return [
    ...missingLayerIssues(page),
    ...membershipIssues(page),
    ...parentIssues(page),
    ...childBackRefIssues(page),
    ...cycleCheck(page),
    ...connectorBindingIssues(page),
    ...zIndexIssues(page),
  ];
}

/** Invariant 3: exactly one membership (layer order XOR parent childIds). */
function membershipIssues(page: PageEntity): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const membership = buildMembershipCounts(page);
  issues.push(...duplicateMembershipIssues(page, membership));
  issues.push(...membershipMismatchIssues(page, membership));
  return issues;
}

/** Count how many ordering structures list each entity. */
function buildMembershipCounts(page: PageEntity): Map<string, number> {
  const membership = new Map<string, number>();
  const count = (id: string): void => {
    membership.set(id, (membership.get(id) ?? 0) + 1);
  };
  for (const layerId of page.layerOrder) {
    const layer = page.layers[layerId];
    if (!layer) continue; // reported by missingLayerIssues caller-side contract below
    for (const id of layer.entityOrder) count(id);
  }
  for (const entity of pageEntities(page)) {
    if (entity.parentId !== null && isContainer(page.entities[entity.parentId])) {
      count(entity.id);
    }
  }
  return membership;
}

/** Missing layers referenced by layerOrder. */
function missingLayerIssues(page: PageEntity): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const layerId of page.layerOrder) {
    if (page.layers[layerId] === undefined) {
      issues.push({ code: 'missing-layer', message: `layerOrder references missing layer ${layerId}`, pageId: page.id });
    }
  }
  return issues;
}

function duplicateMembershipIssues(page: PageEntity, membership: Map<string, number>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const [id, times] of membership) {
    if (times > 1) {
      issues.push({ code: 'duplicate-membership', message: `entity ${id} appears ${times} times in ordering structures`, pageId: page.id, entityId: id });
    }
  }
  return issues;
}

function membershipMismatchIssues(page: PageEntity, membership: Map<string, number>): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const entity of pageEntities(page)) {
    const isChild = entity.parentId !== null && page.entities[entity.parentId] !== undefined;
    const listed = (membership.get(entity.id) ?? 0) > 0;
    // Valid: top-level (no parent + listed) or child (parent's list + not listed).
    if (isChild === listed) {
      issues.push({
        code: 'inconsistent-membership',
        message: `entity ${entity.id} parentId/childIds vs layer ordering mismatch`,
        pageId: page.id,
        entityId: entity.id,
      });
    }
  }
  return issues;
}

/** Invariant 2 (forward direction): parentId points to a group/frame that lists the child. */
function parentIssues(page: PageEntity): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const entity of pageEntities(page)) {
    if (entity.parentId === null) continue;
    const parent = page.entities[entity.parentId];
    if (!parent) {
      issues.push({ code: 'missing-parent', message: `entity ${entity.id} references missing parent ${entity.parentId}`, pageId: page.id, entityId: entity.id });
    } else if (isContainer(parent)) {
      if (!parent.childIds.includes(entity.id)) {
        issues.push({ code: 'parent-child-mismatch', message: `parent ${parent.id} does not list child ${entity.id}`, pageId: page.id, entityId: entity.id });
      }
    } else {
      issues.push({ code: 'invalid-parent-type', message: `entity ${entity.id} parent ${parent.id} is not a group/frame`, pageId: page.id, entityId: entity.id });
    }
  }
  return issues;
}

/** Invariant 4: connector bindings point to non-connector entities on the same page. */
function connectorBindingIssues(page: PageEntity): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const entity of pageEntities(page)) {
    if (entity.type !== 'connector') continue;
    for (const binding of [entity.startBinding, entity.endBinding]) {
      if (!binding) continue;
      const target = page.entities[binding.entityId];
      if (!target) {
        issues.push({ code: 'missing-binding', message: `connector ${entity.id} binds missing entity ${binding.entityId}`, pageId: page.id, entityId: entity.id });
      } else if (CONNECTOR_TYPES.has(target.type)) {
        issues.push({ code: 'connector-to-connector', message: `connector ${entity.id} binds to connector ${target.id}`, pageId: page.id, entityId: entity.id });
      }
    }
  }
  return issues;
}

/** Invariant 5: zIndex derives from entityOrder only. */
function zIndexIssues(page: PageEntity): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const entity of pageEntities(page)) {
    if (entity.zIndex !== undefined) {
      issues.push({ code: 'explicit-z-index', message: `entity ${entity.id} carries explicit zIndex; ordering derives from entityOrder`, pageId: page.id, entityId: entity.id });
    }
  }
  return issues;
}

function childBackRefIssues(page: PageEntity): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const entity of pageEntities(page)) {
    if (entity.type !== 'group' && entity.type !== 'frame') continue;
    for (const childId of entity.childIds) {
      const child = page.entities[childId];
      if (!child) {
        issues.push({ code: 'missing-child', message: `${entity.type} ${entity.id} lists missing child ${childId}`, pageId: page.id, entityId: entity.id });
      } else if (child.parentId !== entity.id) {
        issues.push({ code: 'child-parent-mismatch', message: `child ${childId} parentId does not point back to ${entity.id}`, pageId: page.id, entityId: entity.id });
      }
    }
  }
  return issues;
}

/** Detect cycles in the parent graph (invariant 2). */
function cycleCheck(page: PageEntity): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const entity of pageEntities(page)) {
    const seen = new Set<string>();
    let current: AnyCanvasEntity | undefined = entity;
    while (current?.parentId) {
      if (seen.has(current.parentId)) {
        issues.push({ code: 'parent-cycle', message: `parent chain cycle detected at entity ${entity.id}`, pageId: page.id, entityId: entity.id });
        break;
      }
      seen.add(current.parentId);
      current = page.entities[current.parentId];
    }
  }
  return issues;
}

/** Shared-style kind/value pairing (entity.md §10.1). */
export function validateSharedStyles(styles: SharedStyle[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const allowedByKind: Record<SharedStyle['kind'], string[]> = {
    fill: ['kind', 'color', 'startX', 'stops'],
    stroke: ['color', 'width'],
    text: ['fontFamily', 'fontSize'],
    effect: ['color', 'blur'],
    'drawing-style': ['preset', 'seed', 'roughness'],
  };
  const seen = new Set<string>();
  for (const style of styles) {
    if (seen.has(style.id)) {
      issues.push({ code: 'duplicate-style-id', message: `shared style id ${style.id} duplicated` });
    }
    seen.add(style.id);
    const value = style.value;
    if (value === null || typeof value !== 'object') {
      issues.push({ code: 'style-value-invalid', message: `shared style ${style.id} value must be an object` });
      continue;
    }
    const keys = Object.keys(value);
    const allowed = allowedByKind[style.kind];
    if (!allowed.some((k) => keys.includes(k))) {
      issues.push({ code: 'style-kind-mismatch', message: `shared style ${style.id} value does not match kind "${style.kind}"` });
    }
  }
  return issues;
}

function isContainer(entity: AnyCanvasEntity | undefined): entity is GroupEntity | FrameEntity {
  return entity !== undefined && (entity.type === 'group' || entity.type === 'frame');
}

function assetIdOf(entity: AnyCanvasEntity): string | null {
  if (entity.type === 'image' || entity.type === 'pdf-page') return entity.assetId;
  if (entity.type === 'spreadsheet') return entity.assetId;
  return null;
}

function pageEntities(page: PageEntity): AnyCanvasEntity[] {
  return Object.values(page.entities);
}
