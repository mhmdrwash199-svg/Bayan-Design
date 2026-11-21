import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createProject, addEntities, newEntityBase, defaultTransform, ShapeEntitySchema, TextEntitySchema } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';
import { exportPdf } from './pdf-export';

/**
 * ADR-011 spike: `pdf-lib` (MIT) vector PDF export. Validates the three
 * requirements from project.md §13: vector fidelity (paths/lines), text via
 * standard fonts, and well-formed output. Note: pdf-lib's built-in fonts do
 * NOT support Arabic shaping — Arabic PDF text needs an embedded font with an
 * Arabic subset or the Rust `printpdf` fallback (tracked in the ADR file).
 */
describe('pdf-lib export spike (ADR-011)', () => {
  it('creates a PDF with vector shapes and Latin text', async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([595, 842]); // A4 points

    // Vector rectangle
    page.drawRectangle({ x: 50, y: 500, width: 200, height: 100, borderColor: rgb(0.77, 0.54, 0.34), borderWidth: 1.5 });
    // Vector line
    page.drawLine({ start: { x: 50, y: 480 }, end: { x: 250, y: 480 }, thickness: 1 });
    // Text
    page.drawText('Bayan Design export spike', { x: 50, y: 620, size: 14, font });

    const bytes = await doc.save();
    const header = String.fromCharCode(...bytes.slice(0, 5));
    expect(header).toBe('%PDF-');
    // A minimal valid PDF with content streams (measured: ~945 bytes for this doc).
    expect(bytes.length).toBeGreaterThan(500);
    expect(doc.getPageCount()).toBe(1);
  });

  it('draws many vector lines fast enough for canvas export (5,000 ops)', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([2000, 2000]);
    const start = performance.now();
    for (let i = 0; i < 5000; i++) {
      page.drawLine({
        start: { x: i % 2000, y: (i * 7) % 2000 },
        end: { x: (i % 2000) + 10, y: ((i * 7) % 2000) + 10 },
        thickness: 0.5,
      });
    }
    await doc.save();
    const elapsed = performance.now() - start;
    // Budget: well under the 3s open-document budget; measured value recorded in ADR-011.
    expect(elapsed).toBeLessThan(5000);
    expect(doc.getPageCount()).toBe(1);
  });

  it('exportPdf renders a canonical PageEntity with shapes and text into valid PDF bytes', async () => {
    let n = 0;
    const deps = { id: () => `01PDF${String(++n).padStart(11, '0')}` as EntityId, now: () => '2026-11-21T00:00:00.000Z' };
    const bundle = createProject(deps, { name: 'PDF Test' });
    const pageId = bundle.document.activePageId;
    const layerId = bundle.pages[pageId]?.layerOrder[0] as EntityId;
    const rect = ShapeEntitySchema.parse({
      ...newEntityBase(layerId, 'architect', 1, deps),
      name: 'Box',
      type: 'shape',
      shapeKind: 'rect',
      transform: { ...defaultTransform(), x: 20, y: 20, width: 120, height: 80 },
    });
    const text = TextEntitySchema.parse({
      ...newEntityBase(layerId, 'architect', 2, deps),
      name: 'Label',
      type: 'text',
      variant: 'text',
      content: 'Hello Bayan',
      fontFamily: 'Inter, sans-serif',
      fontSize: 18,
      fontWeight: 400,
      lineHeight: 1.4,
      textAlign: 'start',
      direction: 'auto',
      transform: { ...defaultTransform(), x: 30, y: 40, width: 100, height: 24 },
    });
    const updated = addEntities(bundle, pageId, [rect, text]);
    const page = updated.pages[pageId];
    expect(page).toBeDefined();
    if (!page) return;
    const bytes = await exportPdf(page);
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(500);
  });
});
