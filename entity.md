# Bayan Design — Data Model & Entities Specification (`entity.md`)

> **Role:** Single Source of Truth for all domain entities, relationships, serialization schemas, and validation rules.
> **Related Documents:** [project.md](./project.md) · [design.md](./design.md) · [agent.md](./agent.md)

---

## 1. Entity Relationship Overview

```mermaid
erDiagram
    Project ||--|| Document : "contains"
    Project ||--o{ Asset : "bundles"
    Document ||--|{ Page : "orders"
    Page ||--|| Canvas : "owns"
    Page ||--|{ Layer : "contains"
    Layer ||--o{ CanvasEntity : "organizes"
    CanvasEntity ||--|| TransformModel : "has"
    CanvasEntity ||--|| StyleModel : "has"
    CanvasEntity ||--|| DrawingStyleModel : "has"
    GroupEntity ||--o{ CanvasEntity : "references children"
    FrameEntity ||--o{ CanvasEntity : "clips/contains"
    ConnectorEntity }o--o{ CanvasEntity : "binds start/end"
    PdfPageEntity }o--|| Asset : "links PDF asset"
    ImageEntity }o--|| Asset : "links raster asset"
    SpreadsheetEntity }o--o| Asset : "links source xlsx"
    SpreadsheetEntity ||--o| TableEntity : "converts to"
```

---

## 2. Core Identifiers & Base Types

- **ID Format:** `ULID` or `UUIDv7` string (e.g., `"01JF..."`) for time-ordered, collision-free local IDs.
- **Coordinate System:** Double-precision `number` (64-bit float) in world units (`1 unit = 1px` at `100%` zoom). Origin `(0, 0)` is unbounded.
- **Timestamps:** ISO-8601 UTC string (`createdAt`, `updatedAt`).

---

## 3. Top-Level Hierarchy Entities

### 3.1 `ProjectEntity` (Manifest Root)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `schemaVersion` | `string` (SemVer, e.g. `"1.0.0"`) | Yes | `.bayan` container schema version |
| `id` | `EntityId` | Yes | Unique project identifier |
| `name` | `string` | Yes | Project display title |
| `createdAt` | `string` | Yes | ISO-8601 timestamp |
| `updatedAt` | `string` | Yes | ISO-8601 timestamp |
| `appVersion` | `string` | Yes | Creator app version |
| `documentId` | `EntityId` | Yes | Reference to root `DocumentEntity` |
| `assets` | `Record<EntityId, AssetEntity>` | Yes | Embedded/linked local assets index |
| `thumbnailAssetId` | `EntityId \| null` | No | Preview thumbnail inside `.bayan` |

### 3.2 `DocumentEntity`
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `EntityId` | Yes | Document ID |
| `activePageId` | `EntityId` | Yes | Currently open page |
| `pageOrder` | `EntityId[]` | Yes | Ordered list of `PageEntity` IDs |
| `defaultDrawingStyle` | `DrawingStylePreset` | Yes | `'architect' \| 'artist' \| 'cartoonist'` |
| `metadata` | `{ author?: string; tags?: string[] }` | No | Optional document metadata |

### 3.3 `PageEntity` & `CanvasEntity` (Viewport Config)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `EntityId` | Yes | Page ID |
| `name` | `string` | Yes | Page title (default `"Page 1"`) |
| `canvas` | `CanvasConfig` | Yes | Viewport & grid settings |
| `layerOrder` | `EntityId[]` | Yes | Bottom-to-top `LayerEntity` IDs |
| `layers` | `Record<EntityId, LayerEntity>` | Yes | Layer objects referenced by `layerOrder` (normalized for O(1) lookup; ER: Page contains Layers — clarified 2026-11-21 during build) |
| `entities` | `Record<EntityId, AnyCanvasEntity>` | Yes | Flat normalized entity map for O(1) lookup |

**`CanvasConfig`:**
- `camera`: `{ x: number; y: number; zoom: number }` (min `0.02`, max `64.0`)
- `backgroundColor`: `string | 'theme-default'`
- `grid`: `{ enabled: boolean; size: number; snap: boolean; type: 'dots' | 'lines' }`
- `rulers`: `{ visible: boolean; unit: 'px' | 'mm' | 'cm' | 'in' }`
- `smartGuides`: `boolean`
- `guides`: `Array<{ id: EntityId; axis: 'x' | 'y'; position: number; locked: boolean }>`

