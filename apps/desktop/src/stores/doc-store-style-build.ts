/** Shared style builders for entities created from the toolbar. */
import type { DrawingStylePreset } from '@bayan/document-model';

export function dashArrayFor(style: 'solid' | 'dashed' | 'dotted'): number[] | undefined {
  if (style === 'dashed') return [10, 6];
  if (style === 'dotted') return [2, 6];
  return undefined;
}

/** Style fields of the active drawing defaults needed by the builders. */
export interface DrawStyleDefaults {
  fillColor: string | null;
  strokeColor: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed' | 'dotted';
  fillStyle: 'solid' | 'hachure' | 'cross-hatch';
  opacity: number;
}

export function resolvedStrokeColor(strokeColor: string): string {
  if (strokeColor) return strokeColor;
  if (typeof document !== 'undefined') {
    const val = getComputedStyle(document.documentElement).getPropertyValue('--swatch-stroke-1').trim();
    if (val) return val;
  }
  return 'currentColor';
}

export function buildBaseStyle(defaults: DrawStyleDefaults) {
  return {
    fill: defaults.fillColor ? { kind: 'solid' as const, color: defaults.fillColor } : null,
    stroke: {
      color: resolvedStrokeColor(defaults.strokeColor),
      width: defaults.strokeWidth,
      dashArray: dashArrayFor(defaults.strokeStyle),
      lineCap: 'round' as const,
      lineJoin: 'round' as const,
    },
    opacity: defaults.opacity,
  };
}

export function buildDrawingStyle(preset: DrawingStylePreset, fillStyle: DrawStyleDefaults['fillStyle'], seed: number) {
  const roughness = preset === 'architect' ? 0 : preset === 'artist' ? 1.2 : 2.4;
  return {
    preset,
    seed,
    roughness,
    bowing: preset === 'architect' ? 0 : 1,
    fillStyle,
    strokeJitter: preset === 'architect' ? 0 : preset === 'artist' ? 0.5 : 1,
  };
}
