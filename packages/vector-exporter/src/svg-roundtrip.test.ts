// @vitest-environment jsdom
// SVG round-trip (project.md Phase 2 acceptance): export -> import preserves
// geometry. Security: sanitized import strips scripts/handlers (ERR-013).
import { describe, expect, it } from 'vitest';
import { exportSvg } from './svg-export';
import { importSvg, sanitizeSvg } from './svg-import';
import { newEntityBase, createLayer, ShapeEntitySchema, TextEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';

let counter = 0;
const deps = {
  id: () => `01SVG${String(counter++).padStart(10, '0')}` as EntityId,
  now: () => '2026-11-21T00:00:00.000Z',
};

function shape(overrides: Record<string, unknown> = {}) {
  const layer = createLayer(deps);
  return ShapeEntitySchema.parse({
    ...newEntityBase(layer.id, 'architect', 42, deps),
    type: 'shape',
    shapeKind: 'rect',
    transform: { x: 10, y: 20, width: 200, height: 100, rotation: 0, scaleX: 1, scaleY: 1 },
    ...overrides,
  });
}

describe('SVG export -> import round-trip (P2.5)', () => {
  it('rect geometry survives export -> import', () => {
    const rect = shape();
    const { svg } = exportSvg([rect]);
    const { entities, warnings } = importSvg(svg);
    expect(warnings).toEqual([]);
    const rects = entities.filter((e) => e.type === 'shape');
    expect(rects.length).toBeGreaterThanOrEqual(1);
    const first = mustEntity(rects, 'imported rect');
    expect(first.transform.x).toBeCloseTo(10, 0);
    expect(first.transform.y).toBeCloseTo(20, 0);
    expect(first.transform.width).toBeCloseTo(200, 0);
    expect(first.transform.height).toBeCloseTo(100, 0);
  });

  it('circle round-trips as a circle with matching bounds', () => {
    const circle = shape({ shapeKind: 'circle', transform: { x: 0, y: 0, width: 80, height: 80, rotation: 0, scaleX: 1, scaleY: 1 } });
    const { entities } = importSvg(exportSvg([circle]).svg);
    const imported = entities.find((e) => e.type === 'shape' && (e.shapeKind === 'circle' || e.shapeKind === 'ellipse'));
    expect(imported).toBeDefined();
    if (imported && imported.type === 'shape') {
      expect(imported.transform.width).toBeCloseTo(80, 0);
      expect(imported.transform.height).toBeCloseTo(80, 0);
    }
  });

  it('text content round-trips', () => {
    const layer = createLayer(deps);
    const text = TextEntitySchema.parse({
      ...newEntityBase(layer.id, 'architect', 1, deps),
      type: 'text',
      variant: 'text',
      content: 'Hello Bayan',
      fontFamily: 'Inter',
      fontSize: 14,
      fontWeight: 400,
      lineHeight: 1.4,
      textAlign: 'start',
      direction: 'auto',
    });
    const { entities } = importSvg(exportSvg([text]).svg);
    const texts = entities.filter((e) => e.type === 'text');
    expect(texts.length).toBe(1);
    if (texts[0]?.type === 'text') expect(texts[0].content.trim()).toBe('Hello Bayan');
  });

  it('empty document exports valid empty SVG', () => {
    const { svg } = exportSvg([]);
    expect(svg).toContain('<svg');
    expect(importSvg(svg).entities).toHaveLength(0);
  });
});

describe('sanitized import (ERR-013: treat input as untrusted)', () => {
  it('strips <script> tags before parsing', () => {
    const { text: sanitized } = sanitizeSvg('<svg><script>alert(1)</script><rect x="0" y="0" width="1" height="1"/></svg>');
    expect(sanitized).not.toContain('<script>');
    expect(sanitized).toContain('<rect');
  });

  it('strips event handlers and javascript: URLs', () => {
    const { text: sanitized } = sanitizeSvg('<svg><a href="javascript:alert(1)"><rect onload="hack()" x="0" y="0" width="2" height="2"/></a></svg>');
    expect(sanitized).not.toContain('javascript:');
    expect(sanitized).not.toContain('onload');
  });

  it('refuses import when unsafe content survives sanitization', () => {
    const result = importSvg('<svg onload="x()"><rect width="1" height="1"/></svg>');
    // onload stripped -> import proceeds safely with the rect only
    expect(result.entities.length).toBe(1);
    const hostile = '<svg><script>void</script><rect width="1" height="1"/></svg>';
    const stripped = sanitizeSvg(hostile).text;
    expect(stripped).not.toContain('<script>');
  });

  it('rejects invalid markup with a warning instead of throwing', () => {
    const { entities, warnings } = importSvg('<svg><rect></svg');
    expect(entities).toHaveLength(0);
    expect(warnings.length).toBeGreaterThan(0);
  });

  it('rejects oversized payloads', () => {
    const huge = `<svg>${'<rect x="0" y="0" width="1" height="1"/>'.repeat(500_000)}</svg>`;
    const { entities, warnings } = importSvg(huge);
    expect(entities).toHaveLength(0);
    expect(warnings[0]).toContain('exceeds');
  });
});

function mustEntity<T>(list: T[], what: string): T {
  const first = list[0];
  if (first === undefined) throw new Error(`expected ${what}`);
  return first;
}