### 3.4 `LayerEntity`
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `EntityId` | Yes | Layer ID |
| `name` | `string` | Yes | Layer display name |
| `visible` | `boolean` | Yes | Visibility flag |
| `locked` | `boolean` | Yes | Edit-lock flag |
| `opacity` | `number` (`0..1`) | Yes | Layer-wide opacity |
| `entityOrder` | `EntityId[]` | Yes | Z-order of top-level entities on this layer |

---

## 4. Shared Value Models

### 4.1 `TransformModel`
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `x` | `number` | Yes | World X position (top-left or anchor) |
| `y` | `number` | Yes | World Y position |
| `width` | `number` | Yes | Unscaled width (`>= 0`) |
| `height` | `number` | Yes | Unscaled height (`>= 0`) |
| `rotation` | `number` | Yes | Degrees (`-180..180` or `0..360`) |
| `scaleX` | `number` | Yes | Horizontal scale (`1` default, `-1` flip) |
| `scaleY` | `number` | Yes | Vertical scale (`1` default, `-1` flip) |

### 4.2 `StyleModel`
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `fill` | `FillSpec \| null` | Yes | Solid color, linear/radial gradient, or `null` |
| `stroke` | `StrokeSpec \| null` | Yes | `{ color, width, dashArray?, lineCap, lineJoin }` |
| `opacity` | `number` (`0..1`) | Yes | Element opacity |
| `shadow` | `ShadowSpec \| null` | No | `{ color, blur, offsetX, offsetY }` |
| `blendMode` | `BlendMode` | No | Default `'normal'` |

### 4.3 `DrawingStyleModel` (Non-Destructive Three-Style Engine)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `preset` | `'architect' \| 'artist' \| 'cartoonist'` | Yes | Active visual rendering style |
| `seed` | `number` | Yes | Deterministic PRNG seed so strokes stay stable across pan/zoom |
| `roughness` | `number` | Yes | `0` (Architect), `~1.2` (Artist), `~2.4` (Cartoonist) |
| `bowing` | `number` | Yes | Line curvature jitter |
| `fillStyle` | `'solid' \| 'hachure' \| 'zigzag' \| 'cross-hatch' \| 'dots'` | Yes | Vector fill pattern |
| `strokeJitter` | `number` | Yes | Multi-pass / wobble factor |

---

## 5. Canvas Entity Types (`BaseCanvasEntity` + Discriminated Union)

Every canvas item extends **`BaseCanvasEntity`**:
`{ id, type, layerId, parentId: EntityId | null, name, visible, locked, transform: TransformModel, style: StyleModel, drawingStyle: DrawingStyleModel, zIndex?: number }`

| Entity Type (`type`) | Key Specific Fields |
| :--- | :--- |
| **`ShapeEntity`** (`'shape'`) | `shapeKind`: `'rect' \| 'rounded-rect' \| 'square' \| 'circle' \| 'ellipse' \| 'triangle' \| 'polygon' \| 'star' \| 'diamond' \| 'line' \| 'custom'`; `cornerRadius?: number`; `sides?: number`; `innerRadiusRatio?: number`; `customPathData?: string` |
| **`PathEntity`** (`'path'`) | `tool`: `'pen' \| 'pencil' \| 'freehand' \| 'brush' \| 'highlighter'`; `points: PathPoint[]` (anchors + cubic/quadratic bezier handles + optional `pressure`); `closed: boolean`; `smoothing: number` |
| **`TextEntity`** (`'text'`) | `variant`: `'text' \| 'sticky-note' \| 'callout' \| 'comment' \| 'label'`; `content: string` (or rich spans); `fontFamily`, `fontSize`, `fontWeight`, `lineHeight`, `textAlign`, `direction`: `'auto' \| 'ltr' \| 'rtl'`; `noteColor?: string`; `calloutTarget?: { x: number; y: number }` |
| **`ImageEntity`** (`'image'`) | `assetId: EntityId`; `naturalWidth: number`; `naturalHeight: number`; `cropRect?: { x: number; y: number; width: number; height: number }` |
| **`PdfPageEntity`** (`'pdf-page'`) | `assetId: EntityId`; `pageNumber: number` (1-based); `sourceWidth: number`; `sourceHeight: number`; `renderDpiHint: number`; `annotationsLocked?: boolean` *(Read-only underlying page + non-destructive vector/note overlays)* |
| **`SpreadsheetEntity`** (`'spreadsheet'`) | `assetId?: EntityId`; `sheetName: string`; `range: string` (e.g. `"A1:F12"`); `headers: string[]`; `rows: (string \| number \| boolean \| null)[][]`; `convertedTableId?: EntityId` |
| **`TableEntity`** (`'table'`) | `rows: number`; `columns: number`; `colWidths: number[]`; `rowHeights: number[]`; `cells: Record<string, TableCell>` (`"r:c"` -> `{ value, align, bg?, textColor? }`) |
| **`ConnectorEntity`** (`'connector'`) | `connectorKind`: `'straight' \| 'curved' \| 'double-arrow' \| 'elbow' \| 'orthogonal' \| 'flowchart' \| 'relationship'`; `startPoint: { x: number; y: number }`; `endPoint: { x: number; y: number }`; `startBinding: AnchorBinding \| null`; `endBinding: AnchorBinding \| null`; `waypoints: { x: number; y: number }[]`; `startArrow: ArrowHead`; `endArrow: ArrowHead`; `label?: string` |
| **`GroupEntity`** (`'group'`) | `childIds: EntityId[]` *(Ordered child entity IDs whose `parentId` points to this Group)* |
| **`FrameEntity`** (`'frame'`) | `title: string`; `clipContent: boolean`; `childIds: EntityId[]`; `backgroundColor?: string` |

