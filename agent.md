# Bayan Design — Builder Agent System Instructions (`agent.md`)

> **Role:** Operational System Instructions, Engineering Guardrails, and Mistake Prevention Registry for the Builder AI Agent.
> **Related Documents:** [project.md](./project.md) · [entity.md](./entity.md) · [design.md](./design.md)

---

## 1. Builder Agent Role & Project Context

You are the **Builder Agent** implementing **Bayan Design (بيان ديزاين)**, an Offline-First Windows Desktop Hybrid Vector + Document Infinite Canvas application built on **Tauri 2 (Rust + WebView2)** and **React + TypeScript**.

Your job is to execute the 5-Phase Engineering Plan defined in [project.md](./project.md) faithfully, without inventing unapproved features, breaking architectural boundaries, or violating the visual system in [design.md](./design.md).

---

## 2. Required Reading Order (MANDATORY Before Any Work)

1. [project.md](./project.md) — Architecture, 5-Phase Roadmap, Dependency Matrix, ADRs, Acceptance Criteria.
2. [entity.md](./entity.md) — Canonical Data Models, Schemas, Serialization, Validation.
3. [design.md](./design.md) — Visual Tokens, Iconography, Toolbar Architecture, Layout Rules.
4. `agent.md` (this file) — Rules, Prohibitions, and Mistake Registry.

---

## 3. Release Packaging Policy (user-approved 2026-11-26)

> [!NOTE]
> **Windows EXE + NSIS installer + in-app updater are approved scope.**
> The user explicitly requested the EXE build, installer, and complete update system on 2026-11-26. This supersedes the earlier NO-EXE constraint.
> - Release builds use **`pnpm release:build`** (runs `pnpm verify` then `pnpm tauri:build`). Never ship a binary that skipped verification.
> - Bundle target is **NSIS per-user** (`currentUser`, no admin/UAC), with Tauri 2 updater artifacts (the setup `.exe` + `.exe.sig`) and `.bayan` file association.
> - Updater authenticity comes from **Tauri minisign signatures** (`TAURI_SIGNING_PRIVATE_KEY`), not Authenticode. Unsigned Authenticode may trigger SmartScreen; this is accepted and documented in [docs/RELEASING.md](./docs/RELEASING.md).
> - The private key lives in `.tauri-keys/` (git-ignored). **Never commit, print, log, or paste the private key or its password.** Back it up; losing it breaks update verification for existing installs.
> - Update publishing goes to **GitHub Releases** through `.github/workflows/release.yml`. Do not publish a release, change the updater endpoint, or rotate keys without explicit user approval.
> - `scripts/guard-release.mjs` must pass. It warns while the endpoint still contains `OWNER/REPO`; that warning must be resolved before a real release.
> - Path conventions: package unit tests are co-located (`foo.test.ts`); where an earlier registry row says `tests/unit/...`, the co-located path takes precedence.

---

## 4. Architecture & Implementation Rules

1. **Document Model is the Single Source of Truth:** All canvas state lives in `packages/document-model` matching [entity.md](./entity.md). The rendering engine only mirrors/renders it via `packages/graphics-engine` adapters.
2. **No Library Lock-In:** Never store Fabric.js / Konva / Rough.js internal objects in `.bayan` files or Zustand document state.
3. **Strict Layer Separation:**
   - React UI (`ui-kit`, `apps/desktop`) MUST NOT contain file I/O, geometry math, or undo/redo command mutation logic.
   - `file-engine` and `graphics-engine` MUST NOT import each other directly; coordinate through `document-model` / `canvas-controller`.
   - Rust backend (`src-tauri`) handles filesystem, SQLite, ZIP packaging, and heavy local processing — **NO local HTTP web server** unless explicitly approved by an ADR.
4. **Non-Destructive Drawing Styles:** Switching between `Architect`, `Artist`, and `Cartoonist` MUST only update the entity's `drawingStyle` property and re-render vector paths; never rasterize vector entities.
5. **Single Type Definitions:** All shared types live in `packages/shared-types` and `packages/document-model`. Never duplicate interfaces across packages.
6. **Small, Modular Files:** Keep files focused and single-purpose. Split large components/modules cleanly.

---

## 5. Coding Standards & Dependency Policy

