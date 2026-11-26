# Bayan Design — Design System & UI/UX Specification (`design.md`)

> **Role:** Single Source of Truth for visual design, tokens, themes, iconography, toolbar architecture, and UI behavior.
> **Related Documents:** [project.md](./project.md) · [entity.md](./entity.md) · [agent.md](./agent.md)

---

## 1. Design Philosophy

**Bayan Design (بيان ديزاين)** is a **Minimal Professional** Windows Desktop creative workspace.

- **Visual Direction:** Neutral Graphite surfaces, refined layered hierarchy, subtle depth, crisp 1px borders, and warm **Copper / Burnished Bronze** accents.
- **Calm Workspace:** The Infinite Canvas is the hero. Chrome, panels, and toolbars must recede visually so the user's artwork, diagrams, and documents remain the focal point.
- **No AI-Template Clutter:** Strictly avoid purple/blue/neon primary accents, heavy glassmorphism, excessive drop-glows, or decorative gradients.
- **Token-Driven Consistency:** The Builder Agent MUST consume the semantic tokens defined in this document. Inventing ad-hoc hex colors, arbitrary border radii, or custom spacing values is prohibited.

---

## 2. Color System & Theme Tokens

### 2.1 Brand Accent Policy
- **Primary Accent Family:** Copper / Burnished Bronze.
- **Prohibited:** Purple, Violet, Indigo, or generic SaaS Blue as the primary brand or active-tool accent.

### 2.2 Dark Theme (Default)

| Token Name | Hex Value | Usage |
| :--- | :--- | :--- |
| `--bg-app` | `#0A0B0D` | Root window frame, behind-panel backdrop |
| `--bg-surface` | `#121417` | Main panels, Inspector, Layers, Toolbar base |
| `--bg-elevated` | `#191D21` | Floating panels, flyouts, dropdowns, modals |
| `--bg-secondary` | `#202429` | Hover states, input wells, secondary buttons |
| `--border-default` | `#2A2F34` | Panel dividers, card borders, input borders |
| `--text-primary` | `#F2F2EF` | Primary labels, headings, active values |
| `--text-secondary` | `#A2A6AA` | Secondary labels, panel section titles |
| `--text-muted` | `#767D83` | Placeholders, disabled hints, metadata |
| `--canvas-grid` | `#272C31` | Canvas grid dots/lines (subtle) |
| `--accent-primary` | `#C58A57` | Primary CTA, active tool, selected focus |
| `--accent-hover` | `#D59B68` | Hover on primary accent controls |
| `--accent-pressed` | `#A66A40` | Pressed/active state on primary accent |
| `--accent-subtle` | `rgba(197, 138, 87, 0.14)` | Active tool pill/tile background tint |

### 2.3 Light Theme

| Token Name | Hex Value | Usage |
| :--- | :--- | :--- |
| `--bg-app` | `#F5F4F0` | Root window frame, warm off-white backdrop |
| `--bg-surface` | `#FFFFFF` | Main panels, Inspector, Layers, Toolbar base |
| `--bg-elevated` | `#EFEEE9` | Floating panels, flyouts, dropdowns, modals |
| `--bg-secondary` | `#E7E6E0` | Hover states, input wells, secondary buttons |
| `--border-default` | `#DEDDD6` | Panel dividers, card borders, input borders |
| `--text-primary` | `#242629` | Primary labels, headings, active values |
| `--text-secondary` | `#6E7377` | Secondary labels, panel section titles |
| `--text-muted` | `#898D90` | Placeholders, disabled hints, metadata |
| `--canvas-grid` | `#E0DFD8` | Canvas grid dots/lines (subtle) |
| `--accent-primary` | `#9B6039` | Primary CTA, active tool, selected focus |
| `--accent-hover` | `#85502F` | Hover on primary accent controls |
| `--accent-pressed` | `#704225` | Pressed/active state on primary accent |
| `--accent-subtle` | `rgba(155, 96, 57, 0.12)` | Active tool pill/tile background tint |