**`AnchorBinding`:** `{ entityId: EntityId; anchor: 'top' | 'right' | 'bottom' | 'left' | 'center' | 'custom'; offset?: { nx: number; ny: number } }` (normalized `0..1` coordinates for custom attachment).

**`ArrowHead`:** `{ kind: 'none' | 'arrow' | 'triangle' | 'dot' | 'bar'; size?: number }` — `ConnectorEntity.startArrow`/`endArrow` payload (field named in §5; shape defined by Builder 2026-11-21, kept minimal pending visual review).

---

## 6. `AssetEntity` (Embedded Media & Documents)

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `EntityId` | Yes | Asset ID |
| `kind` | `'image' \| 'pdf' \| 'xlsx' \| 'svg' \| 'font'` | Yes | Asset category |
| `fileName` | `string` | Yes | Original filename |
| `mimeType` | `string` | Yes | MIME type |
| `byteSize` | `number` | Yes | File size in bytes |
| `sha256` | `string` | Yes | Content hash for deduplication & integrity check |
| `storagePath` | `string` | Yes | Relative path inside `.bayan` (`assets/<sha256>.<ext>`) |

---

## 7. History Commands (`HistoryCommand`)

All user mutations MUST flow through reversible commands in `packages/history-engine`:
- **Structure:** `{ id: EntityId; label: string; timestamp: number; execute(doc): void; undo(doc): void; mergeKey?: string }`
- **Core Command Types:** `AddEntitiesCommand`, `DeleteEntitiesCommand`, `UpdateTransformCommand` (coalesced by `mergeKey` during drag/resize), `UpdateStyleCommand`, `UpdateDrawingStyleCommand`, `ReorderLayerCommand`, `GroupEntitiesCommand`, `UngroupEntitiesCommand`, `UpdateConnectorBindingCommand`, `EditTextCommand`, `UpdateTableCellCommand`.

---

## 8. Serialization & `.bayan` Container Format

`.bayan` is a **portable ZIP archive** containing:
```text
project.bayan (ZIP)
├── manifest.json          # ProjectEntity metadata + schemaVersion + asset index
├── document.json          # DocumentEntity + Page order
├── pages/
│   └── <pageId>.json      # PageEntity (CanvasConfig, Layers, Entities)
├── assets/
│   └── <sha256>.<ext>     # Deduplicated images, PDFs, XLSX source files
└── preview.png            # Optional project thumbnail
```
- **SQLite Role (Local App Database):** Stores Recent Projects index, App Preferences (Theme, Toolbar Dock), and Crash-Recovery Autosave snapshots (`autosave_snapshots` table) separately from the user's `.bayan` save file so corruptions never overwrite the last clean `.bayan`.

---

## 9. Validation, Lifecycle & Migration Rules

