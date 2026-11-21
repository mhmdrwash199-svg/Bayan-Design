import { useTranslation } from 'react-i18next';
import { Magnet, Grid3X3, CircleCheck, CircleDashed } from '@bayan/ui-kit';
import { IconButton } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { commandRegistry } from '../../app/commands/command-registry';

/**
 * Region 9 (design.md §8.2): Bottom status bar, 28px — cursor (X, Y), zoom
 * controls, Snap/Grid toggles, selection count, autosave status (text always
 * present per design.md §12 autosave indicator).
 */
export function StatusBar() {
  const { t } = useTranslation();
  const cursor = useUiStore((s) => s.cursor);
  const zoom = useUiStore((s) => s.zoom);
  const selectionCount = useUiStore((s) => s.selectionCount);
  const saveStatus = useUiStore((s) => s.saveStatus);
  const gridVisible = useUiStore((s) => s.gridVisible);
  const snapEnabled = useUiStore((s) => s.snapEnabled);

  return (
    <footer className="z-[var(--z-panels)] flex h-[var(--statusbar-height)] items-center justify-between border-t border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-secondary)]">
      <div className="flex items-center gap-4">
        <span className="num" dir="ltr" aria-label={t('app.statusBar.cursor')}>
          {t('app.statusBar.cursor')}: {cursor.x}, {cursor.y}
        </span>
        <span aria-live="polite">{t('app.statusBar.selection', { count: selectionCount })}</span>
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          icon={Magnet}
          label={t('app.statusBar.snap')}
          onClick={() => commandRegistry.run('view.snap')}
          active={snapEnabled}
          pressed={snapEnabled}
          size={16}
        />
        <IconButton
          icon={Grid3X3}
          label={t('app.statusBar.grid')}
          onClick={() => commandRegistry.run('view.grid')}
          active={gridVisible}
          pressed={gridVisible}
          size={16}
        />
        <ZoomControl zoom={zoom} />
        <AutosaveIndicator status={saveStatus} />
      </div>
    </footer>
  );
}

function ZoomControl({ zoom }: { zoom: number }) {
  const { t } = useTranslation();
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => commandRegistry.run('view.zoomOut')}
        aria-label={`${t('app.statusBar.zoom')} -`}
        className="px-1 hover:text-[var(--text-primary)]"
      >
        -
      </button>
      <button
        type="button"
        onClick={() => commandRegistry.run('view.zoomReset')}
        className="num min-w-10 rounded-[var(--radius-input)] border border-[var(--border-default)] px-1 py-0.5 text-center"
        dir="ltr"
        aria-label={t('app.statusBar.zoom')}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => commandRegistry.run('view.zoomIn')}
        aria-label={`${t('app.statusBar.zoom')} +`}
        className="px-1 hover:text-[var(--text-primary)]"
      >
        +
      </button>
    </span>
  );
}

function AutosaveIndicator({ status }: { status: 'saved' | 'saving' | 'unsaved' | 'recovery' }) {
  const { t } = useTranslation();
  const IconComponent = status === 'saved' ? CircleCheck : CircleDashed;
  return (
    <span aria-live="polite" className="flex items-center gap-1">
      <IconComponent size={14} strokeWidth={1.75} aria-hidden />
      <span>{t(`app.quickActions.saveStatus.${status}`)}</span>
    </span>
  );
}