### 2.4 Semantic Status Tokens (Both Themes)

| Token | Dark | Light | Usage |
| :--- | :--- | :--- | :--- |
| `--status-success` | `#4E9A6F` | `#2E7D52` | Saved state, valid validation |
| `--status-warning` | `#D49A42` | `#B07820` | Unsaved recovery, license/import notice |
| `--status-danger` | `#D15B5B` | `#B83B3B` | Destructive actions, errors |
| `--status-info` | `#7C92A6` | `#4F687D` | Neutral-cool informational badges |

### 2.5 Theme System Requirements
- **Default:** Dark Mode on first launch.
- **Toggle & Persistence:** Instant switch between Dark and Light Mode from Application Menu / Settings, persisted in local preferences (SQLite / settings store).
- **Theme Preview:** Settings dialog includes a live mini-preview swatch card for Dark vs. Light.
- **Contrast Verification (MANDATORY in Phase 1):** Before locking final hex values, run automated WCAG AA contrast checks (`>= 4.5:1` for normal text, `>= 3:1` for UI controls/large text), specifically auditing `--text-muted` and `--accent-primary` on `--bg-surface` and `--bg-elevated`.

---

## 3. Typography

- **UI Font Stack:** `'Inter', 'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif` (Arabic UI fallback: `'IBM Plex Sans Arabic', 'Segoe UI', Tahoma, sans-serif`).
- **Monospace / Numeric Values:** `'JetBrains Mono', 'Cascadia Code', monospace` with `font-variant-numeric: tabular-nums` for coordinates (`X`, `Y`, `W`, `H`, `Zoom %`, angles).

| Scale Token | Size / Line-Height | Weight | Usage |
| :--- | :--- | :--- | :--- |
| `--text-xs` | `11px / 16px` | `400 / 500` | Status bar, badges, micro-labels, shortcuts |
| `--text-sm` | `12px / 16px` | `400 / 500` | Inspector inputs, layer rows, menu items |
| `--text-base` | `13px / 18px` | `400 / 500` | Default desktop UI body text |
| `--text-md` | `14px / 20px` | `600` | Panel headers, dialog titles |
| `--text-lg` | `16px / 24px` | `600` | Modal/Welcome headings |

---

## 4. Iconography — STRICT RULE

- **Library:** **Lucide Icons (`lucide-react`)** exclusively, using the unified **Outline** style.
- **STRICTLY PROHIBITED:**
  - Emoji icons anywhere in UI, buttons, menus, tabs, or toolbars.
  - Unicode symbols (`★`, `→`, `■`, `✕`) as substitutes for UI icons.
  - Mixing incompatible icon packs or 3D/multicolor icons.
- **Sizing & Stroke:**
  - `16px` (inline inspector controls, tree chevrons, status bar).
  - `18px` (compact buttons, layer visibility/lock toggles).
  - `20px` (primary horizontal toolbar tool icons).
  - `24px` (empty states, welcome screen cards).
  - Unified stroke width: `1.75px` (or `1.5px` consistently across all Lucide icons).
- **Custom SVG Fallback:** Only if a specialized domain icon (e.g., Orthogonal Connector or Rough/Architect style glyph) is absent in Lucide, create a minimal monochrome SVG matching Lucide's `24x24` viewBox, `1.75px` stroke, and `round` linecap/linejoin.
- **Tooltips:** Every icon-only button MUST have a tooltip showing the tool name and keyboard shortcut (e.g., `Rectangle (R)`).

---

## 5. Shapes, Border Radius & Elevation

Do **not** apply a uniform border radius everywhere. Use the following hierarchy:

| Component | Radius Token | Value |
| :--- | :--- | :--- |
| New Project / Primary CTA | `--radius-cta` | `12px` – `14px` |
| Square Tool Buttons (Toolbar) | `--radius-tool` | `10px` – `12px` |
| Compact Icon Buttons (Inspector/Layers) | `--radius-round` | `9999px` (circular) or `8px` |
| Floating Panels & Docked Toolbars | `--radius-panel` | `12px` |
| Dropdown Menus & Flyouts | `--radius-menu` | `10px` |
| Inputs & Selectors | `--radius-input` | `8px` |
| Tags / Style Badges | `--radius-pill` | `9999px` |

