# Bayan Design — Master Project Plan & Architecture (`project.md`)

> **Role:** Master Blueprint, System Architecture, Dependency & ADR Registry, Repository Map, and Five-Phase Execution Plan.
> **Related Documents:** [design.md](./design.md) · [entity.md](./entity.md) · [agent.md](./agent.md)

---

## 1. Product Overview

**Bayan Design (بيان ديزاين)** is an **Offline-First Windows Desktop Creative Workspace** combining **Infinite Canvas Vector Graphics**, **Raster Assets**, and **Document Integration (PDF & Excel)** in a **Hybrid Editor + Vector First** architecture.

### 1.1 Goals & Non-Goals

| Goals (V1 Scope) | Non-Goals (Explicitly Excluded from V1) |
| :--- | :--- |
| Windows 10/11 Desktop Offline-First app | Cloud sync, real-time multiplayer, or SaaS login |
| Infinite Canvas with smooth Pan/Zoom, Grid, Snap, Rulers, Guides | macOS & Linux builds (architecture stays portable, deferred to `FUTURE`) |
| Grouped Horizontal Toolbar (Dock Top / Dock Bottom) | Full native PDF text/font rewriting inside arbitrary PDFs |
| Non-destructive Three Drawing Styles (`Architect`, `Artist`, `Cartoonist`) | Full Excel formula engine / spreadsheet clone |
| Portable `.bayan` container + SQLite autosave/recovery | Paid Authenticode code signing (unsigned build accepted; Tauri minisign signatures secure updates) |
| NSIS per-user installer + in-app updater via GitHub Releases (approved 2026-11-26) | MSI packaging and auto-start services |

---

## 2. System Architecture

```mermaid
flowchart TB
    UI["apps/desktop & packages/ui-kit (React, Tailwind, Radix, Lucide)"]
    Store["State & Orchestration (Zustand + canvas-controller)"]
    History["packages/history-engine (Undo/Redo Commands)"]
    Doc["packages/document-model (Single Source of Truth + Zod)"]
    Gfx["packages/graphics-engine (Adapter: Fabric.js v6 / SVG + Rough.js)"]
    Export["packages/vector-exporter (SVG / PNG / PDF / XLSX)"]
    File["packages/file-engine (.bayan ZIP + Document Parsers)"]
    Tauri["src-tauri (Rust: Tauri 2 Commands, FS, SQLite, ZIP, calamine)"]

    UI --> Store
    Store --> History
    History --> Doc
    Store --> Gfx
    Gfx --> Doc
    Store --> Export
    Export --> Doc
    Store --> File
    File --> Doc
    File <--> Tauri
    Export <--> Tauri
```

### 2.1 API Boundaries
- **UI -> Controller:** Dispatches user intents (`selectTool`, `commitTransform`, `setDrawingStyle`) to `canvas-controller`. Never mutates `document-model` directly.
- **Controller -> History -> Document Model:** All undoable mutations execute via `HistoryCommand` on `document-model`.
- **Graphics Engine -> Document Model:** Subscribes to `document-model` diffs and renders via an abstract `IRendererAdapter` interface. Swapping Fabric.js for Konva or custom WebGL/SVG requires changing only the adapter.
- **Frontend <-> Rust (`src-tauri`):** Typed Tauri `invoke` commands returning `AppResult<T, AppError>`. No local HTTP web server.

---

## 3. Technology Stack & Verified Dependency Matrix

> **Validation Note:** Versions/licenses below were checked against official documentation during planning. Any item marked `Needs Validation` MUST be benchmarked via a Phase 1 technical prototype before full adoption.

| Layer | Candidate | License | Commercial Safe | Status | Notes / Caveats |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Desktop Shell | **Tauri 2 + WebView2** | MIT / Apache-2.0 | Yes | **Confirmed** | WebView2 pre-installed on Win 11; free Microsoft runtime |
| Frontend Core | **React + TypeScript + Vite** | MIT | Yes | **Confirmed** | Strict TypeScript (`noImplicitAny`) |
| UI Primitives | **Tailwind CSS + Radix UI + shadcn/ui** | MIT | Yes | **Confirmed** | Accessible menus/flyouts/dialogs |
| Icons | **Lucide React** | ISC | Yes | **Confirmed** | Outline style only; zero emojis |
| State | **Zustand** | MIT | Yes | **Confirmed** | Lightweight reactive store |
| Validation | **Zod** | MIT | Yes | **Confirmed** | Runtime schema validation for `.bayan` |
| Vector Canvas | **Fabric.js v6** | MIT | Yes | **Needs Validation** | Rewritten in native TS; built-in `.toSVG()`; benchmark vs Konva/SVG in Phase 1 |
| Hand-Drawn Style | **Rough.js** | MIT | Yes | **Confirmed** | Native TS; outputs Canvas & vector SVG paths (non-destructive) |
| PDF Viewing | **PDF.js (`pdfjs-dist`)** | Apache-2.0 | Yes | **Confirmed** | Render PDF pages to offscreen tile/canvas |
| PDF Export/Annot | **pdf-lib** | MIT | Yes | **Needs Validation** | Maintenance stalled at `1.17.x`; prototype export quality in Phase 1/4 or pair with Rust |
| Excel Read/Write | **Rust `calamine` + `rust_xlsxwriter`** | MIT / Apache-2.0 | Yes | **Confirmed** | Avoids outdated/vulnerable npm `xlsx@0.18.5`; fast native Rust I/O |
| Local DB & ZIP | **Rust `rusqlite` + `zip`** | MIT / Apache-2.0 | Yes | **Confirmed** | Offline SQLite + portable `.bayan` ZIP |

---

## 4. Architectural Decision Records (ADRs)

| ID | Decision | Context | Alternatives | Reason & Consequences | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | **Document Model as Canonical Source of Truth** | Need library independence & clean `.bayan` serialization | Store Fabric JSON directly | Prevents vendor lock-in; enables deterministic Undo/Redo & SVG export | **Confirmed** |
| **ADR-002** | **Renderer behind an Adapter; Fabric.js v6 is the initial candidate, Rough.js for styles** (merged with former ADR-006 spike, see §13) | Need vector editability, transforms, & 3 drawing styles | Konva.js, PixiJS, Raw SVG/Canvas2D | Adapter keeps the choice reversible; Fabric v6 has native TS, transform handles, & SVG export; Rough.js keeps styles vector. Benchmark against §11.4 budgets in Phase 1 | **Needs Validation** |
| **ADR-003** | **`.bayan` as Portable ZIP + Local SQLite** | Need portable project files + crash recovery | Single SQLite `.bayan` file | ZIP separates binary assets cleanly (`assets/<sha256>`) and prevents autosave crashes from corrupting saved `.bayan` | **Confirmed** |
| **ADR-004** | **Rust `calamine` + `rust_xlsxwriter` for Excel** | `npm xlsx` is stuck at vulnerable v0.18.5 | SheetJS CDN tarball | Native Rust crates are MIT/Apache-2.0, actively maintained, and handle large workbooks off the UI thread | **Confirmed** |
| **ADR-005** | **No `.exe` Build Now + Desktop Launcher** | User explicitly deferred `.exe` packaging | `tauri build` NSIS/MSI | Builder provides a Desktop launcher (`Launch Bayan Design.bat`) running `tauri dev` until user approves `.exe` | **Superseded 2026-11-26 by ADR-016** |
| **ADR-016** | **NSIS per-user installer + Tauri updater via GitHub Releases** | User approved EXE, free/unlimited installer and complete update path on 2026-11-26 | MSI, Squirrel, custom updater server | NSIS `currentUser` avoids admin/UAC; Tauri minisign signing authenticates updates; GitHub Releases is free and unlimited; unsigned Authenticode accepted with documented SmartScreen warning. See [docs/RELEASING.md](./docs/RELEASING.md) and [ADR-016](./docs/decisions/ADR-016-windows-release.md) | **Confirmed** |

---

## 5. Repository Structure & Module Responsibilities

