/**
 * @bayan/file-engine — .bayan ZIP codec, autosave/recovery helpers, Excel->Table bridge.
 * File I/O happens in src-tauri (Rust); this package orchestrates + validates (entity.md §8).
 */
export {
  serializeBundleToEntries,
  deserializeEntriesToBundle,
  sheetToTableEntity,
  tableEntityToSheet,
} from './bayan-codec';
export type { BayanFileEntry, ImportedSheet } from './bayan-codec';
