import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUiStore } from '../../stores/ui-store';

interface DevStats {
  fps: number;
  frameMs: number;
}

/**
 * Developer Mode overlay (feature #26, MUST Phase 1–2, dev builds only): live
 * FPS/frame-time via requestAnimationFrame plus store state readouts.
 * Gated by `import.meta.env.DEV` so production builds exclude the rAF loop.
 */
export function DevOverlay() {
  const { t } = useTranslation();
  const visible = useUiStore((s) => s.devOverlayVisible);
  const activeTool = useUiStore((s) => s.activeTool);
  const selectionCount = useUiStore((s) => s.selectionCount);
  const [stats, setStats] = useState<DevStats>({ fps: 0, frameMs: 0 });
  const rafRef = useRef(0);

  useEffect(() => {
    if (!visible || !import.meta.env.DEV) return;
    let last = performance.now();
    let frames = 0;
    let acc = 0;
    const loop = (now: number): void => {
      const delta = now - last;
      last = now;
      acc += delta;
      frames += 1;
      if (acc >= 500) {
        const fps = Math.round((frames * 1000) / acc);
        setStats({ fps, frameMs: Math.round((acc / frames) * 10) / 10 });
        acc = 0;
        frames = 0;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label={t('app.devTools.title')}
      className="z-[var(--z-canvas-overlays)] absolute inline-end-3 top-3 rounded-[var(--radius-menu)] border border-[var(--border-default)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-xs text-[var(--text-secondary)] shadow-[var(--shadow-panel)]"
    >
      <p className="mb-1 font-semibold text-[var(--text-primary)]">{t('app.devTools.title')}</p>
      <p className="num" dir="ltr">
        {t('app.devTools.fps')}: {stats.fps} | {t('app.devTools.frameMs')}: {stats.frameMs}ms
      </p>
      <p className="num" dir="ltr">
        {t('app.devTools.entities')}: {selectionCount}
      </p>
      <p>
        {t('app.devTools.activeTool')}: {activeTool}
      </p>
    </div>
  );
}
