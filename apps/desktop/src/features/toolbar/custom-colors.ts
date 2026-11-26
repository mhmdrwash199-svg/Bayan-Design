/**
 * Personal colour palette: starts empty on a fresh install and grows only from
 * the user's + picker. Saved on this machine so it survives restarts.
 */
import { useState } from 'react';

const STORAGE_KEY = 'bayan:palette:v2';
const MAX_COLORS = 24;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function readColors(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === 'string' && HEX_COLOR.test(value)).slice(-MAX_COLORS);
  } catch {
    return [];
  }
}

function writeColors(colors: string[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(colors));
  } catch {
    // Palette persistence is a convenience; ignore storage failures.
  }
}

export interface CustomColors {
  colors: string[];
  add: (color: string) => void;
  remove: (color: string) => void;
}

export function useCustomColors(): CustomColors {
  const [colors, setColors] = useState<string[]>(readColors);
  const update = (change: (prev: string[]) => string[]): void => {
    setColors((prev) => {
      const next = change(prev).slice(-MAX_COLORS);
      writeColors(next);
      return next;
    });
  };
  const add = (color: string): void => {
    const value = color.trim().toLowerCase();
    if (!HEX_COLOR.test(value)) return;
    update((prev) => [...prev.filter((item) => item.toLowerCase() !== value), value]);
  };
  const remove = (color: string): void => update((prev) => prev.filter((item) => item.toLowerCase() !== color.toLowerCase()));
  return { colors, add, remove };
}
