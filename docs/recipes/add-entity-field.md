# Recipe: Add an entity field + migration

Example: add `TextEntity.maxWidth?: number`.

1. **entity.md** — update the entity table (§5) and, if versioning applies,
   the schema version plan (§14). Minor additions within MAJOR 1 are
   backward-compatible; MAJOR bumps are stop-and-ask (agent.md §12).
2. **Zod schema** — `packages/document-model`: add the field as **optional**
   with validation (`.max()`, finiteness…). Derived types update automatically.
3. **Preserve unknown fields** — round-trip serialization must keep fields it
   does not know (entity.md §14 forward-compat). If the serializer strips
   unknowns, fix it there.
4. **Migration** — no migration needed for optional-add within 1.x; if a
   transform IS required, add `migrateV1ToV2(raw)` in document-model and wire
   the version check at load (entity.md §9).
5. **Fixture** — extend `tests/fixtures/` golden `.bayan` (or page JSON) with
   the new field; add a snapshot test so accidental format changes fail.
6. **Tests** (all required):
   - Zod accept/reject cases (missing ok, invalid value rejected).
   - Round-trip: serialize → parse deep-equal including the new field.
   - Forward-compat: unknown extra fields survive a round-trip.
7. **Docs** — update the entity table here in entity.md, the package README if
   the public API changed, and this recipe is done.
8. **Verify**: `pnpm verify` green.

Files touched: `entity.md` → document-model schemas/migrations → fixtures →
tests.