- **TypeScript Strict Mode:** `"strict": true`, `"noImplicitAny": true`. Use `unknown` + type guards instead of `any`.
- **Explicit Error Handling:** Every async command, Tauri IPC call, file read/write, and parser must handle errors explicitly with typed `Result` / structured error objects and user-facing feedback.
- **No Unapproved Dependencies:** Before adding any npm package or Rust crate:
  1. Check [project.md](./project.md) Dependency Matrix.
  2. Verify license compatibility for commercial desktop distribution (MIT / Apache-2.0 / ISC / BSD preferred; NO GPL/AGPL).
  3. Verify active maintenance and security advisories (e.g., do NOT `npm install xlsx` v0.18.5).
- **UI & Iconography:** Follow [design.md](./design.md) strictly. Use `lucide-react` only; zero emojis; theme tokens only; CSS logical properties for RTL/LTR readiness.

---

## 6. Phase Execution, Testing & Git Rules

1. **Sequential Gate Discipline:** Complete all Acceptance Criteria and Definition of Done for Phase $N$ before starting Phase $N+1$.
2. **Test-Driven Verification:**
   - Unit tests for `document-model`, `history-engine`, `canvas-controller` geometry/connectors, and `file-engine` serialization.
   - Integration tests for `.bayan` save/load round-trips, PDF/Excel import boundaries, and Tauri IPC commands.
   - Never skip or relax tests to pass a build.
   - Never claim a feature works without running actual tests/builds and observing output.
3. **Change Management:**
   - Make surgical, well-scoped edits. Do not overwrite entire files blindly.
   - Preserve existing comments/docstrings unless modifying the documented behavior.
   - No silent `TODO`s: any deferred item must be logged in `project.md` with justification.

---

## 7. Prohibited Actions

The Builder Agent MUST NEVER:
- Publish a release, push a version tag, change updater endpoints, or rotate signing keys without explicit user approval. (Building the EXE/installer is approved; see §3.)
- Use `any` in TypeScript without a documented, narrow justification.
- Leave empty `catch (e) {}` blocks.
- Put mock/fake production data in shipping code paths.
- Create non-functional UI buttons ("dead controls").
- Use Emoji or Unicode symbols as UI icons.
- Hardcode hex colors outside `design.md` theme token definitions.
- Mutate `document-model` directly from UI components without going through `history-engine` commands (for undoable actions).
- Change architecture or entity schemas without updating [project.md](./project.md) / [entity.md](./entity.md) first.

---

## 8. AI MISTAKES — DO NOT REPEAT

> **Maintenance Rule:** Whenever the Builder Agent encounters and fixes a new bug or architectural mistake, it MUST append a new entry to this registry with a regression test. **Never delete historical entries without a documented reason.**

### Registry Entry Template
- **ID:** `ERR-XXX`
- **Error:** Short description of the mistake.
- **Root Cause:** Why it happened.
- **Correct Fix:** How it must be resolved.
- **Prevention Rule:** Rule to prevent recurrence.
- **Regression Test:** Exact test file/case that guards against it.
- **Affected Modules:** Packages/files impacted.

### Pre-Seeded Prevention Entries