- **Schema Validation:** Validate `manifest.json`, `document.json`, and `pages/*.json` on load using **Zod** schemas in `packages/document-model`. Reject corrupted/missing required fields with explicit `FileLoadError` rather than silent defaults.
- **Asset Integrity:** Verify `sha256` on asset load when recovering or importing.
- **Entity Lifecycle:** `Draft (in-progress tool)` -> `Committed (via HistoryCommand)` -> `Modified` -> `Soft-Deleted (in Undo stack)` -> `Purged (when Undo stack clears)` -> `Orphan Asset GC (on save/compact)`.
- **Schema Migration Rules:**
  - `schemaVersion` follows `MAJOR.MINOR.PATCH`.
  - Minor/Patch increments are backward-compatible; `MAJOR` increments require an explicit migration pipeline `migrateV1ToV2(rawManifest)` before Zod validation.
  - Opening a file with a `schemaVersion` newer than the running app MUST warn the user cleanly and refuse destructive overwrite.


---

# PART II — ENTITY EXTENSIONS (Revision 2)

> Supports the added features in [project.md](./project.md) §10. All new fields follow the same rules: typed, validated by Zod, migrated by `schemaVersion`. Features marked C/F are listed for schema planning only — implement when scheduled.

## 10. New Entities

### 10.1 `SharedStyle` (document-level named style) — feature #8
| Field | Type | Req | Description |
| :--- | :--- | :-: | :--- |
| `id` | `EntityId` | Y | |
| `name` | `string` | Y | Unique within document |
| `kind` | `'fill' \| 'stroke' \| 'text' \| 'effect' \| 'drawing-style'` | Y | |
| `value` | `FillSpec \| StrokeSpec \| TextStyleSpec \| ShadowSpec \| DrawingStyleModel` | Y | Matches `kind` |
Entities reference via optional `styleRefs?: Partial<Record<kind, EntityId>>`. Resolution order: **entity override > shared style > default**. Deleting a style detaches (copies value into) dependents; never leaves dangling refs.

### 10.2 `ColorSwatch` — feature #8/#9
`{ id, name, value: string (hex/rgba), group?: string }`. Stored in `DocumentEntity.swatches: ColorSwatch[]`. Recent colors are app preferences (SQLite), not document data.

### 10.3 `ComponentDefinition` and `ComponentInstanceEntity` — feature #7
| Entity | Fields |
| :--- | :--- |
| `ComponentDefinition` | `id`, `name`, `rootEntityIds: EntityId[]` (stored in a hidden definition space), `bounds` |
| `ComponentInstanceEntity` (`type: 'component-instance'`) | extends `BaseCanvasEntity` + `definitionId: EntityId`, `overrides: Record<EntityId, Partial<StyleModel & {content?: string}>>` |
Rules: instances cannot contain themselves (cycle check on create/update); deleting a definition requires "detach instances" first; overrides keyed by definition-child ID.

### 10.4 `Snapshot` (version history) — feature #12
| Field | Type | Req | Description |
| :--- | :--- | :-: | :--- |
| `id` | `EntityId` | Y | |
| `label` | `string` | Y | e.g. "Before restore", "Manual 14:20" |
| `kind` | `'manual' \| 'auto' \| 'pre-restore'` | Y | |
| `createdAt` | `string` | Y | |
| `scope` | `'document' \| { pageId: EntityId }` | Y | |
| `payloadRef` | `string` | Y | SQLite row id / `.bayan` internal path (`snapshots/<id>.json.zst` or `.json`) |
| `byteSize`, `entityCount` | `number` | Y | For UI display & pruning |
Retention: auto snapshots pruned (keep last N + daily); restore always creates `pre-restore` snapshot first.

### 10.5 `CommentThread` — feature #13 (COULD)
`{ id, anchor: { entityId?: EntityId; x: number; y: number }, resolved: boolean, comments: Array<{ id, authorName: string, text: string, createdAt: string }> }`. Local only; `authorName` free text (no accounts).

### 10.6 `ExportPreset` / `ExportSlice` — feature #14
| Field | Type | Req | Description |
| :--- | :--- | :-: | :--- |
| `id`, `name` | | Y | |
| `target` | `{ kind: 'entity'; entityId } \| { kind: 'frame'; frameId } \| { kind: 'rect'; x,y,width,height } \| { kind: 'page' }` | Y | |
| `format` | `'png' \| 'jpg' \| 'webp' \| 'svg' \| 'pdf'` | Y | |
| `scale` | `number` (0.1–8) | Y | `1`, `2`, `3` common |
| `quality` | `number` (0–1) | N | jpg/webp only |
| `background` | `string \| 'transparent'` | N | |

