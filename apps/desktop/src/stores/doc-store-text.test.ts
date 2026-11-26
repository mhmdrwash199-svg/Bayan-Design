import { describe, expect, it } from 'vitest';
import { TEXT_PRESETS, textDefaultsFor, withTextDefaults } from './doc-store-text';
import type { ActiveDrawDefaults } from './doc-draw-defaults';

describe('textDefaultsFor', () => {
  it('uses each tool preset until the user changes something', () => {
    expect(textDefaultsFor('heading', {})).toEqual({
      fontFamily: 'Inter, sans-serif',
      fontSize: 36,
      fontWeight: 700,
      textAlign: 'start',
    });
    expect(textDefaultsFor('code', {}).fontFamily).toBe(TEXT_PRESETS.code?.fontFamily);
  });

  it('applies per-tool overrides on top of the preset', () => {
    const values = textDefaultsFor('caption', { caption: { fontSize: 22, textAlign: 'center' } });
    expect(values.fontSize).toBe(22);
    expect(values.textAlign).toBe('center');
    expect(values.fontWeight).toBe(400);
  });

  it('keeps overrides scoped to their own tool', () => {
    const overrides = { heading: { fontSize: 48 } };
    expect(textDefaultsFor('heading', overrides).fontSize).toBe(48);
    expect(textDefaultsFor('text', overrides).fontSize).toBe(20);
  });

  it('falls back to plain text for an unknown tool id', () => {
    expect(textDefaultsFor('missing-tool', {})).toEqual({
      fontFamily: 'Inter, sans-serif',
      fontSize: 20,
      fontWeight: 400,
      textAlign: 'start',
    });
  });
});

const BASE_DEFAULTS: ActiveDrawDefaults = {
  strokeColor: '',
  fillColor: null,
  strokeWidth: 2,
  strokeStyle: 'solid',
  fillStyle: 'hachure',
  edges: 'rounded',
  cornerRadius: 16,
  shapeSides: 6,
  starInnerRadius: 0.5,
  opacity: 1,
  drawingPreset: 'artist',
  textDefaults: {},
};

describe('withTextDefaults', () => {
  it('updates one tool without mutating the previous defaults', () => {
    const next = withTextDefaults(BASE_DEFAULTS, 'heading', { fontSize: 48 });
    expect(next).not.toBe(BASE_DEFAULTS);
    expect(next.textDefaults).toEqual({ heading: { fontSize: 48 } });
    expect(BASE_DEFAULTS.textDefaults).toEqual({});
  });

  it('merges later changes into the same tool and keeps other tools untouched', () => {
    const sized = withTextDefaults(BASE_DEFAULTS, 'heading', { fontSize: 48 });
    const aligned = withTextDefaults(sized, 'heading', { textAlign: 'center' });
    expect(aligned.textDefaults.heading).toEqual({ fontSize: 48, textAlign: 'center' });
    expect(aligned.textDefaults.caption).toBeUndefined();
  });
});