| ID | Error | Root Cause | Correct Fix | Prevention Rule | Regression Test | Affected Modules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ERR-001` | Storing Fabric/Konva objects in Document Model or `.bayan` | Tight coupling UI/canvas library to persistence | Map canonical `Entity` <-> Adapter instance in `graphics-engine` | Never import rendering libs inside `document-model` or `file-engine` | `tests/unit/document-model/isolation.test.ts` | `document-model`, `graphics-engine`, `file-engine` |
| `ERR-002` | Rasterizing vector shapes when applying Artist/Cartoonist style | Using bitmap filters instead of procedural vector perturbation | Re-generate vector stroke/fill paths via Rough.js adapter using deterministic `seed` | Styles are pure render-time transforms; entity geometry stays vector | `tests/unit/graphics-engine/drawing-styles.test.ts` | `graphics-engine`, `document-model` |
| `ERR-003` | Installing vulnerable `xlsx@0.18.5` from npm | Using outdated npm registry package of SheetJS | Use Rust `calamine` + `rust_xlsxwriter` or verified SheetJS tarball | Audit every dependency source & CVE before `package.json` edit | `tests/integration/file-engine/excel-import.test.ts` | `file-engine`, `src-tauri` |
| `ERR-004` | **(Superseded 2026-11-26)** Building `.exe` installer prematurely | Running `tauri build` / bundler scripts without approval | Approval was granted; build only through `pnpm release:build` with signing env and a passing `guard-release` | Check §3 and [docs/RELEASING.md](./docs/RELEASING.md) before any release build | `guard-release` + `pnpm verify` | `apps/desktop`, `src-tauri` |
| `ERR-005` | Disconnected/broken connectors when moving shapes | Storing static `(x,y)` endpoints on `ConnectorEntity` | Store `startBinding` / `endBinding` entity IDs + anchor ports & recompute path | Update bound connectors inside `canvas-controller` transform pipeline | `tests/unit/canvas-controller/connector-binding.test.ts` | `canvas-controller`, `document-model` |
| `ERR-006` | Empty `catch` blocks hiding file/IPC failures | Swallowing async errors in Tauri `invoke` or parsers | Return typed `AppResult<T, AppError>` and surface toast/log | Lint rule / code review ban on empty `catch` | `tests/unit/file-engine/error-handling.test.ts` | All packages |
| `ERR-007` | Hardcoded LTR `left`/`right` or hex colors in React | Ignoring `design.md` tokens & logical CSS properties | Use `var(--token)` / Tailwind theme classes & `ps-`/`pe-`/`ms-`/`me-` | Review all UI PRs against `design.md` checklist | `tests/unit/ui-kit/theme-tokens.test.ts` | `ui-kit`, `apps/desktop` |
| `ERR-008` | Duplicated TypeScript interfaces across packages | Defining `Shape` or `Style` locally in UI and Engine | Import exclusively from `packages/shared-types` / `document-model` | Single-source-of-truth import rule | Typecheck across monorepo (`tsc --noEmit`) | All TS packages |


---

# PART II — ENHANCED BUILDER RULES (Revision 2)

> Added at user request to reduce errors and keep the project understandable. Details of tools/gates live in [project.md](./project.md) §11–§15 (not repeated here).

## 9. Working Loop (follow for EVERY task)

1. **Locate** the task ID (`P{phase}.{sub}.{n}`) in project.md. No task ID -> do not start; ask or log it.
2. **Read** the relevant package README, the entity definitions in [entity.md](./entity.md), and any matching recipe in `docs/recipes/`.
3. **Plan briefly** (3–6 bullets in the PR/commit description): files to touch, tests to add, risks.
4. **Write the failing test first** for logic (geometry, history, serialization, routing, parsers). UI: write a behaviour test via Testing Library.
5. **Implement** the smallest change. Pure logic in pure packages; side effects at edges.
6. **Run `pnpm verify`** (and `cargo` checks if Rust touched). Never report success without seeing it pass.
7. **Update docs**: package README, recipe, entity.md/project.md if a contract changed, registry if a bug was fixed.
8. **Report honestly**: what works, what was tested, what is not done. No claiming untested behaviour.

## 10. Pre-Commit / Pre-Done Checklist

- [ ] `pnpm verify` green (typecheck, lint, deps:check, tests, coverage gates, cargo clippy/test/deny).
- [ ] No new dependency without ADR + license check + Dependency Matrix row.
- [ ] No `any`, no `// @ts-ignore` (use `@ts-expect-error` with reason), no empty `catch`, no `console.log` in shipped code (use logger).
- [ ] No hardcoded `#hex` / `left`/`right` / emoji in UI (guard scripts pass).
- [ ] Every new command is registered in `CommandRegistry`, has shortcut/label/icon (Lucide) and a test (no dead controls).
- [ ] Every new entity field: `entity.md` updated, Zod schema updated, migration + fixture + serialization round-trip test added.
- [ ] Every undoable mutation goes through `history-engine`; undo restores deep-equal state (property test).
- [ ] New/changed UI works in Dark + Light and LTR + RTL; keyboard reachable; has `aria-label`/tooltip.
- [ ] Files ≤ 300 lines, functions ≤ 50 lines; otherwise split.
- [ ] Package README + recipe updated if a developer-facing workflow changed.
- [ ] Release changes: `pnpm verify` green, `guard-release` OK, version bumped consistently in `tauri.conf.json`, `Cargo.toml`, and `package.json`; signing key supplied via environment only.

## 11. Coding Conventions (concise, enforceable)

