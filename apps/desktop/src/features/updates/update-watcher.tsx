/**
 * Startup updater watcher: one silent check after the shell settles, plus a
 * toast (with a Settings shortcut) when a release is available. Never blocks
 * startup and never surfaces connectivity errors as toasts.
 */
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useUiStore } from '../../stores/ui-store';
import { useUpdateStore } from '../../stores/update-store';
import { isTauriAvailable } from '../../services/preferences';
import { checkForUpdate } from '../../services/updater';

const STARTUP_CHECK_DELAY_MS = 6_000;

export function UpdateWatcher() {
  const { t } = useTranslation();
  const phase = useUpdateStore((s) => s.phase);
  const version = useUpdateStore((s) => s.version);
  const settingsOpen = useUiStore((s) => s.settingsOpen);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);
  const pushToast = useUiStore((s) => s.pushToast);
  const scheduled = useRef(false);
  const notified = useRef<string | null>(null);

  useEffect(() => {
    if (scheduled.current || !isTauriAvailable()) return;
    scheduled.current = true;
    const timer = window.setTimeout(() => void checkForUpdate(), STARTUP_CHECK_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase !== 'available' || !version || settingsOpen) return;
    if (notified.current === version) return;
    notified.current = version;
    pushToast({
      kind: 'info',
      titleKey: 'app.updates.availableTitle',
      message: t('app.updates.availableBody', { version }),
      action: { labelKey: 'app.updates.openSettings', run: () => setSettingsOpen(true) },
    });
  }, [phase, version, settingsOpen, pushToast, setSettingsOpen, t]);

  return null;
}
