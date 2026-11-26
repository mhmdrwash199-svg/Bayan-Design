/**
 * Robust Tauri updater orchestration: manual/silent checks, progress, retry and
 * friendly error mapping. All @tauri-apps/plugin-updater imports stay in this
 * service (project.md §9.3). The updater endpoint and minisign public key come
 * from `src-tauri/tauri.conf.json`.
 */
import i18next from 'i18next';
import { check } from '@tauri-apps/plugin-updater';
import type { DownloadEvent, Update } from '@tauri-apps/plugin-updater';
import { useUpdateStore } from '../stores/update-store';
import { isTauriAvailable } from './preferences';
import { errorMessage } from './app-errors';
import { logger } from './logger';

const CHECK_TIMEOUT_MS = 20_000;
const DOWNLOAD_TIMEOUT_MS = 10 * 60_000;

let pendingUpdate: Update | null = null;
let checking = false;

function state(): ReturnType<typeof useUpdateStore.getState> {
  return useUpdateStore.getState();
}

function currentUpdate(): Update | null {
  return pendingUpdate;
}

const ERROR_RULES: Array<{ pattern: RegExp; key: string }> = [
  { pattern: /signature|minisign|verify/, key: 'app.updates.errors.signature' },
  { pattern: /403|rate limit/, key: 'app.updates.errors.rateLimit' },
  { pattern: /404|not found|could not find/, key: 'app.updates.errors.notPublished' },
  { pattern: /network|dns|timed out|timeout|connection|request failed/, key: 'app.updates.errors.network' },
  { pattern: /permission|access denied|access is denied/, key: 'app.updates.errors.permission' },
];

/** Translate raw updater/plugin failures into actionable Arabic/English text. */
export function friendlyUpdateError(error: unknown): string {
  const raw = errorMessage(error);
  logger.warn(`updater error: ${raw}`);
  const rule = ERROR_RULES.find((candidate) => candidate.pattern.test(raw.toLowerCase()));
  return rule ? i18next.t(rule.key) : i18next.t('app.updates.errors.generic', { message: raw });
}

async function discardPending(): Promise<void> {
  if (!pendingUpdate) return;
  const update = pendingUpdate;
  pendingUpdate = null;
  try {
    await update.close();
  } catch (error: unknown) {
    logger.debug('failed to release previous update resource', error);
  }
}

/** Check the configured endpoint; safe to call from the UI or startup. */
export async function checkForUpdate(): Promise<void> {
  if (!isTauriAvailable()) {
    state().patch({ phase: 'error', error: i18next.t('app.updates.errors.desktopOnly') });
    return;
  }
  if (checking || state().phase === 'downloading' || state().phase === 'installing') return;
  checking = true;
  state().patch({ phase: 'checking', error: null });
  try {
    await discardPending();
    const update = await check({ timeout: CHECK_TIMEOUT_MS });
    const checkedAt = new Date().toISOString();
    if (!update) {
      state().patch({ phase: 'up-to-date', lastChecked: checkedAt, version: null, notes: null, releaseDate: null });
      return;
    }
    pendingUpdate = update;
    state().patch({
      phase: 'available',
      currentVersion: update.currentVersion,
      version: update.version,
      notes: update.body ?? null,
      releaseDate: update.date ?? null,
      lastChecked: checkedAt,
      error: null,
    });
  } catch (error: unknown) {
    state().patch({ phase: 'error', error: friendlyUpdateError(error), lastChecked: new Date().toISOString() });
  } finally {
    checking = false;
  }
}

/** Download and install the available update (Windows exits into the installer). */
export async function installAvailableUpdate(): Promise<void> {
  if (!isTauriAvailable()) {
    state().patch({ phase: 'error', error: i18next.t('app.updates.errors.desktopOnly') });
    return;
  }
  if (!currentUpdate()) await checkForUpdate();
  const update = currentUpdate();
  if (!update) return;
  let downloaded = 0;
  state().patch({ phase: 'downloading', downloadedBytes: 0, totalBytes: null, error: null });
  try {
    await update.downloadAndInstall(
      (event: DownloadEvent) => {
        if (event.event === 'Started') {
          downloaded = 0;
          state().patch({ downloadedBytes: 0, totalBytes: event.data.contentLength ?? null });
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          state().patch({ downloadedBytes: downloaded });
        } else {
          state().patch({ phase: 'installing' });
        }
      },
      { timeout: DOWNLOAD_TIMEOUT_MS, restartAfterInstall: true },
    );
    // On Windows the app normally exits here while the NSIS updater takes over.
    state().patch({ phase: 'installing' });
  } catch (error: unknown) {
    await discardPending();
    state().patch({ phase: 'error', error: friendlyUpdateError(error) });
  }
}

/** Release a checked-but-not-installed update (e.g. the user dismissed it). */
export async function discardAvailableUpdate(): Promise<void> {
  await discardPending();
  state().patch({ phase: 'idle', version: null, notes: null, releaseDate: null });
}
