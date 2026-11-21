import { describe, it, expect } from 'vitest';
import { createProject } from '@bayan/document-model';
import type { IdTimeDeps } from '@bayan/document-model';
import type { EntityId } from '@bayan/shared-types';
import {
  serializeBundleToEntries,
  deserializeEntriesToBundle,
  sheetToTableEntity,
  tableEntityToSheet,
} from './bayan-codec';

function makeDeps(): IdTimeDeps {
  let n = 0;
  return {
    id: () => `01TEST${String(++n).padStart(10, '0')}` as EntityId,
    now: () => '2026-11-21T00:00:00.000Z',
  };
}

describe('bayan-codec', () => {
  it('round-trips a valid DocumentBundle through ZIP entries', () => {
    const bundle = createProject(makeDeps(), { name: 'Roundtrip Project' });
    const entries = serializeBundleToEntries(bundle);
    expect(entries.map((e) => e.name)).toContain('manifest.json');
    expect(entries.map((e) => e.name)).toContain('document.json');

    const loaded = deserializeEntriesToBundle(entries);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.value.project.name).toBe('Roundtrip Project');
      expect(loaded.value.document.pageOrder).toEqual(bundle.document.pageOrder);
    }
  });

  it('rejects path-traversal entry names (ERR-013 zip-slip guard)', () => {
    const loaded = deserializeEntriesToBundle([{ name: '../evil.json', data: [123, 125] }]);
    expect(loaded.ok).toBe(false);
  });

  it('rejects missing manifest or corrupt JSON gracefully', () => {
    expect(deserializeEntriesToBundle([]).ok).toBe(false);
    expect(deserializeEntriesToBundle([{ name: 'manifest.json', data: [255, 0] }]).ok).toBe(false);
  });

  it('converts an imported Excel sheet to TableEntity and back cleanly', () => {
    const deps = makeDeps();
    const layerId = '01LAYER0000000001' as EntityId;
    const table = sheetToTableEntity(
      { sheet_name: 'Budget', headers: ['Item', 'Cost'], rows: [['Paper', '10'], ['Ink', '25']] },
      layerId,
      'architect',
      deps,
    );
    expect(table.type).toBe('table');
    expect(table.rows).toBe(3);
    expect(table.columns).toBe(2);

    const exported = tableEntityToSheet(table);
    expect(exported.headers).toEqual(['Item', 'Cost']);
    expect(exported.rows).toEqual([
      ['Paper', '10'],
      ['Ink', '25'],
    ]);
  });
});
