# @bayan/document-model

Canonical entities (entity.md), Zod schemas, migrations, and
`validateDocument`. The single source of truth for all document state.

## Public API
(Phase 2) Entity types + Zod schemas for `ProjectEntity`, `DocumentEntity`,
`PageEntity`, `LayerEntity`, all canvas entity variants, `AssetEntity`;
`validateDocument(doc): Result<void, ValidationIssue[]>`; migration pipeline.

## Must NOT import
`fabric`, `roughjs`, `react`, `@tauri-apps/*` (ERR-001; enforced by ESLint +
dependency-cruiser). Pure data + validation only.

## How to test
`pnpm exec vitest run packages/document-model` (node project). Coverage gate:
90% lines/branches (project.md §11.3).

## Gotchas
- Entity field names must match entity.md exactly (`shapeKind`, `connectorKind`, …).
- Zod parse on every load; `unknown` at boundaries.
- Immutable updates only (agent.md §11).
