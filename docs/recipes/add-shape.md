# Recipe: Add a new shape

Example: add a `hexagon` `shapeKind`.

1. **entity.md first.** Add the value to the `ShapeEntity.shapeKind` union in
   `entity.md` §5 (single source of truth). If it needs new optional fields,
   follow [add-entity-field.md](add-entity-field.md) instead.
2. **Zod schema** — `packages/document-model/src/entities.ts` (Phase 2):
   extend the `shapeKind` enum in the `ShapeEntitySchema`. The TypeScript union
   is derived from Zod (`z.infer`) — do not restate it elsewhere (ERR-008).
3. **Renderer mapping** — `packages/graphics-engine/src/adapters/fabric-adapter.ts`
   (Phase 2): map the new kind to Fabric path/geometry. Never mutate the entity;
   geometry derives from `transform` + kind-specific fields.
4. **Tool (optional)** — if the shape gets its own tool button, follow
   [add-tool.md](add-tool.md); otherwise it is reachable from an existing shape
   tool's options.
5. **Tests** (all required):
   - Zod round-trip: serialize → parse deep-equal (`document-model`).
   - Renderer: entity renders via the adapter (jsdom, `graphics-engine`).
   - SVG round-trip: export → import preserves geometry (`tests/integration/`).
6. **Verify**: `pnpm verify` green.

Files touched, in order: `entity.md` → `document-model` schema →
`graphics-engine` adapter → (optional) `tool-definitions.ts` → tests.