```text
BayanDesign/
├── apps/
│   └── desktop/                 # React app entry, Tauri shell integration, workspace layout
│       └── src-tauri/           # Rust backend: commands, SQLite, ZIP, calamine, FS adapter
├── packages/
│   ├── shared-types/            # Branded IDs, AppResult/AppError, common geometry/math types
│   ├── document-model/          # Canonical entities (entity.md), Zod schemas, migrations
│   ├── history-engine/          # Command pattern Undo/Redo stack + command coalescing
│   ├── canvas-controller/       # Tool state machine, hit-testing, snapping, connector binding
│   ├── graphics-engine/         # IRendererAdapter, Fabric.js v6 adapter, Rough.js style renderer
│   ├── file-engine/             # .bayan ZIP read/write, autosave/recovery, PDF/Excel bridges
│   ├── vector-exporter/         # SVG, PNG/JPG/WebP, PDF, XLSX export pipelines
│   └── ui-kit/                  # Design tokens CSS, Radix/shadcn primitives, Lucide wrappers
├── scripts/                     # Dev utilities, guard scripts (no-emoji, tokens, no-exe), Desktop launcher
├── docs/
│   ├── architecture/            # Diagrams, module map
│   ├── decisions/               # One file per ADR with measured spike results
│   ├── file-format/             # .bayan spec
│   └── recipes/                 # "How do I add a shape/tool/command/entity field…"
├── templates/                   # Starter .bayan files (COULD)
├── tests/
│   ├── unit/                    # Cross-package unit tests only; package unit tests are CO-LOCATED (foo.test.ts)
│   ├── integration/             # .bayan round-trip, IPC, PDF/Excel boundary tests
│   ├── e2e/                     # Desktop UI & workflow tests
│   └── fixtures/                # Sample .bayan, .pdf, .xlsx, .svg files
├── design.md
├── agent.md
├── entity.md
└── project.md
```

---

## 6. Five-Phase Execution Plan

### Dependency Map & Milestones

```mermaid
flowchart LR
    P1["Phase 1: Foundation & App Shell"] --> M1{"Milestone 1: Shell + Contrast + Proto OK"}
    M1 --> P2["Phase 2: Core Vector Canvas"]
    P2 --> M2{"Milestone 2: 60fps Infinite Canvas + CRUD"}
    M2 --> P3["Phase 3: Drawing & Editing Experience"]
    P3 --> M3{"Milestone 3: All Tools + 3 Styles + Inspector"}
    M3 --> P4["Phase 4: Documents, Storage & Export"]
    P4 --> M4{"Milestone 4: .bayan + PDF/Excel + Exports"}
    M4 --> P5["Phase 5: Quality, Perf & Windows Release Packaging"]
```

---

### PHASE 1 — FOUNDATION & ARCHITECTURE

1. **Objective:** Establish the monorepo, Tauri 2 + React/TS shell, Design System tokens, contrast verification, and technical prototypes (Fabric v6 + Rough.js benchmark, PDF.js/pdf-lib check).
2. **Scope:**
   - `MUST HAVE`: Monorepo workspace (`pnpm`), Tauri 2 + WebView2 shell, `ui-kit` with Dark/Light tokens from `design.md`, WCAG contrast check, Workspace 9-region layout skeleton, Top/Bottom dockable toolbar shell. (Desktop Launcher was the initial dev-mode substitute; superseded by ADR-016.)
   - `SHOULD HAVE`: Fabric v6 + Rough.js 5,000-object benchmark prototype; Theme preview in Settings.
   - `COULD HAVE`: RTL/LTR toggle preview in shell.
   - `FUTURE`: macOS/Linux CI targets.
3. **Sub-Phases:** `1.1` Repo & Tooling Setup · `1.2` Tauri 2 + Rust SQLite/FS Core · `1.3` Design System & Theme Engine · `1.4` Technical Prototypes & Benchmarks · `1.5` Desktop Launcher Setup.
4. **Detailed Tasks:**
   - Initialize `pnpm` workspaces (`apps/desktop`, `packages/*`) with strict `tsconfig.base.json`.
   - Configure Tauri 2 in `apps/desktop/src-tauri` with `rusqlite` local DB and structured `AppError`.
   - Implement CSS variables & Tailwind config in `packages/ui-kit` matching `design.md` Dark/Light tokens; run contrast audit script.
   - Build Workspace Shell (App Menu, Quick Actions, Dockable Horizontal Toolbar Top/Bottom, collapsible Layers & Inspector panels, Bottom Status Bar) using `lucide-react` only.
   - Run prototype benchmark for Fabric.js v6 + Rough.js (pan/zoom FPS at 1,000 and 5,000 objects) and record result in `project.md`.
   - Keep the optional `scripts/launch-desktop.bat` dev launcher for contributors (release install is the user-facing path).
5. **Required Components:** `apps/desktop`, `src-tauri`, `packages/shared-types`, `packages/ui-kit`, `scripts/launch-desktop.bat`.
6. **Dependencies:** Node/pnpm, Rust toolchain, WebView2 Runtime (pre-installed on Win 11).
7. **Deliverables:** Runnable Tauri 2 desktop window, verified theme tokens, benchmark report.
8. **Acceptance Criteria:**
   - App opens cleanly via Desktop Launcher without building `.exe`.
   - Dark Mode is default; toggling Light Mode persists across restarts.
   - Toolbar docks Top and Bottom cleanly; zero emojis in UI.
   - `pnpm typecheck` and `cargo check` pass with 0 errors.
9. **Test Strategy:** Unit tests for theme persistence & `AppResult` IPC; automated contrast check script; manual smoke launch via Desktop `.bat`.
10. **Risks:** Fabric.js v6 performance bottleneck on large Rough.js scenes -> mitigated by early 5k-object prototype & caching strategy.
11. **Estimated Complexity:** Medium.
12. **Definition of Done:** All Acceptance Criteria pass, ADR-002 validated, Milestone 1 signed off.
13. **Handoff Instructions for Builder Agent:** Read `design.md` and `agent.md` Section 3 first. Do NOT run `tauri build`. Deliver the Desktop `.bat` launcher as the primary way to run the app.

---

### PHASE 2 — CORE VECTOR CANVAS

1. **Objective:** Implement the canonical `document-model`, infinite coordinate camera, `IRendererAdapter` with Fabric.js v6, core vector shapes, paths, text, selection/transform, SVG compatibility, and spatial indexing.
2. **Scope:**
   - `MUST HAVE`: `document-model` + Zod schemas (`entity.md`), Infinite Canvas Pan/Zoom/Zoom-to-Fit/Zoom-to-Selection, Grid & Snap to Grid, Rulers & Guides, Smart Guides, Multi-select, Move/Rotate/Resize, Basic Shapes, Path & Text entities, Spatial Index (Quadtree/R-Tree) + Viewport Culling, SVG import/export foundation.
   - `SHOULD HAVE`: Frames (`FrameEntity`) with child clipping.
   - `COULD HAVE`: Custom SVG path boolean/edit helpers.
   - `FUTURE`: GPU/WebGL fallback renderer.
3. **Sub-Phases:** `2.1` Document Model & Zod Schemas · `2.2` Camera, Viewport & Spatial Index · `2.3` Graphics Engine Adapter · `2.4` Selection, Transform & Snapping · `2.5` SVG Round-Trip.
4. **Detailed Tasks:**
   - Implement all entity interfaces and Zod validators in `packages/document-model`.
   - Build `CameraController` (screen <-> world coordinate transforms, zoom limits `2%`–`6400%`).
   - Implement `RTree` / `Quadtree` spatial index in `canvas-controller` for O(log N) hit-testing & viewport culling.
   - Implement `FabricRendererAdapter` in `packages/graphics-engine` mapping `ShapeEntity`, `PathEntity`, `TextEntity`, `FrameEntity` without storing Fabric objects in `document-model`.
   - Implement Rulers, Grid, Guides, Smart Guides, and Multi-selection bounding box transforms.
5. **Required Components:** `packages/document-model`, `packages/graphics-engine`, `packages/canvas-controller`.
6. **Dependencies:** Phase 1 Milestone 1.
7. **Deliverables:** Interactive Infinite Canvas supporting vector creation, selection, transforms, snapping, and SVG serialization.
8. **Acceptance Criteria:**
   - Pan/Zoom maintains smooth interaction with 2,000+ vector entities via viewport culling.
   - Entities created/transformed in UI match `document-model` state 1:1.
   - SVG export -> re-import preserves geometry and transforms.
