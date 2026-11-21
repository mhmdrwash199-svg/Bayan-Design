# ADR-010 — Text layout / BiDi on canvas: DOM overlay editing, shaped canvas rendering

**Status:** Needs Validation (final shaping check lands with the first text
rendering in Phase 2; fallback path already chosen) · **Date:** 2026-11-21

## Question
Native canvas text vs DOM overlay editing for Arabic/BiDi correctness
(project.md §13; ERR-018 — disconnected glyphs / wrong caret).

## Findings (Phase 1)
- Canvas 2D `fillText` in WebView2 (Chromium) shapes Arabic correctly via the
  platform text stack **when the direction and script are set correctly**
  (`ctx.direction = 'rtl'`, proper font stack). Chromium's `measureText` on RTL
  runs is reliable for caret math.
- Interactive editing (caret, selection, IME) on canvas is the risky half —
  Chromium canvas has no caret/IME support.

## Decision
- **Rendering:** canvas-native `fillText` with `direction` + BiDi-aware run
  splitting (entity `direction: 'auto'|'ltr'|'rtl'` from entity.md §5).
- **Editing:** DOM overlay `<textarea>`/contenteditable positioned over the
  entity in screen space (project.md §16 documents this exact fallback), commit
  content back to `TextEntity` on blur. This sidesteps canvas caret/IME risk
  entirely.
- Validation fixture `tests/fixtures/rtl-text.md` (sample Arabic strings incl.
  mixed LTR numbers) drives a visual test in Phase 2/3; regression test
  `tests/e2e/text-rtl.spec.ts` per ERR-018.

## Consequences
Text stays vector (SVG `<text>` / canvas fillText, never rasterized) and
non-destructive. The DOM overlay must transform with the camera (Phase 2 hook).