### 10.7 `MeasurementEntity` (`type: 'measurement'`) — feature #20 (COULD)
`startPoint`, `endPoint`, `unit: 'px'|'mm'|'cm'|'in'`, `offset: number`, `binding?: { startEntityId?, endEntityId? }`. Value is **derived** (never stored) to avoid stale numbers.

### 10.8 `ImageAdjustments` (on `ImageEntity.adjustments?`) — feature #21 (COULD)
`{ brightness: number (-1..1), contrast: number (-1..1), saturation: number (-1..1), blur: number (>=0), grayscale: boolean }`. Original asset is never modified (non-destructive).

### 10.9 `MaskRef` (on any entity `maskId?`) — feature #5
`maskId?: EntityId` references a `ShapeEntity | PathEntity | FrameEntity` used as clip. Mask entity must be on same page, not self-referencing; deleting the mask clears `maskId` on dependents via one grouped command.

### 10.10 `BooleanGroupEntity` (`type: 'boolean-group'`) — feature #4
`operation: 'union'|'subtract'|'intersect'|'exclude'`, `childIds: EntityId[]` (>=2, order matters for subtract). Result path computed (cached, not authoritative); children stay editable (non-destructive). "Flatten" is an explicit, undoable command that converts to `PathEntity`.

### 10.11 Path node model (feature #3)
`PathPoint = { x, y, handleIn?: {x,y}, handleOut?: {x,y}, cornerMode: 'sharp'|'mirrored'|'asymmetric'|'auto', pressure?: number }`. Invariant: `mirrored` implies handles collinear and equal length (validated).

## 11. Preferences (NOT document data) — stored in SQLite `preferences` table
`theme`, `locale ('ar'|'en')`, `toolbarDock ('top'|'bottom')`, `shortcutOverrides: Record<CommandId, string>`, `recentColors`, `recentTools`, `favoriteTools`, `panelLayout`, `lastOpenedProjects`. Rule: if it should travel with the file it goes in the document; if it is about the user/machine it goes in preferences.

## 12. Updated ER Additions

```mermaid
erDiagram
    Document ||--o{ SharedStyle : "defines"
    Document ||--o{ ColorSwatch : "defines"
    Document ||--o{ ComponentDefinition : "defines"
    Document ||--o{ Snapshot : "has"
    Document ||--o{ ExportPreset : "has"
    Page ||--o{ CommentThread : "has"
    ComponentInstanceEntity }o--|| ComponentDefinition : "instantiates"
    BooleanGroupEntity ||--|{ CanvasEntity : "combines"
    CanvasEntity }o--o| SharedStyle : "uses"
    CanvasEntity }o--o| CanvasEntity : "masked by"
```

## 13. Cross-Entity Invariants (validated on load AND after every command in dev mode)

1. Every `EntityId` referenced anywhere (`parentId`, `childIds`, bindings, `assetId`, `maskId`, `definitionId`, `styleRefs`) exists, or is explicitly flagged `missing` with a placeholder state.
2. `parentId` <-> `childIds` are mutually consistent; no cycles in the parent graph.
3. Each entity appears in exactly one `layer.entityOrder` (top-level) or exactly one parent's `childIds`.
4. Connector bindings point to non-connector entities on the same page.
5. `zIndex`/order derived only from `entityOrder` arrays (no second source).
6. Numeric fields finite (`!NaN`, `!Infinity`); sizes `>= 0`; opacity in `[0,1]`; zoom within bounds.
7. Asset `sha256` matches file contents; `storagePath` has no `..` or absolute segments.
8. `schemaVersion` known or newer-than-app (read-only warning).
`validateDocument(doc): Result<void, ValidationIssue[]>` implements this list in `document-model`; developer mode runs it after each command to catch bugs at the source.

## 14. Schema Version Plan
`1.0.0` includes: all Part I entities + SharedStyle, ColorSwatch, Snapshot, ExportPreset, path node model, MaskRef. Components, BooleanGroup, CommentThread, Measurement, ImageAdjustments: `1.x` minor additions (optional fields; safe to ignore by older readers within MAJOR 1). Unknown optional fields must be preserved on round-trip (forward-compat) — covered by a serialization test.