9. **Test Strategy:** Unit tests for coordinate math, spatial index queries, Zod validation, and entity isolation (`ERR-001`); integration tests for SVG round-trip.
10. **Risks:** Coordinate drift between Fabric viewport transform and `document-model` -> mitigated by single-source-of-truth camera matrix.
11. **Estimated Complexity:** High.
12. **Definition of Done:** All unit/integration tests pass; Milestone 2 verified.
13. **Handoff Instructions for Builder Agent:** Strictly enforce `ERR-001` (zero Fabric types in `document-model`). Use `entity.md` exact field names.

---

### PHASE 3 — DRAWING & EDITING EXPERIENCE

1. **Objective:** Build the complete grouped toolbars, flyouts, smart Connectors, freehand/pen tools, **Three Drawing Styles**, Properties Inspector, Layers Panel, Grouping, Alignment, Contextual Toolbar, Undo/Redo, and Keyboard Shortcuts.
2. **Scope:**
   - `MUST HAVE`: All 5 Tool Groups + Flyouts (`design.md` §7.2), `Arrows & Connectors` with element binding & auto-rerouting on move, `Pen / Pencil / Freehand / Brush / Highlighter / Eraser`, **Three Drawing Styles (`Architect`, `Artist`, `Cartoonist`)** non-destructive via Rough.js, Full Properties Inspector (Fill, Stroke, Opacity, Shadow, Gradients, Typography), Layers Panel, Group/Ungroup, Lock/Unlock, Align & Distribute, `history-engine` Undo/Redo, Cut/Copy/Paste/Duplicate, Keyboard Shortcuts, Contextual Toolbar.
   - `SHOULD HAVE`: Recently Used Tools & Favorites in toolbar.
   - `COULD HAVE`: Custom shape presets library.
   - `FUTURE`: Pressure-sensitive stylus tilt curves.
3. **Sub-Phases:** `3.1` History Engine · `3.2` Grouped Toolbars & Flyouts · `3.3` Connectors & Binding Graph · `3.4` Freehand & Three Drawing Styles · `3.5` Inspector, Layers & Shortcuts.
4. **Detailed Tasks:**
   - Implement `HistoryEngine` with command coalescing (`mergeKey` for drag/slider edits).
   - Build `ToolbarGroup` flyout menus, Overflow Menu, Recent Tools, and Top/Bottom docking state persistence.
   - Implement `ConnectorRouter` (Straight, Curved, Elbow, Orthogonal) with `AnchorBinding` updates when bound shapes move/resize (`ERR-005`).
   - Integrate `Rough.js` vector generator inside `graphics-engine` keyed by `drawingStyle.seed` so `Architect` / `Artist` / `Cartoonist` switch non-destructively (`ERR-002`).
   - Build Properties Inspector, Layers tree (drag-reorder, visibility, lock), Align/Distribute commands, and Contextual floating bar.
6. **Required Components:** `packages/history-engine`, `packages/canvas-controller`, `packages/graphics-engine`, `packages/ui-kit`, `apps/desktop`.
7. **Dependencies:** Phase 2 Milestone 2.
8. **Acceptance Criteria:**
   - Moving a shape automatically updates all bound Elbow/Orthogonal/Curved connectors.
   - Switching `Architect` <-> `Artist` <-> `Cartoonist` keeps the shape 100% vector-editable and deterministic across zoom.
   - Every editing action supports Undo/Redo cleanly.
9. **Test Strategy:** Unit tests for `HistoryEngine` undo/redo/coalescing, connector binding updates, and non-destructive style switching; E2E UI tests for toolbar docking & inspector edits.
10. **Risks:** Rough.js re-computation overhead during drag -> mitigated by caching generated rough paths keyed by `(entityId, geometryHash, drawingStyle)` and using simplified preview during active drag.
11. **Estimated Complexity:** High.
12. **Definition of Done:** All tools in `design.md` §7.2 functional (no dead buttons); Milestone 3 verified.
13. **Handoff Instructions for Builder Agent:** Every undoable mutation must go through `history-engine`. Never rasterize on style change.

---

### PHASE 4 — DOCUMENTS, STORAGE & EXPORT

1. **Objective:** Implement the portable `.bayan` file format, SQLite autosave/recovery, Asset Management, PDF import/rendering/annotation, Excel workbook import & table conversion, and all export pipelines (SVG, PNG/JPG/WebP, PDF, XLSX).
2. **Scope:**
   - `MUST HAVE`: `.bayan` ZIP save/load + `manifest.json` + `assets/<sha256>`, SQLite Recent Projects & Crash Recovery Autosave, Image import + Crop, PDF Import + Page Rendering (`PDF.js`) + Non-destructive Vector/Note Annotations, Excel Workbook Import (`calamine`) + Sheet/Range selection + `TableEntity` conversion, Exports: PNG/JPG/WebP, SVG, PDF (pages + vector overlays), XLSX (`rust_xlsxwriter`).
   - `SHOULD HAVE`: TXT / Markdown export/import for notes & text blocks; `.bayan` preview thumbnail generation.
   - `COULD HAVE`: Batch multi-page PDF export with frame-to-page mapping.
   - `FUTURE`: Cloud storage connectors.
3. **Sub-Phases:** `4.1` `.bayan` Container & Asset GC · `4.2` SQLite Autosave & Recovery · `4.3` PDF Pipeline · `4.4` Excel & Table Pipeline · `4.5` Multi-Format Exporters.
4. **Detailed Tasks:**
   - Implement Rust `.bayan` ZIP reader/writer with atomic temp-file swap (`write -> fsync -> rename`) to prevent file corruption.
   - Implement SQLite `autosave_snapshots` background job (every N seconds when dirty) + startup crash-recovery prompt.
   - Build `PdfPageEntity` renderer with offscreen tile cache & DPI-aware zoom rendering + lazy page unloading.
   - Build Rust `calamine` sheet/range parser -> `SpreadsheetEntity` -> `TableEntity` converter, plus `rust_xlsxwriter` exporter.
   - Build `vector-exporter` for SVG, high-DPI PNG/JPG/WebP, and PDF export.
5. **Required Components:** `packages/file-engine`, `packages/vector-exporter`, `apps/desktop/src-tauri`.
6. **Dependencies:** Phase 3 Milestone 3.
7. **Deliverables:** Complete offline save/open/recover workflow and all document import/export features.
8. **Acceptance Criteria:**
   - `.bayan` file saved on one machine/folder opens identically on another with all embedded images/PDFs intact.
   - Simulated crash recovers unsaved work from SQLite without corrupting the last `.bayan` file.
   - Excel `.xlsx` import -> range select -> Table conversion -> `.xlsx` export round-trips tabular data accurately.
   - PDF pages render crisply, accept vector/note annotations, and export cleanly.
9. **Test Strategy:** Integration tests for `.bayan` round-trip, sha256 asset integrity, atomic save, crash recovery, `calamine`/`rust_xlsxwriter`, and PDF rendering.
10. **Risks:** WebView2 memory spike on large multi-page PDFs -> mitigated by LRU page bitmap cache and unloading off-screen pages.
11. **Estimated Complexity:** High.
12. **Definition of Done:** All import/export boundaries respected and tested; Milestone 4 verified.
13. **Handoff Instructions for Builder Agent:** Respect document boundaries (no full PDF text-rewriting, no Excel formula clone). Use Rust `calamine` + `rust_xlsxwriter`.

---

### PHASE 5 — QUALITY, PERFORMANCE & RELEASE READINESS (NO `.exe` BUILD NOW)

1. **Objective:** Harden performance, memory, security, error handling, and full test coverage across large canvases and documents, then ship the approved Windows installer and updater.
2. **Scope:**
   - `MUST HAVE`: Large Canvas stress testing (5,000+ objects), Memory profiling & leak fixes (WebView2 + PDF cache), File integrity & corrupt-file recovery tests, Full Unit/Integration/E2E suite, Release/Beta documentation.
   - `APPROVED 2026-11-26`: Windows NSIS per-user installer, Tauri minisign signing, in-app auto-update via GitHub Releases, `.bayan` file association. Authenticode signing remains optional.
