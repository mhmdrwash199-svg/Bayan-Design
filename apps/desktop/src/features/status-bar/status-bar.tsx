import { useTranslation } from 'react-i18next';
import {
  Magnet,
  Grid3X3,
  CircleCheck,
  CircleDashed,
  Undo2,
  Redo2,
  Layers,
  Command as CommandIcon,
  Minus,
  Plus,
  SlidersHorizontal,
} from '@bayan/ui-kit';
import { IconButton } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { useDocStore } from '../../stores/doc-store';
import { commandRegistry } from '../../app/commands/command-registry';
import { PagesPill } from './pages-pill';

/** Excalidraw-style Floating Bottom Corner Pills. */
export function StatusBar() {
  const { t } = useTranslation();
  const zoom = useUiStore((s) => s.zoom);
  const selectionCount = useDocStore((s) => s.selectedIds.length);
  return (
    <footer className="pointer-events-none fixed inset-x-3 bottom-3 z-[var(--z-panels)] flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
      <div className="pointer-events-auto flex items-center gap-2">
        <ZoomPill zoom={zoom} />
        <PagesPill />
        <div className="flex items-center gap-0.5 rounded-[var(--radius-tool)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 shadow-[var(--shadow-panel)]">
          <IconButton icon={Undo2} label={t('app.quickActions.undo')} onClick={() => commandRegistry.run('edit.undo')} size={16} />
          <IconButton icon={Redo2} label={t('app.quickActions.redo')} onClick={() => commandRegistry.run('edit.redo')} size={16} />
        </div>
        <SelectionPill count={selectionCount} />
        <CursorPill />
      </div>
      <UtilityPill />
    </footer>
  );
}

/** Live selection count (the smoke test and screen readers both depend on it). */
function SelectionPill({ count }: { count: number }) {
  const { t } = useTranslation();
  return (
    <span
      aria-live="polite"
      className="flex items-center rounded-[var(--radius-round)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 shadow-[var(--shadow-panel)]"
    >
      {t('app.statusBar.selection', { count })}
    </span>
  );
}

/** Cursor position in world coordinates, for precise planning work. */
function CursorPill() {
  const { t } = useTranslation();
  const cursor = useUiStore((s) => s.cursor);
  return (
    <span
      title={t('app.statusBar.cursor')}
      className="hidden items-center gap-1 rounded-[var(--radius-round)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2.5 py-1 shadow-[var(--shadow-panel)] md:flex"
      dir="ltr"
    >
      <span className="text-[var(--text-muted)]">X</span>
      <span className="num">{Math.round(cursor.x)}</span>
      <span className="text-[var(--text-muted)]">Y</span>
      <span className="num">{Math.round(cursor.y)}</span>
    </span>
  );
}

function UtilityPill() {
  const { t } = useTranslation();
  const saveStatus = useUiStore((s) => s.saveStatus);
  const gridVisible = useUiStore((s) => s.gridVisible);
  const snapEnabled = useUiStore((s) => s.snapEnabled);
  const layersCollapsed = useUiStore((s) => s.layersCollapsed);
  const inspectorCollapsed = useUiStore((s) => s.inspectorCollapsed);
  return (
    <div className="pointer-events-auto flex items-center gap-1.5 rounded-[var(--radius-tool)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 py-1 shadow-[var(--shadow-panel)]">
      <IconButton
        icon={SlidersHorizontal}
        label={t('app.panels.inspector')}
        onClick={() => commandRegistry.run('view.inspector')}
        active={!inspectorCollapsed}
        pressed={!inspectorCollapsed}
        size={16}
      />
      <IconButton
        icon={Layers}
        label={t('app.panels.layers')}
        onClick={() => commandRegistry.run('view.layers')}
        active={!layersCollapsed}
        pressed={!layersCollapsed}
        size={16}
      />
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
      <span aria-hidden className="mx-0.5 h-4 w-px bg-[var(--border-default)]" />
      <AutosaveIndicator status={saveStatus} />
      <IconButton icon={CommandIcon} label={t('app.shortcuts.open')} onClick={() => commandRegistry.run('app.palette')} size={16} />
    </div>
  );
}

function ZoomPill({ zoom }: { zoom: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-0.5 rounded-[var(--radius-tool)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-0.5 shadow-[var(--shadow-panel)]">
      <button
        type="button"
        onClick={() => commandRegistry.run('view.zoomOut')}
        aria-label={`${t('app.statusBar.zoom')} -`}
        className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
      >
        <Minus size={14} strokeWidth={1.75} aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => commandRegistry.run('view.zoomReset')}
        className="num min-w-12 rounded-[var(--radius-input)] px-1.5 py-1 text-center text-xs text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]"
        dir="ltr"
        aria-label={t('app.statusBar.zoom')}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        onClick={() => commandRegistry.run('view.zoomIn')}
        aria-label={`${t('app.statusBar.zoom')} +`}
        className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
      >
        <Plus size={14} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}

function AutosaveIndicator({ status }: { status: 'saved' | 'saving' | 'unsaved' | 'recovery' }) {
  const { t } = useTranslation();
  const IconComponent = status === 'saved' ? CircleCheck : CircleDashed;
  return (
    <span aria-live="polite" className="flex items-center gap-1 px-1">
      <IconComponent size={14} strokeWidth={1.75} aria-hidden />
      <span>{t(`app.quickActions.saveStatus.${status}`)}</span>
    </span>
  );
}