### Shadows & Lighting
- **Soft Drop Shadows Only:**
  - `--shadow-panel`: `0 8px 24px rgba(0, 0, 0, 0.28)` (Dark) / `0 8px 24px rgba(0, 0, 0, 0.08)` (Light)
  - `--shadow-flyout`: `0 12px 32px rgba(0, 0, 0, 0.36)` (Dark) / `0 12px 32px rgba(0, 0, 0, 0.12)` (Light)
- **Focus Ring:** Controlled `2px` ring in `--accent-primary` with `2px` offset on keyboard focus (`:focus-visible`). No permanent neon outer glow.

---

## 6. Interactive States

Every interactive control must explicitly implement all four states:
1. **Default:** Crisp surface/transparent background, `--text-secondary` or `--text-primary` icon.
2. **Hover:** `--bg-secondary` fill, `--text-primary` icon, smooth `120ms ease-out` transition.
3. **Active / Selected:** `--accent-subtle` background, `1px` border in `--accent-primary`, icon/text in `--accent-primary` (or solid `--accent-primary` with high-contrast foreground for primary CTAs).
4. **Disabled:** `opacity: 0.4`, `pointer-events: none`, no hover feedback.

---

## 7. Toolbar System & Docking Architecture

### 7.1 Horizontal Main Toolbar (NO Cluttered Vertical Toolbars)
- The primary drawing toolbar is **horizontal**, centered in the canvas viewport area.
- **User-Selectable Docking:**
  - `Dock Top` (below Quick Actions / Header bar)
  - `Dock Bottom` (above Bottom Status Bar)
- Switching between Top and Bottom MUST preserve tool groups, order, active tool, and flyout state.

### 7.2 Grouped Toolbars & Progressive Disclosure
To prevent dozens of buttons crowding the screen, tools are organized into **logical groups** plus core navigation, separated by `1px` vertical dividers (`--border-default`):
1. **Core Navigation:** `Select (V)`, `Hand (H)`
2. **Shapes Group (Flyout):** Rectangle (default visible), Rounded Rectangle, Square, Circle, Ellipse, Triangle, Polygon, Star, Diamond, Line, Custom Shapes.
3. **Arrows & Connectors Group (Flyout):** Straight Arrow, Curved Arrow, Double Arrow, Elbow Connector, Orthogonal Connector, Flowchart Connectors, Relationship Links.
4. **Drawing Group (Flyout):** Pen, Pencil, Freehand, Brush, Highlighter, Eraser.
5. **Text & Annotation Group (Flyout):** Text, Sticky Notes, Callouts, Comments, Labels.
6. **Media & Documents Group (Flyout):** Image, PDF Page, Excel Data, Tables, Frames, External Assets.
7. **Presenter Group:** Laser Pointer (X) — a fading classroom pointer trail; it never creates an object or an undo entry.

- **Secondary Access:** Flyout panels (click chevron or long-press/right-click tool), Overflow Menu (when window narrows), **Recently Used Tools**, and **Favorites**.
- **Drawing Style Switcher:** Accessible directly in the Contextual Toolbar / Quick Style Bar (`Architect` · `Artist` · `Cartoonist`).

---

## 8. Workspace Layout & Spacing

### 8.1 Spacing Scale
Base unit: `4px` (`4, 8, 12, 16, 20, 24, 32px`).
- Panel internal padding: `12px`
- Toolbar item gap: `4px`; between groups: `8px` + `1px` divider + `8px`
- Inspector row gap: `8px`

