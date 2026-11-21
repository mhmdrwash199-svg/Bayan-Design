import { describe, expect, it } from 'vitest';
import { eventToShortcut, isTextEntryTarget } from './global-shortcuts';

function keyEvt(init: Partial<KeyboardEvent>): KeyboardEvent {
  return new KeyboardEvent('keydown', { key: 'a', bubbles: true, ...init });
}

describe('eventToShortcut (design.md §13 notation)', () => {
  it('maps plain letters', () => {
    expect(eventToShortcut(keyEvt({ key: 'v' }))).toBe('v');
  });

  it('maps Ctrl combinations', () => {
    expect(eventToShortcut(keyEvt({ key: 'z', ctrlKey: true }))).toBe('Ctrl+z');
  });

  it('maps Ctrl+Shift combinations', () => {
    expect(eventToShortcut(keyEvt({ key: 'Z', ctrlKey: true, shiftKey: true }))).toBe('Ctrl+Shift+z');
  });

  it('returns null for bare modifier keys', () => {
    expect(eventToShortcut(keyEvt({ key: 'Control' }))).toBeNull();
    expect(eventToShortcut(keyEvt({ key: 'Shift' }))).toBeNull();
  });
});

describe('isTextEntryTarget (letter suppression while typing)', () => {
  it('is true for input/textarea/contenteditable', () => {
    const input = document.createElement('input');
    expect(isTextEntryTarget(input)).toBe(true);
    const area = document.createElement('textarea');
    expect(isTextEntryTarget(area)).toBe(true);
  });

  it('is false for buttons and body', () => {
    expect(isTextEntryTarget(document.createElement('button'))).toBe(false);
    expect(isTextEntryTarget(document.body)).toBe(false);
  });
});