3. **Sub-Phases:** `5.1` Performance & Memory Optimization · `5.2` Security & File Integrity Audit · `5.3` Full Automated Test Suite · `5.4` Beta Readiness & Documentation · `5.5` Windows Release Packaging & Updater.
4. **Detailed Tasks:**
   - Profile memory & frame times on 5,000-entity canvases + 50-page PDFs; tune Quadtree & LRU caches.
   - Fuzz-test `.bayan` loader with truncated/corrupt ZIPs and invalid schemas to ensure graceful `FileLoadError` handling.
   - Verify all Tauri capability permissions (principle of least privilege in `tauri.conf.json`).
   - Run full Unit, Integration, and E2E suites; fix any regressions and update `agent.md` registry.
   - **Packaging Hold:** Document exact `tauri build` / NSIS / Code Signing checklist as **ready-to-execute only when the user explicitly requests `.exe` creation**.
5. **Required Components:** `tests/unit`, `tests/integration`, `tests/e2e`, `scripts/launch-desktop.bat`.
6. **Dependencies:** Phase 4 Milestone 4.
7. **Deliverables:** Verified test reports, performance benchmark report, updated docs, working Desktop Launcher.
8. **Acceptance Criteria:**
   - 0 critical/high bugs; 0 unhandled exceptions; all automated tests pass.
   - App launches smoothly from Desktop Launcher without `.exe`.
   - `.exe` is NOT built unless user explicitly says to build it.
9. **Test Strategy:** Automated Vitest + `cargo test` + Playwright/WebDriver E2E + manual Beta checklist.
10. **Risks:** Unbounded memory growth in long sessions -> mitigated by strict cache eviction & disposal hooks on page switch.
11. **Estimated Complexity:** Medium.
12. **Definition of Done:** Beta Acceptance Criteria met; user can run Bayan Design from Desktop Launcher; awaiting user's future command for `.exe` packaging.
13. **Handoff Instructions for Builder Agent:** Stop before any `tauri build` / `.exe` packaging step. Present test results and Desktop Launcher usage to the user.

---

## 7. Security, Testing & Release Strategy

- **Security (Offline-First):** Tauri 2 minimal capabilities/CSP, no remote code execution, sanitized SVG import (strip `<script>` and event handlers), atomic file writes, SHA-256 asset verification.
- **Testing Pyramid:** Unit (`packages/*`, Rust crates) -> Integration (`.bayan` I/O, IPC, PDF/Excel) -> E2E (Canvas workflows, Toolbar docking, Theme switching).
- **Release Policy (updated 2026-11-26, supersedes the earlier NO-EXE override):** Ship a **NSIS per-user Windows installer** built from `apps/desktop/src-tauri` via `pnpm release:build`. Tauri 2 updater artifacts are the setup `.exe` plus its `.exe.sig` (signed with Tauri minisign) and are published to **GitHub Releases**; the app checks `latest.json` at startup and from Settings. Signing secrets live only in GitHub Actions secrets and the local git-ignored `.tauri-keys/`. No release is published without the user's repository details and approval. Full procedure: [docs/RELEASING.md](./docs/RELEASING.md).

---

## 8. Current Project Status & Builder Agent Handoff

- **Current Stage:** **Phase 3 (Drawing & Editing Experience) — COMPLETE (Milestone 3 verified).** Phase 4 next.

### Phase 3 Report (Milestone 3)

```
Milestone: Drawing & Editing Experience   Phase: 3
Tasks done: P3.1 (done early in P2), P3.3, P3.4, P3.5, P3.2 partial (CommandRegistry
  already drives toolbar/menus/palette since Phase 1; recent/favorites are SHOULD)
Verification: pnpm verify = PASS (173 vitest tests, 5/5 Playwright E2E incl. perf,
  cargo gates green)
Acceptance criteria:
  - Moving a shape auto-updates bound connectors -> VERIFIED BY TEST
    (connector-router.test.ts rerouteBoundConnectors; doc-store composite
    move-with-reroute command keeps one undo entry)
  - Architect <-> Artist <-> Cartoonist keeps geometry vector + deterministic
    -> VERIFIED BY TEST (style-renderer.test.ts determinism via seed; ERR-002
    non-destructive switch via updateDrawingStyleCommand; Rough OpSets -> SVG
    path conversion keeps everything vector)
  - Every editing action supports undo/redo -> VERIFIED (all mutations flow
    through HistoryEngine commands; E2E undo/redo smoke passes)
  - All tools in design.md §7.2 functional -> VERIFIED: shape tools create
    entities (E2E), freehand family draws PathEntities, eraser deletes,
    connectors route, select/hand pan/select, style switcher works. Command
    registry integrity test enforces no dead controls.
Not done / deferred: boolean ops (ADR-007 deferred to Phase 5 with rationale),
  masks, components/symbols (entity schema planned §10.3), minimap, find/
  select-similar, custom shape presets, pressure/tilt curves, shape recognition,
  measurement annotations — C/F priority tiers per §10 scope control.
Registry updates: none new (E2E-caught toolbar/i18n/shortcut bugs fixed in
  Phase 2 with regression coverage).
Decisions needing user input: none.
Run it: double-click "Launch Bayan Design.bat" (no .exe built).
```

Known gaps after Phase 3: boolean ops/masks/components (C/F tiers), pressure
sensitivity, minimap, find/similar, recent-tools tracking. Multi-select exists
in store but marquee/shift-click selection lands with the Layers drag-reorder in
Phase 5 polish.

### Phase 2 Report (Milestone 2)

```
Milestone: Core Vector Canvas   Phase: 2
Tasks done: P2.1, P2.2, P2.3, P2.4, P2.5 + P3.1 (history engine pulled forward)
Verification: pnpm verify = PASS (160 vitest tests, 5/5 Playwright E2E tests,
  cargo fmt/clippy/test/deny green, guards green)
Acceptance criteria:
  - Pan/Zoom smooth with 2,000+ entities -> VERIFIED BY E2E: 2,500 entities
    panning at 60 FPS (dev overlay sampling; budget 55@2k, 45@5k-culled)
  - UI-created entities match document-model 1:1 -> VERIFIED BY E2E + unit
    (drag-create flows through HistoryEngine commands; entity count/selection
    verified via __bayanDebug + store tests)
  - SVG export -> re-import preserves geometry -> VERIFIED BY TEST
    (svg-roundtrip.test.ts: rect/circle/text + sanitization, ERR-013)
  - Rulers & guides -> rulers VERIFIED (camera-derived tick strips); guides UI
    deferred to P3.5 (snapping ENGINE is done and property-tested)
  - Multi-select -> PARTIAL: single-select + delete/nudge work E2E;
    shift-click multi-select lands in P3.5 with the Layers panel
  - Spatial index -> rbush property-tested (ADR-012); hit-test currently uses
    painter-order scan (2000+ entities fine at 60fps); index wiring lands P5 tuning
  - Node editing foundations -> PathPoint model with mirrored-handle invariant
    validated in schema tests; interactive node editing is P3
Not done / deferred: shift-click multi-select + guides UI + interactive node
  editing + index-wired hit-testing (all scheduled P3/P5, tracked above)
Registry updates: ULID time-digit reversal caught by round-trip test (ADR-013);
  E2E caught 5 real bugs this phase (tool button = popover trigger, unprefixed
  i18n keys, Ctrl+letter case mismatch, ui-store zoom decoupled from camera,
  lost selection-count effect) — all fixed with regression coverage.
Decisions needing user input: none.
Run it: double-click "Launch Bayan Design.bat" (no .exe built). E2E:
  `pnpm dev` then `pnpm --filter @bayan/e2e exec playwright test`.
```

Known gaps after Phase 2: shift-click multi-select, guides overlay UI, interactive node editing, index-wired hit-testing, ruler unit options — scheduled P3.

### Phase 1 Report (Milestone 1)