### 8.2 Workspace Regions (9 Regions)
1. **Application Menu:** Top-left (File, Edit, View, Document, Export, Theme, Help).
2. **Quick Actions:** Top bar (Undo, Redo, Zoom %, Drawing Style quick-pill, Save status).
3. **Main Horizontal Toolbar:** Dockable **Top** or **Bottom** (centered).
4. **Infinite Canvas:** Central viewport (`100%` remaining space, WebGL/Canvas2D/SVG surface + Rulers + Guides overlay).
5. **Properties Inspector:** Right-hand collapsible panel (`260px`–`300px` width) — adapts to selected entity (Fill, Stroke, Opacity, Typography, Shadow, Gradient, Drawing Style, Alignment).
6. **Layers Panel:** Left-hand collapsible panel (`240px`–`280px` width) — hierarchical tree of Frames, Groups, Layers, Objects with visibility & lock toggles.
7. **Pages / Documents Panel:** Collapsible tab/drawer inside the left sidebar when working with multi-page projects or imported PDF/Excel documents.
8. **Contextual Toolbar:** Compact floating bar near selection (Quick actions: Bring Forward, Group, Lock, Drawing Style, Delete, Crop/Edit).
9. **Bottom Status Bar:** `28px` height — Cursor `(X, Y)`, Zoom level controls, Snap/Grid toggles, Selection count, Autosave status.

---

## 9. RTL / LTR, Responsive Workspace & Accessibility