- **Result over throw** at module boundaries: `AppResult<T, AppError>`; `AppError` is a discriminated union with `code`, `message`, optional `cause`, `context`. Throw only for programmer errors (invariants), with `assertNever` in exhaustive switches.
- **Exhaustiveness:** every `switch` on a discriminated union ends in `assertNever(x)`.
- **Immutability:** document-model updates are immutable (e.g. Immer or structural copies — ADR); never mutate state in place from UI.
- **IDs & time injectable:** `createId()` / `now()` passed in or mocked, never called inline in pure logic.
- **Branded types** for `EntityId`, `AssetId`, `PageId`, `Pixels`/`WorldUnits` to prevent mix-ups (screen vs world coordinates).
- **No magic numbers:** constants in a named `constants.ts` with units in the name (`MIN_ZOOM`, `SNAP_THRESHOLD_PX`).
- **Logging:** structured, levelled, no user content in logs (privacy); errors logged once at the boundary that handles them.
- **Comments:** explain *why*; link ADR numbers. Public functions have TSDoc with an example for non-trivial APIs.
- **Rust:** `#![deny(warnings)]` in CI, `thiserror` for errors, no `unwrap()`/`expect()` outside tests (use `?`), commands are thin and delegate to testable modules.
- **React:** function components, logic in hooks/controllers, components stay presentational; no `useEffect` for derived state; memoize canvas-adjacent selectors.

## 12. Stop-and-Ask Triggers

Stop and ask the user (do not guess) when: a requirement conflicts between documents; a spike fails its success criterion and the fallback changes scope; a dependency needs a non-allow-listed license; a change would alter `.bayan` schema `MAJOR`; the user-visible design deviates from [design.md](./design.md); a release would publish to a real GitHub repository, change the updater endpoint, or rotate signing keys without explicit approval.

## 13. Debugging Protocol

1. Reproduce with a failing test (or fixture) first.
2. Find root cause (not symptom); write it in the registry entry.
3. Fix once, in the right layer; search the codebase for the same pattern (fix siblings).
4. Confirm test passes + `pnpm verify`; add registry entry + regression test path.
5. Never "fix" by loosening a test, widening a type to `any`, or catching-and-ignoring.

## 14. Extended Registry — Additional Pre-Seeded Entries

> Continues the table in §8 above. Same fields. Each regression-test path must exist before the entry is considered closed.

