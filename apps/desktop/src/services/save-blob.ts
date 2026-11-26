/**
 * Save an exported Blob: native OS save dialog + atomic Rust write inside
 * Tauri, browser download in `pnpm dev:web`. Extension is enforced so a user
 * typing "design" still gets "design.png".
 */
import i18next from 'i18next';
import { blobToBase64 } from './base64';
import { writeFileBase64 } from './files';
import { ensureExtension, pickSavePath } from './native-dialogs';
import { isTauriAvailable } from './preferences';
import { logger } from './logger';

const MIME_FILTERS: Record<string, { name: string; extensions: string[] }[]> = {
  png: [{ name: 'PNG image', extensions: ['png'] }],
  jpg: [{ name: 'JPEG image', extensions: ['jpg', 'jpeg'] }],
  webp: [{ name: 'WebP image', extensions: ['webp'] }],
  svg: [{ name: 'SVG image', extensions: ['svg'] }],
  pdf: [{ name: 'PDF document', extensions: ['pdf'] }],
  csv: [{ name: 'CSV sheet', extensions: ['csv'] }],
};

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export type SaveBlobOutcome = 'saved' | 'cancelled' | 'failed';

/** Persist a blob; returns a discriminated outcome (never throws). */
export async function saveBlob(
  blob: Blob,
  filename: string,
  extension: keyof typeof MIME_FILTERS,
): Promise<SaveBlobOutcome> {
  if (!isTauriAvailable()) {
    downloadBlob(blob, ensureExtension(filename, extension));
    return 'saved';
  }
  const path = await pickSavePath({
    title: i18next.t('app.export.saveTitle'),
    filters: MIME_FILTERS[extension] ?? [],
    defaultPath: ensureExtension(filename, extension),
  });
  if (!path) return 'cancelled';
  try {
    const target = ensureExtension(path, extension);
    const result = await writeFileBase64(target, await blobToBase64(blob));
    if (!result.ok) {
      logger.error(`failed to write export ${target}: ${result.error.message}`, result.error);
      return 'failed';
    }
    return 'saved';
  } catch (error: unknown) {
    logger.error('export write failed', error);
    return 'failed';
  }
}