```
Milestone: Foundation & App Shell   Phase: 1
Tasks done: P1.1 (repo+tooling), P1.2 (Tauri+Rust core), P1.3 (design system), P1.4 (shell), P1.5 (launcher+docs), P1.x spikes
Verification: pnpm verify = PASS (typecheck 0 errors, lint 0 problems, deps:check green,
  guards green incl. WCAG contrast, 56 tests pass, cargo fmt/clippy -D warnings/test --workspace green)
Acceptance criteria:
  - App opens cleanly without building .exe -> VERIFIED: bayan-desktop.exe ran via `pnpm dev`
    (screenshot 2026-11-21 03:37; window: menu bar, quick actions, grouped toolbar with copper
    active state, Layers/Pages/Inspector panels, grid canvas, status bar). Launcher created and
    toolchain checks verified.
  - Dark Mode default; Light persists -> VERIFIED BY TEST (ui-store + theme engine tests; prefs
    persisted to SQLite via preferences service; validated on load).
  - Toolbar docks Top/Bottom cleanly; zero emojis -> VERIFIED BY TEST (dock command+store test;
    scripts/check-no-emoji green over all UI sources).
  - pnpm typecheck + cargo check 0 errors -> VERIFIED (strict TS project references; clippy -D warnings).
Performance calibration (§11.4, this machine):
  - rbush spatial index: 1,000 viewport queries over 100k boxes = ~0.13 ms/query (19x brute force). ADR-012.
  - pdf-lib 5,000 vector ops + save = 112 ms. ADR-011.
  - Vite dev server cold start + tauri dev: first Rust build ~4 min (one-time); subsequent runs incremental.
  - Real-FPS budgets (pan/zoom) measure in Phase 2 on the live canvas via the Dev overlay.
Not done / deferred: Storybook (SHOULD, optional), real-FPS canvas budgets (Phase 2),
  ADR-007 boolean-ops spike (deferred with rationale, Phase 3), Turborepo (not needed).
Registry updates: none new (ERR-001..022 pre-seeded; ULID reversal bug caught by new tests —
  documented in ADR-013, guarded by ulid.test.ts round-trip).
Decisions needing user input: none blocking (see §17: text-muted token adjustment was pre-lock
  tuning permitted by design.md §2.5).
Run it: double-click "Launch Bayan Design.bat" on the Desktop (no .exe built).
```

### Known gaps after Phase 1
- Undo/Redo and File menu items render **disabled** (history engine = Phase 3.1, `.bayan` files = Phase 4). Honest disabled state, never dead controls.
- cargo-deny runs when installed; `pnpm rust:check` prints a visible SKIPPED warning if absent.
- Contextual toolbar (region 8) intentionally absent until selections exist (Phase 3).


---

# PART II — PLAN HARDENING (Revision 2)

> **Revision 2 (user-requested):** expanded feature set, quality-engineering framework, automated error prevention, testing-library selection, and developer-comprehension rules.
> Anything added here beyond the original brief is marked **[ADDED R2]** so nothing enters scope silently. If R2 sections conflict with Part I, **R2 wins** and Part I must be corrected by the Builder in the same change.

## 9. Developer Comprehension Principles ("Not a Salad Bowl")

The project must be understandable and editable by any developer without the original author. These are binding rules:

1. **One concept, one home.** Every concept (e.g. "connector routing") lives in exactly one package/folder. See the Module Map below.
2. **Every package has a `README.md`** with: Purpose · Public API · What it must NOT import · How to test · Gotchas. (README files inside packages are permitted; the *four root documents* rule applies to root-level planning docs only.)
3. **Public API only through `index.ts`.** No deep imports across packages (enforced by tooling, §11).
4. **Size limits:** files ≤ 300 lines, functions ≤ 50 lines, cyclomatic complexity ≤ 10 (enforced by ESLint). Exceeding needs a written justification comment.
5. **Naming:** `PascalCase` types/components, `camelCase` functions, `kebab-case` files, `SCREAMING_SNAKE` constants, Rust `snake_case`. Commands are verbs (`moveEntities`), queries are nouns (`getSelection`).
6. **Pure core, thin shell.** Geometry, routing, history, serialization = pure functions (no DOM, no Tauri, no React). Side effects only at edges. This is what makes them testable and understandable.
7. **Comments explain *why*, types explain *what*.** Non-obvious algorithms link to the ADR or a reference.
8. **"How do I…?" recipes** are kept in `docs/recipes/` (e.g. *Add a new shape*, *Add a new tool*, *Add a new entity field + migration*, *Add a Tauri command*, *Add an export format*). Each recipe lists the exact files to touch, in order, and the tests to add.
9. **Glossary** (below) is the shared vocabulary; code and docs must use these terms.

### 9.1 Glossary

| Term | Meaning |
| :--- | :--- |
| **World coordinates** | Unbounded canvas space (float64). Stored in the document. |
| **Screen coordinates** | Pixels in the viewport. Never stored. |
| **Camera** | `{x, y, zoom}`; maps world <-> screen. |
| **Entity** | Any object on a page (shape, path, text, image, connector…). |
| **Command** | A reversible user mutation (history entry). |
| **Tool** | A state machine interpreting pointer/keyboard input into Commands. |
| **Adapter** | Code translating Document Model <-> a rendering library. |
| **Drawing Style** | Architect / Artist / Cartoonist render-time look. |
| **Binding** | Connector endpoint attached to an entity anchor. |
| **Snapshot** | Named restore point of a page/document (version history). |

### 9.2 Decision Flow for "Where does my code go?"

```mermaid
flowchart TD
    A["New code"] --> B{"Touches DOM / React / Tauri?"}
    B -- No --> C{"Changes document data?"}
    C -- Yes --> D["document-model (+ history-engine command)"]
    C -- No --> E{"Geometry / input logic?"}
    E -- Yes --> F["canvas-controller (pure functions)"]
    E -- No --> G["shared-types / utility"]
    B -- Yes --> H{"Draws on canvas?"}
    H -- Yes --> I["graphics-engine adapter"]
    H -- No --> J{"Disk / OS / DB?"}
    J -- Yes --> K["src-tauri (Rust) via typed command + file-engine wrapper"]
    J -- No --> L["ui-kit component or apps/desktop feature folder"]
```

### 9.3 Detailed Layout of `apps/desktop` (feature-folder style)

```text
apps/desktop/src/
├── main.tsx                  # Bootstrap only
├── app/                      # Providers, router-less shell, error boundary
├── features/                 # One folder per user-facing feature
│   ├── toolbar/              # components/ hooks/ model/ (state) tests/
│   ├── inspector/
│   ├── layers/
│   ├── canvas-view/          # Mounts graphics-engine; no business logic
│   ├── command-palette/
│   ├── pages-panel/
│   ├── history-panel/
│   ├── assets-panel/
│   ├── settings/
│   └── dev-tools/            # Debug overlay (dev builds only)
├── services/                 # Typed wrappers around Tauri invoke (only place that calls invoke)
├── stores/                   # Zustand stores (UI state only, never document truth)
└── i18n/                     # ar.json, en.json
```
Rule: a feature folder may import `packages/*` and `services/`, never another feature's internals.

## 10. Expanded Feature Catalogue [ADDED R2]

Priority legend: **M** = MUST (V1) · **S** = SHOULD (V1 if capacity) · **C** = COULD · **F** = FUTURE. Phase = where it is built. Original-brief features are in Part I; items below are *additions*.