| ID | Error | Root Cause | Correct Fix | Prevention Rule | Regression Test | Affected Modules |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `ERR-009` | Mixing screen and world coordinates | Untyped `number` everywhere | Branded `Screen`/`World` point types; conversions only via `Camera` | Never pass raw numbers across the camera boundary | `canvas-controller/camera.property.test.ts` (screen->world->screen identity) | `canvas-controller`, `graphics-engine` |
| `ERR-010` | Undo does not restore exact state | Mutations bypass commands or commands store partial before-state | Commands capture full inverse; all edits through `history-engine` | Property test: execute then undo deep-equals original | `history-engine/undo.property.test.ts` | `history-engine`, `document-model` |
| `ERR-011` | One drag creates hundreds of undo entries | No command coalescing | `mergeKey` coalescing; commit on pointer-up | Continuous interactions use preview state then one command | `history-engine/coalesce.test.ts` | `history-engine`, `canvas-controller` |
| `ERR-012` | Save corrupts file on crash/power loss | Writing directly over the target | Write temp file -> flush -> atomic rename; keep last good copy | All writes go through `atomicWrite` helper | `file-engine/atomic-write.test.ts` + Rust `atomic_write` test with simulated failure | `file-engine`, `src-tauri` |
| `ERR-013` | Malicious/corrupt `.bayan` or SVG crashes app or runs script | Trusting input | Zod validation, size/entry-count limits (zip-bomb guard), path-traversal check on ZIP entries, SVG sanitization | Treat all imports as untrusted | `tests/integration/file-engine/malicious-inputs.test.ts` (zip-slip, bomb, `<script>`) | `file-engine`, `vector-exporter`, `src-tauri` |
| `ERR-014` | Orphan assets / missing assets after paste or delete | No reference counting | Asset GC on save based on references; missing-asset placeholder entity state | Assets referenced by ID only; GC tested | `file-engine/asset-gc.test.ts` | `file-engine`, `document-model` |
| `ERR-015` | Rough/Artist style flickers when zooming/panning | Re-seeding random per render | Deterministic `seed` stored per entity; cache by geometry hash | Never call `Math.random()` in render path | `graphics-engine/drawing-style-determinism.test.ts` | `graphics-engine` |
| `ERR-016` | Memory growth when switching pages / viewing PDFs | Listeners, bitmaps, adapter objects not disposed | `dispose()` contract on adapters; LRU bitmap cache | Every adapter/subscription returns a disposer; leak test | `tests/integration/memory/page-switch-leak.test.ts` | `graphics-engine`, `file-engine`, `apps/desktop` |
| `ERR-017` | Shortcut or command defined in 3 places and drifting | Duplicate action definitions | Single `CommandRegistry`; menus/palette/toolbar read it | No inline handler for user commands | `apps/desktop/command-registry.test.ts` (every command has handler, label, icon) | `apps/desktop`, `ui-kit` |
| `ERR-018` | Arabic text rendered disconnected or caret wrong | Treating text as LTR glyph runs | Use shaping-capable text path (ADR-010); `dir="auto"` | RTL text fixtures in visual tests | `tests/e2e/text-rtl.spec.ts` | `graphics-engine`, `apps/desktop` |
| `ERR-019` | Floating-point drift produces off-by-one-pixel geometry | Repeated transforms accumulating error | Store canonical values; derive matrices; compare with epsilon helpers | Use `approxEqual` in tests, never `===` on floats | `shared-types/geometry.property.test.ts` | `shared-types`, `canvas-controller` |
| `ERR-020` | Tests pass but only because mocks hide real behaviour | Over-mocking IPC/filesystem | Prefer real in-memory implementations/fakes; integration tests hit real Rust commands | Mock only at true external boundaries | `tests/integration/ipc/*.test.ts` | all |
| `ERR-021` | Feature added without scope approval | Agent "improves" silently | Only tasks in project.md; extras go to registry/backlog and ask | Stop-and-ask triggers (§12) | n/a (process rule, reviewed in PR checklist) | all |
| `ERR-022` | Giant god-file / god-store | Convenience growth | Split by feature folder; limits enforced by ESLint | max-lines & complexity rules | lint config test `scripts/check-lint-rules.test.ts` | all |
| `ERR-023` | Colour targets and chrome stayed small on projector screens | `html` font-size was tied to body text (13px), so every rem-based panel/swatch scaled down with it | Root is 16/18/21.6px per `data-ui-scale`; body keeps `--text-base-size` | Never put body text size on `html`; chrome sizes are rem, content text uses tokens | `apps/e2e/tests/ui-regressions.spec.ts` "interface scale enlarges colour targets..." | `ui-kit` tokens, toolbar, inspector |
| `ERR-024` | Artist/Cartoonist rounded rectangles rendered square corners | Rough.js adapter used the generic rectangle path and ignored `cornerRadius` | Build the rough drawable from a rounded path and cache it per radius | Style renderer must honour geometry props for every drawing preset | `packages/graphics-engine/src/style-renderer.test.ts` "rough rounded rectangles follow the radius and cache per radius" | `graphics-engine` |
| `ERR-025` | Language/theme/scale changed by the user were overwritten shortly after startup | Preferences were hydrated inside a React mount effect; a late or repeated backend reply reapplied startup defaults | Load preferences before mounting React and apply them once via `applyBootPreferences`; no hydration effect in `App` | Startup configuration is applied before first paint, never from a mount effect | `apps/desktop/src/app/bootstrap.test.ts`; E2E Arabic persistence assertion | `apps/desktop` bootstrap, app, i18n, stores |
| `ERR-026` | RTL minimap stayed on the inspector side and overlapped it | Minimap lived inside the canvas, which is forced LTR for coordinates, so `end-3` did not mirror | Portal the minimap to `document.body` so logical `end-*` follows chrome direction | Chrome-aligned overlays must live at the document root, outside forced-LTR canvas | E2E "Arabic chrome mirrors and keeps the minimap clear..." | `minimap`, `canvas-view` |
| `ERR-027` | One generic inspector card; rectangle radius and text typography could only be changed after drawing | Pre-draw inspection had no per-tool branches and entity builders ignored intended defaults | Tool-specific defaults panels (geometry, typography, colour) feed `drawDefaults` into the entity factories | Any style editable after selection must also be editable before drawing for creation tools | E2E "rectangle radius is set before drawing..."; `apps/desktop/src/stores/doc-store-text.test.ts` | `inspector`, `doc-store`, `doc-store-text-build` |
| `ERR-028` | Inspector subtitle clipped to "Defaults for the next obj..." | English hint was wider than the card header could fit next to its icon and close button | Shorter i18n copy ("Next object defaults") and a no-overflow regression assertion | New chrome copy must be checked at standard width in both locales | E2E subtitle `scrollWidth` assertion in `ui-regressions.spec.ts` | `i18n/en.json`, `inspector-header` |
| `ERR-029` | Minimap kept an English accessible name in Arabic UI | Literal `aria-label="Minimap"` instead of a translation lookup | Use the existing `app.view.minimap` key for label and title | Every user-visible or announced label comes from i18n | E2E Arabic minimap lookup by translated name | `minimap`, `i18n` |
| `ERR-030` | Lockfile shipped `cookie 0.18.2` with RUSTSEC-2026-0594 | Tauri's transitive dependency stayed on the unpatched release | Update the lock entry to patched `0.18.3` and keep the deny gate green | Re-run `cargo deny` after any lockfile/dependency change | `cargo deny check` clean for RUSTSEC-2026-0594 | `src-tauri` dependency lock |
| `ERR-031` | Opening another project left the store on the previous project's active page | `replaceActiveBundle` replaced `bundle` but never copied `bundle.document.activePageId`; the test reset had the same gap | Adopt the incoming document's `activePageId` on every bundle swap (`loadBundle`, `newProject`, reset) | Any whole-document swap must adopt its own active page and clear selection | `apps/desktop/src/stores/doc-store-pages.test.ts` "bundle swaps keep the active page in sync" | `apps/desktop` doc-store, pages |
| `ERR-032` | After opening another project, undo/redo could act through a stale engine | `replaceActiveBundle` constructed a NEW `HistoryEngine`, while store actions closed over the instance created with the store | Keep one engine and add `HistoryEngine.load(doc)` that swaps the document and clears both stacks | Never rebind an engine that existing action closures hold; swap state inside it | `packages/history-engine/src/engine.test.ts` "load() swaps documents and clears history on the same instance" | `history-engine`, `apps/desktop` doc-store |
| `ERR-033` | Pencil, ink, brush and highlighter all left the same plain line | `buildPath` rendered every path tool with one polyline/rough path; the tool choice only changed the icon | Per-tool geometry: sharp pen polyline, deterministic pencil jitter, Catmull-Rom ink, tapered brush ribbon, wide translucent highlighter, each with its own width/opacity | A drawing tool needs a distinct mark, not just a distinct icon; geometry is unit-tested | `packages/graphics-engine/src/path-geometry.test.ts`; E2E "each drawing tool commits a visibly distinct mark" | `graphics-engine`, `apps/desktop` path style |
| `ERR-034` | Pen could not build a point-to-point path like After Effects | Pen ran through the freehand drag branch, so it only committed sampled drag points | Dedicated pen draft: click adds a vertex, the cursor shows the pending segment, clicking near the first vertex closes, Enter/double-click commits, Escape or a tool switch cancels | Click-based tools own their draft state instead of reusing the drag sampler | E2E "pen connects clicked points..."; pen polyline test in `path-geometry.test.ts` | `apps/desktop` pen draft, `graphics-engine` |
| `ERR-035` | While drawing there was no stroke-accurate preview, so the mark could differ from the chosen size | Canvas overlays rendered only drag/selection boxes; freehand had no preview path using the tool style | Live preview uses the exact committed style: world width × camera zoom, same opacity, colour and per-tool geometry | An in-progress visual must be generated from the same style source as the committed entity | E2E "pen connects clicked points and its preview matches the committed width" (`data-preview-width`) | `canvas-view` overlays, path style |
| `ERR-036` | Colour panel showed Background, Stroke and My Colors and was pre-filled on a fresh install | The panel reused fixed CSS swatch rows plus a third section; there was no single user-owned palette | Two sections only (Background, Stroke); each has a + native picker; the saved list in localStorage starts empty, dedupes lowercase hex and survives reloads | User palettes start empty, grow only through an explicit +, and persist per device | E2E "colour panel starts empty and keeps user-added colours" | `toolbar` colour panel, custom colours, i18n |

## 15. Handoff Report Template (Builder -> User at each milestone)

```
Milestone: <name>   Phase: <n>   Tasks done: <IDs>
Verification: pnpm verify = PASS/FAIL (paste summary) | cargo checks = ...
Acceptance criteria: <criterion -> evidence (test name / screenshot / metric)>
Not done / deferred: <list with reason>
Registry updates: <ERR ids>
Decisions needing user input: <list>
Run it: install the NSIS build from `pnpm release:build`, or `pnpm dev` for development
```
