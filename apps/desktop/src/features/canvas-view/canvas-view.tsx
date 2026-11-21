import { useTranslation } from 'react-i18next';
import { MousePointer2 } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';

/**
 * Region 4 (design.md §8.2): Infinite Canvas surface. Phase 1 renders the
 * themed placeholder surface (grid dots, cursor tracking, active-tool cursor
 * affordance); the graphics-engine mounts here in Phase 2 (feature folder keeps
 * this file free of business logic per project.md §9.3).
 */
export function CanvasView() {
  const { t } = useTranslation();
  const activeTool = useUiStore((s) => s.activeTool);
  const setCursor = useUiStore((s) => s.setCursor);
  const gridVisible = useUiStore((s) => s.gridVisible);
  const zoom = useUiStore((s) => s.zoom);

  const gridClass = gridVisible ? 'canvas-grid-dots' : '';

  return (
    <div
      role="application"
      aria-label={t('app.name')}
      data-active-tool={activeTool}
      className={`relative h-full min-w-0 flex-1 overflow-hidden bg-app ${gridClass}`}
      onPointerMove={(e) => {
        // Phase 1: screen-space cursor readout only; world coords arrive with
        // the CameraController (P2.2, ERR-009 branding).
        setCursor(Math.round(e.clientX), Math.round(e.clientY));
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inline-start-4 top-4 flex items-center gap-2 rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-1.5 text-sm text-[var(--text-secondary)]"
      >
        <MousePointer2 size={16} strokeWidth={1.75} aria-hidden />
        <span>{t(`app.toolbar.tools.${activeTool === 'select' ? 'select' : activeTool}`)}</span>
        <span className="num text-xs text-[var(--text-muted)]" dir="ltr">
          {Math.round(zoom * 100)}%
        </span>
      </div>
    </div>
  );
}