| # | Feature | Pri | Phase | Notes / Boundary |
| :-- | :--- | :-: | :-: | :--- |
| 1 | **Command Palette (Ctrl+K)** — search every tool/command/setting | M | 3 | Commands registered in one `CommandRegistry`; palette, menus, shortcuts all read it (no duplicated actions) |
| 2 | **Customizable keyboard shortcuts** + shortcut cheat-sheet overlay (`?`) | S | 3 | Conflict detection; stored in SQLite prefs |
| 3 | **Node/Path Editing tool** (add/remove/convert anchors, handles) | M | 2–3 | Core to vector-first identity |
| 4 | **Boolean operations** (union, subtract, intersect, exclude) | S | 3 | Needs library validation (ADR-007) |
| 5 | **Clipping masks** | S | 3 | Via `FrameEntity`/mask reference, non-destructive |
| 6 | **Object snapping** (edges, centers, equal spacing, angle snap 15°/45°) | M | 2 | Smart Guides superset |
| 7 | **Reusable Components / Symbols** (master + instances w/ overrides) | S | 3 | New entities §10 of entity.md |
| 8 | **Shared Styles & Color Swatches** (document palette, named styles) | S | 3 | Edit once, update everywhere |
| 9 | **Eyedropper** + recent colors + contrast checker in color picker | S | 3 | |
| 10 | **Minimap / Navigator** panel | S | 3 | Uses spatial index |
| 11 | **Find on canvas** (search text, names, tags) + **Select similar** | S | 3 | |
| 12 | **Version history / Snapshots** (manual + automatic) | S | 4 | SQLite-backed; restore creates a new snapshot first (no data loss) |
| 13 | **Local Comments threads** (author, resolved flag) | C | 4 | Offline only; no accounts |
| 14 | **Export presets & slices** (named export regions, scale @1x/2x/3x) | S | 4 | |
| 15 | **Drag-and-drop & clipboard import** (image, SVG, text, Excel cells -> Table) | M | 4 | Clear error if type unsupported |
| 16 | **Multi-document tabs** + Recent Projects + Pinned | S | 4 | |
| 17 | **Templates** (starter canvases: flowchart, wireframe, board) | C | 4 | Plain `.bayan` files in `templates/` |
| 18 | **Freehand stabilizer / smoothing** + pressure support (pen/stylus via Pointer Events) | S | 3 | |
| 19 | **Shape recognition** ("perfect shape") for freehand | C | 3 | Off by default |
| 20 | **Measurement / dimension annotations** (Architect style) | C | 3 | |
| 21 | **Non-destructive image adjustments** (brightness, contrast, blur, crop) | C | 4 | Stored as params, never baked |
| 22 | **Presentation mode** (frames as slides, arrow keys) | C | 4 | |
| 23 | **Auto-layout / tidy-up** (distribute grid, align to flow) | F | — | Deferred |
| 24 | **i18n: Arabic + English UI**, full RTL chrome | M | 1 | Arabic/BiDi text in canvas: **S** (Needs Validation) |
| 25 | **Diagnostics bundle** (export logs + environment, no user content) | S | 5 | Helps support without telemetry |
| 26 | **Developer Mode** (FPS/memory overlay, entity inspector, command log) | M | 1–2 | Dev builds only; huge for comprehension & debugging |
| 27 | **Headless CLI export** (`bayan-cli export file.bayan --svg`) | F | — | Possible because file/exporter are pure packages |
| 28 | **Plugin API** | F | — | Do not design until V1 stable |
| 29 | **macOS / Linux** | F | — | Architecture stays portable |
| 30 | **Cloud sync / collaboration** | F | — | Explicit non-goal for V1 |

**Scope control:** all **M** items are mandatory for Beta. **S** items are scheduled after each phase's M items pass acceptance. **C/F** never block a milestone.

## 11. Quality Engineering Framework [ADDED R2]

### 11.1 Defence in Depth (each layer catches a different class of error)

```mermaid
flowchart LR
    A["Types (strict TS, Zod, Rust types)"] --> B["Lint + boundary rules"]
    B --> C["Unit + property tests"]
    C --> D["Integration + contract tests"]
    D --> E["E2E + visual regression"]
    E --> F["Perf budgets + benchmarks"]
    F --> G["Manual beta checklist"]
```

### 11.2 Testing & Tooling Library Selection

> Status key: **Confirmed** = widely established and fits stack; **Needs Validation** = must be proven in a Phase 1 spike (versions/Windows behaviour not yet verified in this planning pass — Builder must check official docs and pin versions, never guess).

| Purpose | Choice | Why | Status |
| :--- | :--- | :--- | :--- |
| Unit / integration runner (TS) | **Vitest** | Native Vite integration, fast, TS-first, watch mode | Confirmed |
| Component tests | **@testing-library/react** + **@testing-library/user-event** + `jsdom` (or `happy-dom`) | Tests behaviour not implementation | Confirmed |
| Property-based tests | **fast-check** | Finds edge cases in geometry, history, serialization round-trips | Confirmed |
| Schema/contract tests | **Zod** + golden fixtures | Validates `.bayan` structure | Confirmed |
| Snapshot of serialized output | Vitest `toMatchSnapshot` / `toMatchFileSnapshot` (small, reviewed) | Catches accidental format changes | Confirmed |
| E2E (UI in WebView2) | **Playwright** (connecting to WebView2 via CDP) *or* **tauri-driver + WebDriver** | Tauri provides WebDriver support; Playwright offers better DX | **Needs Validation** (spike decides; ADR-008) |
| Visual regression | Playwright screenshot comparison (canvas + UI, both themes) | Detects design drift | Needs Validation |
| Accessibility tests | **axe-core** (`vitest-axe` / `@axe-core/playwright`) | Automated a11y checks | Confirmed |
| Rust unit tests | built-in `cargo test` | | Confirmed |
| Rust property tests | **proptest** | Fuzz-like testing of ZIP/format parsing | Confirmed |
| Rust snapshot tests | **insta** | Reviewable output snapshots | Confirmed |
| Rust lint/format | `clippy` (deny warnings) + `rustfmt` | | Confirmed |
| Rust dependency audit | **cargo-deny** (licenses + advisories + bans) + **cargo-audit** | Enforces license policy automatically | Confirmed |
| JS dependency audit | `pnpm audit` + **license-checker** (or `license-checker-rseidelsohn`) with allow-list | Blocks GPL/AGPL | Confirmed |
| Lint | **ESLint** (typescript-eslint strict, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `eslint-plugin-boundaries` or `no-restricted-imports`) | | Confirmed |
| Format | **Prettier** (or Biome — pick one in ADR-009, never both) | | Confirmed |
| Architecture boundary check | **dependency-cruiser** | Fails CI if `file-engine` imports `graphics-engine`, cycles, deep imports | Confirmed |
| Dead code / unused deps | **knip** | Prevents "salad" of unused exports/packages | Confirmed |
| Git hooks | **Husky + lint-staged** | Run lint/format/typecheck on commit | Confirmed |
| Commit convention | **commitlint** (Conventional Commits) | Readable history | Confirmed |
| Component workshop | **Storybook** (ui-kit only, both themes + RTL) | Develop/document UI in isolation | Should (optional) |
| Perf benchmarks | Vitest `bench` + custom FPS harness | Budgets in §11.4 | Confirmed |
| Bundle size guard | **size-limit** | Stops silent bloat | Should |
| API docs | **TypeDoc** (public API of each package) | Generated reference | Should |
| Coverage | Vitest `v8` coverage; `cargo-llvm-cov` | Gates in §11.3 | Confirmed |
| Monorepo task runner | **pnpm workspaces** + `pnpm -r` scripts (consider **Turborepo** only if build times demand — ADR) | Avoid extra tools | Confirmed |

### 11.3 Quality Gates (all must pass before a phase milestone)

| Gate | Threshold |
| :--- | :--- |
| `pnpm typecheck` | 0 errors, `strict` on |
| `pnpm lint` | 0 errors, 0 warnings |
| `pnpm deps:check` (dependency-cruiser + knip) | 0 violations |
| `pnpm test` coverage | `document-model`, `history-engine`, `canvas-controller`, `file-engine`: **≥ 90% lines/branches**; other packages ≥ 70% |
| `cargo clippy -- -D warnings`, `cargo test`, `cargo deny check` | pass |
| License check | Only allow-listed: MIT, Apache-2.0, BSD-2/3, ISC, MPL-2.0 (dynamic use only, review), Zlib, Unicode, CC0 |
| A11y (axe) | 0 serious/critical on main screens, both themes |
| E2E smoke | App launches via Desktop Launcher; create-draw-save-reopen passes |
| Perf budgets (§11.4) | Within budget on reference machine |

### 11.4 Performance Budgets (initial targets — to be calibrated in Phase 1 spike; mark real numbers in Decisions Log)

