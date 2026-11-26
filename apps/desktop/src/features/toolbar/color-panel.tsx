/**
 * Floating colour panel: opens from the toolbar button, sits above every other
 * panel, can be dragged anywhere, and closes only when its button is pressed
 * again (clicking the canvas or other panels never dismisses it).
 */
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { GripHorizontal } from '@bayan/ui-kit';
import { useDocStore } from '../../stores/doc-store';
import { ColorPanelBody } from './color-panel-body';

const POS_KEY = 'bayan:colorpanel:pos:v1';
/** Matches --panel-colors-width (20rem); measured at the current UI scale. */
const PANEL_WIDTH_REM = 20;

interface PanelPos {
  x: number;
  y: number;
}

/** Panel width in CSS pixels for the active interface scale (root font size). */
function panelWidth(): number {
  if (typeof document === 'undefined') return 320;
  const rootSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  return (Number.isFinite(rootSize) ? rootSize : 16) * PANEL_WIDTH_REM;
}

function readPanelPos(): PanelPos | null {
  if (typeof window === 'undefined') return null;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(POS_KEY) ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return null;
    const pos = parsed as Partial<PanelPos>;
    return typeof pos.x === 'number' && typeof pos.y === 'number' ? { x: pos.x, y: pos.y } : null;
  } catch {
    return null;
  }
}

function writePanelPos(pos: PanelPos): void {
  try {
    window.localStorage.setItem(POS_KEY, JSON.stringify(pos));
  } catch {
    // Position memory is optional.
  }
}

/** Keep the panel fully on screen. */
function clampPos(x: number, y: number): PanelPos {
  const maxX = Math.max(8, window.innerWidth - panelWidth() - 8);
  const maxY = Math.max(8, window.innerHeight - window.innerHeight * 0.7 - 8);
  return { x: Math.min(Math.max(8, x), maxX), y: Math.min(Math.max(8, y), maxY) };
}

function readVar(name: string): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function PanelHeader({ pos, strokeColor, onMove }: { pos: PanelPos; strokeColor: string; onMove: (next: PanelPos) => void }) {
  const { t } = useTranslation();
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const startDrag = (e: React.PointerEvent<HTMLDivElement>): void => {
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveDrag = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (!drag.current) return;
    onMove(clampPos(e.clientX - drag.current.dx, e.clientY - drag.current.dy));
  };
  const endDrag = (): void => {
    drag.current = null;
  };
  return (
    <div
      data-color-panel-handle
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="flex cursor-move touch-none select-none items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2"
    >
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.09em] text-[var(--text-muted)]">
        <GripHorizontal size={15} aria-hidden />
        {t('app.toolbar.colors')}
      </span>
      <span className="h-3.5 w-8 rounded-full border border-[var(--border-default)]" style={{ backgroundColor: strokeColor }} />
    </div>
  );
}

function FloatingPanel({ pos, onMove }: { pos: PanelPos; onMove: (next: PanelPos) => void }) {
  const { t } = useTranslation();
  const stroke = useDocStore((s) => s.drawDefaults.strokeColor);
  const fill = useDocStore((s) => s.drawDefaults.fillColor);
  const opacity = useDocStore((s) => s.drawDefaults.opacity);
  const width = useDocStore((s) => s.drawDefaults.strokeWidth);
  const update = useDocStore((s) => s.updateSelectedStyle);
  const strokeColor = stroke || readVar('--swatch-stroke-1');

  return (
    <div
      role="dialog"
      aria-label={t('app.toolbar.colors')}
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-[var(--z-flyouts)] w-[var(--panel-colors-width)] overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-elevated)] shadow-[var(--shadow-flyout)]"
    >
      <PanelHeader pos={pos} strokeColor={strokeColor} onMove={onMove} />
      <div className="max-h-[calc(100vh-120px)] overflow-y-auto p-3">
        <ColorPanelBody
          stroke={strokeColor}
          fill={fill}
          opacity={opacity}
          width={width}
          onStroke={(color) => update({ strokeColor: color })}
          onFill={(color) => update({ fillColor: color })}
          onOpacity={(value) => update({ opacity: value })}
          onWidth={(value) => update({ strokeWidth: value })}
        />
      </div>
    </div>
  );
}

/** Toolbar trigger: press again to hide the panel; nothing else hides it. */
export function ColorPanel() {
  const { t } = useTranslation();
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PanelPos | null>(readPanelPos);
  const stroke = useDocStore((s) => s.drawDefaults.strokeColor);
  const fill = useDocStore((s) => s.drawDefaults.fillColor);
  const strokeColor = stroke || readVar('--swatch-stroke-1');

  const moveTo = (next: PanelPos): void => {
    setPos(next);
    writePanelPos(next);
  };

  const toggle = (): void => {
    if (!open) {
      if (pos) moveTo(clampPos(pos.x, pos.y));
      else if (anchorRef.current) {
        const rect = anchorRef.current.getBoundingClientRect();
        moveTo(clampPos(rect.right - panelWidth(), rect.bottom + 10));
      }
    }
    setOpen((value) => !value);
  };

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        title={t('app.toolbar.colors')}
        aria-label={t('app.toolbar.colors')}
        className={`relative flex h-[var(--toolbutton-size)] w-[var(--toolbutton-size)] items-center justify-center rounded-[var(--radius-tool)] border border-transparent transition-colors hover:bg-[var(--bg-secondary)] ${
          open ? 'text-[var(--accent-primary)]' : ''
        }`}
      >
        <span className="relative block h-6 w-6 rounded-full border border-[var(--border-default)]" style={{ backgroundColor: fill ?? strokeColor }}>
          <span
            className="absolute -bottom-1 -end-1 block h-3 w-3 rounded-full border-2 border-[var(--bg-surface)]"
            style={{ backgroundColor: strokeColor }}
          />
        </span>
      </button>
      {open && pos ? createPortal(<FloatingPanel pos={pos} onMove={moveTo} />, document.body) : null}
    </>
  );
}
