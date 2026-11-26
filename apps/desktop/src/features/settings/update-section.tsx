/**
 * Settings: Application updates - installed version, manual check, release
 * notes, download progress and retry. Errors are already localized by the
 * updater service; this view only presents state.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Download, LoaderCircle, RefreshCw, TriangleAlert } from '@bayan/ui-kit';
import { useUpdateStore } from '../../stores/update-store';
import { useUiStore } from '../../stores/ui-store';
import { getAppInfo, isTauriAvailable } from '../../services/preferences';
import { checkForUpdate, installAvailableUpdate } from '../../services/updater';

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Progress({ downloaded, total }: { downloaded: number; total: number | null }) {
  const { t } = useTranslation();
  const percent = total && total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : null;
  return (
    <div className="mt-2">
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-secondary)]" role="progressbar" aria-valuenow={percent ?? undefined} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-[var(--accent-primary)] transition-[width]" style={{ width: `${percent ?? 15}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-[var(--text-muted)]" dir="ltr">
        {percent === null ? formatBytes(downloaded) : `${percent}% · ${formatBytes(downloaded)}${total ? ` / ${formatBytes(total)}` : ''}`}
      </p>
      <span className="sr-only">{t('app.updates.downloading')}</span>
    </div>
  );
}

function StatusLine() {
  const { t } = useTranslation();
  const phase = useUpdateStore((s) => s.phase);
  const version = useUpdateStore((s) => s.version);
  const error = useUpdateStore((s) => s.error);
  const lastChecked = useUpdateStore((s) => s.lastChecked);
  const locale = useUiStore((s) => s.locale);
  if (phase === 'checking') {
    return (
      <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
        <LoaderCircle size={14} strokeWidth={1.75} className="animate-spin" aria-hidden />
        {t('app.updates.checking')}
      </p>
    );
  }
  if (phase === 'available') return <p className="text-xs font-medium text-[var(--accent-primary)]">{t('app.updates.available', { version })}</p>;
  if (phase === 'up-to-date') {
    return (
      <p className="flex items-center gap-1.5 text-xs text-[var(--status-success)]">
        <CircleCheck size={14} strokeWidth={1.75} aria-hidden />
        {t('app.updates.upToDate')}
      </p>
    );
  }
  if (phase === 'error') {
    return (
      <p className="flex items-start gap-1.5 text-xs text-[var(--status-danger)]">
        <TriangleAlert size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
        <span>{error}</span>
      </p>
    );
  }
  if (lastChecked) {
    return <p className="text-[11px] text-[var(--text-muted)]">{t('app.updates.lastChecked', { date: new Date(lastChecked).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US') })}</p>;
  }
  return <p className="text-xs text-[var(--text-muted)]">{t('app.updates.idle')}</p>;
}

function ActionButtons() {
  const { t } = useTranslation();
  const phase = useUpdateStore((s) => s.phase);
  const busy = phase === 'checking' || phase === 'downloading' || phase === 'installing';
  return (
    <div className="flex flex-wrap gap-2">
      {phase === 'available' ? (
        <button
          type="button"
          onClick={() => void installAvailableUpdate()}
          className="inline-flex items-center gap-1.5 rounded-[var(--radius-input)] bg-[var(--accent-primary)] px-3 py-1.5 text-sm font-medium text-[var(--bg-surface)] hover:bg-[var(--accent-hover)]"
        >
          <Download size={15} strokeWidth={1.75} aria-hidden />
          {t('app.updates.install')}
        </button>
      ) : null}
      {phase === 'error' ? (
        <button
          type="button"
          onClick={() => void checkForUpdate()}
          className="inline-flex items-center gap-1.5 rounded-[var(--radius-input)] border border-[var(--border-default)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
        >
          <RefreshCw size={15} strokeWidth={1.75} aria-hidden />
          {t('app.updates.retry')}
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => void checkForUpdate()}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-[var(--radius-input)] border border-[var(--border-default)] px-3 py-1.5 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] disabled:opacity-50"
      >
        <RefreshCw size={15} strokeWidth={1.75} className={phase === 'checking' ? 'animate-spin' : ''} aria-hidden />
        {t('app.updates.check')}
      </button>
    </div>
  );
}

function useInstalledVersion(fromCheck: string | null): string | null {
  const [appVersion, setAppVersion] = useState<string | null>(fromCheck);
  const desktop = isTauriAvailable();
  useEffect(() => {
    if (!desktop) return;
    void getAppInfo().then((result) => {
      if (result.ok) setAppVersion(result.value.version);
    });
  }, [desktop]);
  useEffect(() => {
    if (fromCheck) setAppVersion(fromCheck);
  }, [fromCheck]);
  return appVersion;
}

function ReleaseDetails({ notes, releaseDate }: { notes: string | null; releaseDate: string | null }) {
  const { t } = useTranslation();
  return (
    <>
      {notes ? (
        <div className="mt-2 max-h-32 overflow-y-auto whitespace-pre-line rounded-[var(--radius-input)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
          {notes}
        </div>
      ) : null}
      {releaseDate ? <p className="mt-1 text-[11px] text-[var(--text-muted)]">{t('app.updates.released', { date: new Date(releaseDate).toLocaleDateString() })}</p> : null}
    </>
  );
}

function UpdateBody() {
  const { t } = useTranslation();
  const phase = useUpdateStore((s) => s.phase);
  const notes = useUpdateStore((s) => s.notes);
  const releaseDate = useUpdateStore((s) => s.releaseDate);
  const downloaded = useUpdateStore((s) => s.downloadedBytes);
  const total = useUpdateStore((s) => s.totalBytes);
  return (
    <>
      <div className="mt-2">
        <StatusLine />
      </div>
      {phase === 'downloading' ? <Progress downloaded={downloaded} total={total} /> : null}
      {phase === 'installing' ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--accent-primary)]">
          <LoaderCircle size={14} strokeWidth={1.75} className="animate-spin" aria-hidden />
          {t('app.updates.installing')}
        </p>
      ) : null}
      {phase === 'available' ? <ReleaseDetails notes={notes} releaseDate={releaseDate} /> : null}
      <div className="mt-3">
        <ActionButtons />
      </div>
    </>
  );
}

/** Update block for the settings dialog. */
export function UpdateSection() {
  const { t } = useTranslation();
  const installedVersion = useUpdateStore((s) => s.currentVersion);
  const appVersion = useInstalledVersion(installedVersion);
  const desktop = isTauriAvailable();
  return (
    <section className="mt-4 border-t border-[var(--border-default)] pt-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-[var(--text-primary)]">{t('app.updates.title')}</h3>
        <span className="text-[11px] text-[var(--text-muted)]" dir="ltr">
          {t('app.updates.currentVersion', { version: appVersion ?? installedVersion ?? '1.0.0' })}
        </span>
      </div>
      {desktop ? <UpdateBody /> : <p className="mt-2 text-xs text-[var(--text-muted)]">{t('app.updates.desktopOnly')}</p>}
    </section>
  );
}