- **RTL / LTR Support:**
  - Use CSS Logical Properties (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`) instead of `left`/`right` in all UI components.
  - Note: Canvas coordinate space `(X, Y)` remains mathematical Cartesian regardless of UI RTL/LTR; only UI chrome mirrors.
- **Responsive Desktop Sizing:**
  - Minimum supported window: `1024 x 680`.
  - Below `1200px` width, Inspector/Layers panels auto-collapse into toggleable drawers; Horizontal Toolbar moves secondary groups into an Overflow Menu.
- **Accessibility:**
  - Full keyboard navigation across toolbars (`Arrow` keys), menus (`Radix UI`), and canvas shortcuts.
  - `aria-label` on every icon button; focus trapping inside modals.
  - Respect `prefers-reduced-motion`.

---

## 10. UI Anti-Patterns (Strictly Forbidden)

- Vertical toolbar with 20+ stacked buttons as the primary toolbar.
- Emoji or Unicode characters as icons.
- Purple/blue/neon gradients or glowing cards.
- Hardcoded hex values inside React components instead of CSS/Tailwind theme tokens.
- Unlabeled icon buttons without tooltips or `aria-label`.
- Non-functional placeholder buttons in shipped UI.


---

# PART II — DESIGN EXTENSIONS (Revision 2)

> Visual/behavioural specs for the features added in [project.md](./project.md) §10. Tokens, radii, icons and states from Part I apply unchanged. Do not invent new colors.

## 11. Component Catalogue (build these in `ui-kit`, showcase in Storybook, both themes + RTL)

| Component | Spec |
| :--- | :--- |
| **ToolButton** | 36x36px, `--radius-tool` 10px, icon 20px; states per §6; badge dot (6px, `--accent-primary`) when group has non-default tool |
| **ToolGroup** | Button + 12px chevron affordance (corner); click = activate last-used; chevron/long-press/right-click = flyout |
| **Flyout** | `--bg-elevated`, `--radius-menu`, `--shadow-flyout`, 1px `--border-default`; grid of 40px cells with label under icon; opens toward canvas (down if toolbar top, up if bottom); Esc closes; arrow-key navigation |
| **Tooltip** | `--bg-elevated`, 12px text, shortcut shown as KeyCap; 400ms delay, 0ms when moving between adjacent buttons |
| **KeyCap** | Pill `--bg-secondary`, `--text-secondary`, mono 11px |
| **NumberField (scrubbable)** | Drag label to scrub; arrows ±1, Shift ±10, Alt ±0.1; unit suffix; clamps & shows validation state; tabular numerals |
| **ColorField / Picker** | Swatch + hex input; popover with area/hue/alpha, document swatches, recent colors, eyedropper (Lucide `Pipette`), contrast ratio vs background shown with pass/fail text (not color alone) |
| **Segmented control** | Used for Drawing Style (Architect / Artist / Cartoonist) with Lucide icons and labels; selected uses accent-subtle |
| **Panel** | 12px padding, header 32px with title, collapse chevron, optional action icons |
| **TreeRow (Layers)** | 28px height; indent 16px; eye/lock icon buttons 18px; drag handle on hover; inline rename on double-click; selected = accent-subtle + 2px accent inline-start bar |
| **Toast** | Bottom-center above status bar; max 3 stacked; severity by icon + text (not color alone); undo action when relevant |
| **Dialog** | `--bg-elevated`, `--radius-panel`, focus trap, primary action on inline-end side (mirrors in RTL) |
| **Command Palette** | Centered 560px wide, top 15% of window, `--radius-panel`; input 40px; results grouped (Tools / Actions / Settings / Recent); each row: icon, label, shortcut KeyCap; fuzzy match highlighted; Enter runs, Esc closes; opens with Ctrl+K |
| **Shortcut Cheat-Sheet** | Modal listing shortcuts grouped by area; search field; shows user overrides |
| **Minimap** | 160x110px floating bottom corner of canvas, `--radius-menu`, viewport rectangle in accent outline; collapsible |
| **History Panel** | List of command labels, current position highlighted, click to jump; icon per command type |
| **Empty states** | 24px Lucide icon (`--text-muted`), one-line explanation, one primary action — never blank panels |
| **Error banner / boundary** | Explains what happened, what is safe, and offers action (Retry / Open recovery / Copy diagnostics); never raw stack trace to user |
| **Welcome / Start screen** | Recent projects (thumbnail, name, date), New Project (CTA 12–14px radius), Open, Templates; keyboard accessible |

## 12. Interaction Specs

- **Canvas cursors:** Select (default arrow), Hand (grab/grabbing), Pen/Pencil (crosshair variants), Text (I-beam), Eraser (circle sized to eraser), resize/rotate cursors rotate with the object. Cursors are vector assets, theme-independent contrast (outlined).
- **Selection visuals:** 1px `--accent-primary` outline; 8px square handles (white fill, accent border, 1px) ; rotation handle 24px above top; hover outline at 50% accent opacity; multi-select shows dashed bounding box; locked objects show small lock glyph (Lucide `Lock`, 12px) only on hover.
- **Smart guides:** 1px lines in `--accent-hover`; distance labels as small pills (`--bg-elevated`, mono 11px); appear only while dragging; snap threshold 6 screen-px (constant `SNAP_THRESHOLD_PX`).
- **Grid:** dots at zoom < 400%, lines at >= 400%; fades out below 25% zoom to avoid moiré; major lines every 5 cells slightly stronger (still `--canvas-grid` family, +alpha).
- **Zoom UX:** wheel = zoom to cursor (Ctrl/pinch) / pan (plain wheel configurable); zoom presets menu (25/50/100/200/Fit/Selection); status bar zoom field editable.
- **Drawing style preview:** hovering a style option shows live preview on the selection without committing (preview state, one command on click).
- **Drag & drop import:** dashed accent outline over canvas with label "Drop to import"; unsupported types show clear toast.
- **Docking toolbar:** switch via View menu or drag the toolbar grip toward top/bottom edge; 160ms slide; preserved state; keyboard alternative in command palette ("Dock toolbar bottom").
- **Motion:** 120–160ms ease-out; none for continuous canvas manipulation; reduced-motion removes slides/fades.
- **Autosave indicator (status bar):** "Saved" (check icon) / "Saving…" (spinner) / "Unsaved changes" (dot) / "Recovery available" (warning icon) — text always present.
- **Destructive actions:** use `--status-danger` only for confirm button in dialogs; deletions are undoable instead of confirmed wherever possible (prefer undo over confirm dialogs).

## 13. Default Keyboard Shortcuts (single source: `CommandRegistry`; user-overridable)

| Area | Shortcut |
| :--- | :--- |
| Tools | V Select · H Hand (or hold Space) · P Pen · N Pencil · B Brush · E Eraser · X Laser pointer · T Text · R Rectangle · O Ellipse · L Line · A Arrow · C Connector · F Frame · I Image |
| Edit | Ctrl+Z / Ctrl+Shift+Z (and Ctrl+Y) · Ctrl+X/C/V · Ctrl+D Duplicate · Delete/Backspace · Ctrl+A |
| Arrange | Ctrl+G Group · Ctrl+Shift+G Ungroup · Ctrl+] / Ctrl+[ forward/back · Ctrl+Shift+] / [ front/back · Ctrl+L Lock · Ctrl+Shift+H Hide |
| View | Ctrl+0 Fit · Ctrl+1 100% · Ctrl+2 Zoom to Selection · Ctrl+= / Ctrl+- zoom · Ctrl+' Grid · Ctrl+; Guides · Ctrl+R Rulers |
| App | Ctrl+K Palette · Ctrl+S Save · Ctrl+Shift+S Save As · Ctrl+O Open · Ctrl+N New · Ctrl+E Export · Ctrl+, Settings · `?` Shortcuts |
Rules: no conflicts with WebView2/Windows reserved combos (validated by test); letter shortcuts disabled while a text field/editor has focus; shortcuts shown in tooltips and menus automatically from the registry.

## 14. Localization & RTL Details

- Languages V1: **Arabic (RTL)** and **English (LTR)**; language switch applies without restart; persisted.
- Mirror in RTL: panel order (Layers/Inspector swap sides), toolbar group order, chevrons/arrows icons (use `rtl:rotate-180` or mirrored icon variants for directional icons such as undo/redo, indent, chevrons; do NOT mirror non-directional icons like Lock, Eye).
- Do not mirror: canvas content, rulers' numeric direction (configurable), media/PDF content, numeric/coordinate fields (always LTR digits via `dir="ltr"` on number inputs; Arabic-Indic digits optional preference).
- Fonts: Arabic UI uses the Arabic stack from §3; line-height +2px for Arabic text blocks; no letter-spacing on Arabic.
- All strings via i18n keys (no literals in components); keys namespaced by feature; pluralization via the i18n library (Arabic has multiple plural forms).

## 15. Accessibility Checklist (testable)

- Contrast: text >= 4.5:1, UI boundaries/icons >= 3:1 in both themes (script-verified from tokens).
- All controls reachable by Tab; toolbar uses roving tabindex with arrow keys; flyouts return focus to trigger on close.
- `aria-label` for every icon-only control; `aria-pressed` for toggles; live region for toasts and autosave status.
- Focus ring `:focus-visible` 2px accent, offset 2px, never removed.
- Hit targets >= 32px (toolbar 36px).
- Canvas: provide an accessible object list (Layers panel) + keyboard nudge (arrows 1px, Shift 10px) + Tab cycles selection; status announcements for selection changes.
- No information by color alone (status uses icon + text).
- `prefers-reduced-motion` and `prefers-contrast` honored (high-contrast variant: border tokens strengthened; defined as derived overrides, not new palette).

## 16. Dev-Facing Design Rules (to keep UI consistent without inventing)

1. Colors only through CSS variables / Tailwind theme keys mapped 1:1 to §2 tokens (naming: `bg-surface`, `text-secondary`, `border-default`, `accent`...). A new token requires editing this document first.
2. Spacing only from the 4px scale; sizes from component specs above. No arbitrary `px` values in components (`[13px]` forbidden).
3. One icon wrapper `<Icon name=... size=... />` in `ui-kit` enforcing stroke width and sizes (18/20/24); direct `lucide-react` imports allowed only inside `ui-kit`.
4. Every new component: Storybook story (Dark/Light × LTR/RTL), states (default/hover/active/disabled/focus), a11y test, and a usage note.
5. Visual regression baselines updated only with explicit reviewer note ("intentional design change") referencing this file.
6. Z-index scale (single list in tokens): canvas 0 · canvas-overlays 10 · panels 20 · toolbar 30 · flyouts/menus 40 · dialogs 50 · toasts 60 · tooltips 70.