| Scenario | Target |
| :--- | :--- |
| Pan/zoom with 2,000 visible entities | ≥ 55 FPS (p95 frame ≤ 20 ms) |
| Pan/zoom with 5,000 total entities (culled) | ≥ 45 FPS |
| Select + move 500 entities | pointer-to-paint ≤ 50 ms |
| Open `.bayan` with 5,000 entities + 20 images | ≤ 3 s |
| Autosave of that doc | Non-blocking (UI frame never > 50 ms) |
| Undo/redo single command | ≤ 16 ms |
| 50-page PDF open | first page ≤ 1.5 s; memory cap via LRU |
| Cold start to interactive | ≤ 3 s |
These are *hypotheses* (Needs Validation), not promises.

### 11.5 Test Taxonomy & Folder Convention

- **Co-located unit tests:** `foo.ts` + `foo.test.ts` next to it (easier for developers to find). `tests/` at root holds only cross-package integration, e2e, fixtures.
- **Property tests required for:** transforms (apply∘inverse = identity), camera screen↔world round-trip, history (execute→undo restores deep-equal document), serialization (serialize→parse deep-equal), spatial index (query equals brute force), connector routing (endpoints always on anchors).
- **Golden fixtures** (`tests/fixtures/`): minimal and large `.bayan`, corrupted ZIP, wrong schema version, SVG with `<script>`, encrypted PDF, huge XLSX, RTL text sample.
- **Determinism:** random seeds fixed in tests; time/ID generators injectable.
- **Test naming:** `it("does X when Y")`. Bug fixes always start with a failing test (see `agent.md` regression rule).

## 12. Automated Error-Prevention Guardrails [ADDED R2]

| Risk | Automated guard |
| :--- | :--- |
| Layer violations (UI touching file I/O) | dependency-cruiser rules + `no-restricted-imports` (`@tauri-apps/api` only in `services/`) |
| Rendering lib leaking into model | Lint rule: `fabric`, `roughjs` importable only inside `graphics-engine` |
| Duplicate types | knip + single-export convention in `shared-types`; code review checklist |
| Invalid persisted data | Zod parse on every load; `unknown` at boundaries |
| Lost data on crash | Atomic writes, autosave to SQLite, recovery test with simulated kill |
| Unhandled promise / IPC errors | ESLint `no-floating-promises`, `no-misused-promises`; typed `AppResult` |
| Hardcoded colors / left-right CSS | Stylelint-style check (custom ESLint/regex script `scripts/check-tokens`) fails on `#hex` outside token files and on `left:/right:/margin-left` in UI |
| Emoji / unicode icons | Script `scripts/check-no-emoji` scans `.ts/.tsx/.css` for emoji ranges |
| Unapproved dependency | CI compares `package.json`/`Cargo.toml` against Dependency Matrix; new entries require ADR |
| Unverified or unsigned release shipped | `pnpm release:build` runs `pnpm verify` first; `scripts/guard-release.mjs` enforces NSIS `currentUser`, updater artifacts, icons, and a signing pubkey; secrets are never stored in the repo |
| Dead buttons | E2E "no dead controls" test iterates toolbar registry: every registered command must have a handler and a test |
| Schema drift | Snapshot tests on serialized fixtures + migration tests |
| Regressions | Each registry entry in `agent.md` links a regression test; CI verifies the test file exists |

Single command to run everything locally: `pnpm verify` (typecheck + lint + deps:check + test + `cargo` checks). Builder must run it before declaring any task done.

## 13. Technology Additions & Open Validation Spikes [ADDED R2]

Spikes are time-boxed experiments in Phase 1; results go to the Decisions Log with measured numbers.

| ADR | Question | Candidates | Success criterion | Status |
| :--- | :--- | :--- | :--- | :--- |
| ADR-006 | *(Spike for ADR-002)* Renderer: Fabric v6 vs Konva vs custom SVG/Canvas | Fabric.js v6, Konva, hand-rolled Canvas2D + own hit-test | Meets §11.4 budgets; clean adapter; export fidelity. Result is recorded under ADR-002 | **Confirmed** (docs/decisions/ADR-006-renderer.md; real-FPS check in Phase 2) |
| ADR-007 | Boolean path ops library | `paper.js` (path ops), `polybooljs`, `clipper` WASM ports; or Rust crate (`geo`, `i_overlay`) | Correct on curves, license OK, speed | Deferred to Phase 3 with rationale (docs/decisions/ADR-007-boolean-ops.md) |
| ADR-008 | E2E driver for Tauri on Windows | Playwright via WebView2 CDP vs tauri-driver (+msedgedriver) | Stable in CI-like local run; can drive canvas | **Confirmed** (Playwright CDP; first E2E validates, docs/decisions/ADR-008) |
| ADR-009 | Formatter | Prettier vs Biome | One tool, consistent output | **Confirmed** (Prettier, docs/decisions/ADR-009) |
| ADR-010 | Text layout / BiDi on canvas | Native canvas text vs DOM overlay editing | Arabic shaping + RTL caret correct | **Decided**: canvas fillText render + DOM overlay editing (validation fixture in Phase 2, docs/decisions/ADR-010) |
| ADR-011 | PDF export strategy | `pdf-lib` vs Rust PDF crate (e.g. `printpdf`, `lopdf`) vs SVG→PDF | Vector fidelity; licenses; maintenance | **Confirmed** for vector (5,000 ops = 112 ms; Arabic caveat Phase 4, docs/decisions/ADR-011) |
| ADR-012 | Spatial index | Own R-tree vs `rbush` (MIT) | Query speed, bulk-load, small API | **Confirmed** (rbush ≈19x brute force @100k, docs/decisions/ADR-012) |
| ADR-013 | ID generator | ULID vs UUIDv7 | Sortable, tiny dependency | **Confirmed** (own ULID, 0 deps, spec-vector tests, docs/decisions/ADR-013) |
| ADR-014 | Rust error/IPC contract | `thiserror` + serde-serialized `AppError` enum mirrored in TS | Exhaustive matching both sides | **Confirmed + implemented** (docs/decisions/ADR-014) |
| ADR-015 | i18n lib | `i18next`/`react-i18next` vs lightweight own | RTL, pluralization (Arabic) | **Confirmed + implemented** (docs/decisions/ADR-015) |

Rust crates proposed (all to pass `cargo deny`): `tauri` 2.x, `serde`, `serde_json`, `thiserror`, `rusqlite` (bundled SQLite), `zip`, `calamine`, `rust_xlsxwriter`, `sha2`, `tracing` + `tracing-subscriber` (structured logs), `tempfile` (atomic writes). Versions: Builder pins from official docs at install time.

## 14. Revised Phase Additions (apply on top of Part I phases)

**Phase 1 additions:** tooling gate setup (§11.2–11.3, `pnpm verify`, hooks, dependency-cruiser, knip, cargo-deny, check scripts); package READMEs skeletons; `docs/recipes/` seeded (Add shape, Add tool, Add command, Add Tauri command, Add entity field + migration); `CommandRegistry`; i18n AR/EN skeleton + RTL toggle; Developer Mode overlay; logging (`tracing` Rust + `log` facade TS) writing to local log file with rotation; spikes ADR-006…012; `tauri.conf.json` `bundle.active=false` + guard script.
**Phase 2 additions:** object snapping engine; node/path editing foundations; property tests for transforms/camera/spatial index; golden SVG fixtures.
**Phase 3 additions:** Command Palette; shortcut customization + cheat sheet; boolean ops (if ADR-007 passes); masks; Components/Symbols; Shared Styles & swatches; eyedropper; minimap; find/select-similar; freehand stabilizer; history panel (visual undo list).
**Phase 4 additions:** snapshots/version history; clipboard & drag-drop import; export presets/slices; multi-document tabs; templates; optional comments & image adjustments.
**Phase 5 additions:** diagnostics bundle; fuzz/corruption suite; a11y audit pass; perf budget verification and calibration report; onboarding guide verification (a fresh developer clones, follows `docs/` and runs `pnpm verify` + launcher with no help — acceptance test).

## 15. Developer Onboarding & Workflow [ADDED R2]

