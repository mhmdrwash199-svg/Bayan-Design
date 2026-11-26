/**
 * @bayan/document-model — canonical entities (entity.md), Zod schemas, migrations.
 * Single source of truth for document state. MUST NOT import rendering libs,
 * React or Tauri (ERR-001).
 */
export * from './value-models';
export * from './entities';
export * from './document';
export * from './validate';
export * from './factories';
export * from './operations';
export * from './shape-geometry';
export * from './connector-geometry';
export * from './type-utils';
