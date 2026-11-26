/**
 * Camera-independent bitmap export for the Fabric adapter (PNG/JPG/WebP).
 * The live canvas viewport is temporarily replaced by an identity transform,
 * the tight content bounds define the crop, then the original viewport and
 * background are restored even when encoding fails (ERR-016).
 */
import type { Canvas as FabricCanvas } from 'fabric';
import type { BitmapExportOptions, BitmapExportResult } from './types';

const MAX_PIXELS = 120_000_000;
const MAX_MULTIPLIER = 8;
const EMPTY_PAGE = { left: 0, top: 0, width: 1200, height: 800 };
const JPEG_BACKGROUND = '#ffffff';

const MIME: Record<BitmapExportOptions['format'], string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

interface ExportBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

function contentBounds(canvas: FabricCanvas, padding: number): ExportBounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const object of canvas.getObjects()) {
    if (!object.visible || object.excludeFromExport) continue;
    const box = object.getBoundingRect();
    if (!Number.isFinite(box.width) || !Number.isFinite(box.height) || box.width <= 0 || box.height <= 0) continue;
    minX = Math.min(minX, box.left);
    minY = Math.min(minY, box.top);
    maxX = Math.max(maxX, box.left + box.width);
    maxY = Math.max(maxY, box.top + box.height);
  }
  if (!Number.isFinite(minX)) {
    return { ...EMPTY_PAGE, left: EMPTY_PAGE.left - padding, top: EMPTY_PAGE.top - padding };
  }
  return {
    left: minX - padding,
    top: minY - padding,
    width: Math.max(1, maxX - minX + padding * 2),
    height: Math.max(1, maxY - minY + padding * 2),
  };
}

function canvasToBlob(element: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    element.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`The browser could not encode the ${mime} export`));
      },
      mime,
      quality,
    );
  });
}

function validate(options: BitmapExportOptions): { multiplier: number; padding: number; quality: number } {
  const multiplier = options.multiplier ?? 2;
  const padding = Math.min(512, Math.max(0, options.padding ?? 32));
  const quality = Math.min(1, Math.max(0.1, options.quality ?? 0.92));
  if (!Number.isFinite(multiplier) || multiplier < 0.25 || multiplier > MAX_MULTIPLIER) {
    throw new Error(`Export scale must be between 0.25x and ${MAX_MULTIPLIER}x`);
  }
  return { multiplier, padding, quality };
}

/** Render all visible objects (independent of camera) into a Blob. */
export async function exportSceneBitmap(
  canvas: FabricCanvas,
  options: BitmapExportOptions,
): Promise<BitmapExportResult> {
  const { multiplier, padding, quality } = validate(options);
  const bounds = contentBounds(canvas, padding);
  if (bounds.width * bounds.height * multiplier * multiplier > MAX_PIXELS) {
    throw new Error('Export is too large. Reduce the scale or the amount of content.');
  }
  const previousViewport = canvas.viewportTransform;
  const previousBackground = canvas.backgroundColor;
  const background = options.background ?? (options.format === 'jpeg' ? JPEG_BACKGROUND : null);
  let element: HTMLCanvasElement;
  try {
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    canvas.backgroundColor = background ?? 'transparent';
    element = canvas.toCanvasElement(multiplier, {
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
    });
    const blob = await canvasToBlob(element, MIME[options.format], quality);
    return { blob, width: element.width, height: element.height };
  } finally {
    canvas.setViewportTransform(previousViewport);
    canvas.backgroundColor = previousBackground;
    canvas.requestRenderAll();
  }
}