- **First 30 minutes path:** install Node LTS, pnpm, Rust (rustup), WebView2 (preinstalled on Win 11) -> `pnpm install` -> `pnpm verify` -> double-click Desktop Launcher -> open `docs/recipes/`.
- **Scripts (names fixed so everyone uses the same):** `pnpm dev` (desktop dev run), `pnpm verify`, `pnpm test`, `pnpm test:watch`, `pnpm test:e2e`, `pnpm lint`, `pnpm typecheck`, `pnpm deps:check`, `pnpm bench`, `pnpm docs`. **No `build:exe`/release script exists until user approval.**
- **Branching/commits:** short-lived branches, Conventional Commits, each PR small and tied to one task ID from the phase plan.
- **Definition of a "task done":** code + tests + docs/README/recipe updated + `pnpm verify` green + registry updated if a bug was fixed.
- **Task IDs:** `P{phase}.{sub}.{n}` (e.g. `P3.3.2`) so work is traceable to this plan.

## 16. Risk Register Additions [ADDED R2]

| Risk | Likelihood | Impact | Mitigation |
| :--- | :-: | :-: | :--- |
| Scope explosion from expanded features | High | High | Priority tiers; only M blocks milestones; S after M acceptance |
| E2E tooling flakiness on Tauri/Windows | Med | Med | Spike ADR-008; keep most logic in pure unit-tested packages |
| Boolean ops correctness on curves | Med | Med | Property tests; fall back to polygon approximation with documented tolerance |
| Arabic/BiDi text on canvas | High | Med | ADR-010 spike; DOM-overlay editing fallback; mark S not M for canvas text |
| Tool sprawl (too many dev tools) | Med | Med | Choose one formatter, one runner; knip enforces no unused deps |
| Perf budgets unrealistic | Med | Med | Calibrate in Phase 1; budgets recorded in Decisions Log |
| Builder agent drift from docs | Med | High | `pnpm verify` guardrails + registry + phase gates |
| Stalled upstream (`pdf-lib`) | Med | Low | Adapter boundary in `vector-exporter`; ADR-011 |

## 17. Decisions Log (running)

| Date | Decision | By |
| :--- | :--- | :--- |
| 2026-11-21 | Revision 2 adds expanded features, QE framework, spikes (ADR-006…015) at user request | User + Planner |
| 2026-11-21 | `.exe` build deferred; Desktop dev launcher only | User |
| 2026-11-21 | **Contrast fix (pre-lock, design.md §2.5):** dark `--text-muted` `#767D83`→`#8A9096` (4.42→5.72:1 on surface), light `--text-muted` `#898D90`→`#5F666A` (3.35→5.84:1), light `--text-secondary` `#6E7377`→`#666C70` (4.13→4.58:1 on elevated). Script `scripts/check-contrast.mjs` now gates this. | Builder (autonomy rule §5; design.md permits pre-lock tuning) |
| 2026-11-21 | **border-default not audited at 3:1** — WCAG 1.4.11 applies to boundaries needed to identify controls; panel dividers are decorative (focus ring + labels carry semantics). Documented in check-contrast.mjs. | Builder |
| 2026-11-21 | ADR-006/002 renderer = Fabric v6 behind adapter (spike result); ADR-012 = rbush (19x); ADR-011 = pdf-lib for vector PDF (Arabic caveat); ADR-013 = own ULID impl (0 deps); ADR-009 = Prettier; ADR-014 = thiserror+serde contract (implemented); ADR-015 = react-i18next (implemented); ADR-008 = Playwright via WebView2 CDP; ADR-007 boolean ops deferred to Phase 3 with rationale | Builder |
| 2026-11-21 | MSVC Build Tools + rustup msvc toolchain installed on this machine (Tauri requirement; GNU toolchain alone cannot link WebView2) | Builder |
| 2026-11-21 | Workspace deps declared ahead of use (Phase 2-4 packages): knip `dependencies` rule = warn until packages consume each other (Phase 2); `unlisted`/`unresolved` stay error | Builder |
| 2026-11-26 | **Windows release approved (ADR-016):** NSIS `currentUser` installer + Tauri minisign updater via GitHub Releases; Arabic default UI; unsigned Authenticode accepted. Version bump tooling and version-consistency guard added; release runbook in docs/RELEASING.md | User + Builder |
| 2026-11-26 | Signed `1.0.0` installer built (`Bayan Design_1.0.0_x64-setup.exe` + `.exe.sig`); silent per-user install, launch (Arabic start screen) and 5-format export verified. Publishing blocked until a real GitHub repository replaces `OWNER/REPO` | Builder |




---

## 18. Phase 4, Phase 5 & Excalidraw-Style UI Completion Report (2026-11-21)

> **Note (2026-11-26):** The "NO `.exe`" statements in this historical report are superseded by the user's release approval (ADR-016, §7). Current builds use `pnpm release:build` and [docs/RELEASING.md](./docs/RELEASING.md).

- **Milestone 4 (Phase 4 — Documents, Storage & Export): COMPLETE**
  - Implemented `packages/file-engine/src/bayan-codec.ts` (`serializeBundleToEntries`, `deserializeEntriesToBundle` with Zod + `validateProject` + zip-slip path guard `ERR-013`, `sheetToTableEntity`, `tableEntityToSheet`) — 97%+ line coverage.
  - Implemented `packages/vector-exporter/src/pdf-export.ts` (`exportPdf` via `pdf-lib` for shapes, connectors, paths, text, frames, tables).
  - Wired `apps/desktop/src/services/document-io.ts` + enabled ALL Phase 4 commands (`document.new`, `document.open`, `document.save`, `document.saveAs`, `export.svg`, `export.png`, `export.pdf`, `export.xlsx`, `import.svg`, `import.excel`) — **0 disabled commands remaining**.
  - Added debounced autosave (`runAutosave` -> Rust SQLite `autosave_snapshot` / `localStorage` fallback).
- **Excalidraw-Inspired Floating UI Upgrade (User Request): COMPLETE**
  - Full-bleed `100vw x 100vh` infinite canvas (`app.tsx`).
  - Floating Top-Start Hamburger Menu (`menu-bar.tsx`) with File, Import, Export, View, Theme (Dark/Light), Language (AR/EN), Dock Top/Bottom, Settings.
  - Floating Centered Horizontal Toolbar (`toolbar.tsx`) dockable Top or Bottom with 6 tool groups + flyouts.
  - Floating Excalidraw-style Properties Card (`inspector-panel.tsx`, `inspector-body.tsx`, `inspector-swatches.tsx`) with quick Stroke & Background swatches (defined strictly in `tokens.css`), Fill style (`Hachure`, `Cross-hatch`, `Solid`), Stroke width (`1`, `2.5`, `4.5`), Stroke style (`Solid`, `Dashed`, `Dotted`), Drawing Style / Sloppiness (`Architect`, `Artist`, `Cartoonist` wired to Rough.js vector shapes), Edges (`Sharp`, `Rounded`), Opacity slider, Z-order Layers (4 buttons), and Quick Actions (`Duplicate`, `Group`, `Delete`).
  - Floating Bottom Corner Pills (`status-bar.tsx`): Zoom + Undo/Redo on start corner; Layers drawer toggle, Grid/Snap toggles, Autosave status, Command Palette on end corner.
  - All shapes (`rect`, `rounded-rect`, `square`, `circle`, `ellipse`, `triangle`, `diamond`, `polygon`, `star`, `line`), `connector`/`arrow`, `text`/`sticky-note`, `frame`, `path`, and `table` create and render cleanly via `graphics-engine`.
- **Milestone 5 (Phase 5 — Quality, Hardening & Beta Readiness — NO `.exe` Built): COMPLETE**
  - `pnpm verify` 100% green: `tsc -b`, `eslint --max-warnings 0`, `depcruise` (0 violations), `check-no-emoji`, `check-tokens`, `check-contrast`, `guard-no-exe` (`bundle.active=false`), `check-file-limits`, `license:check`, `vitest run --coverage`, and Rust `cargo fmt` + `cargo clippy -D warnings` + `cargo test --workspace` + `cargo deny check`.
  - **NO `.exe`, `.msi`, or NSIS installer built** per `ADR-005` / user instruction.
  - Verified Desktop Launcher: `%USERPROFILE%\Desktop\Launch Bayan Design.bat` runs `pnpm dev` cleanly.
