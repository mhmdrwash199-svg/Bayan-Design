/**
 * Floating quick-actions bar above the current selection (Excalidraw-style):
 * colour, layer order, lock, duplicate, edit text and delete without leaving
 * the canvas. Hidden while the text editor is open.
 */
import { useTranslation } from 'react-i18next';
import { BringToFront, SendToBack, Copy, Lock, LockOpen, Pencil, Trash2, Group, Ungroup } from '@bayan/ui-kit';
import { unionBounds, worldToScreen } from '@bayan/canvas-controller';
import type { Viewport } from '@bayan/canvas-controller';
import type { Camera, WorldPoint } from '@bayan/shared-types';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';

const QUICK_SWATCHES = ['--swatch-stroke-1', '--swatch-stroke-2', '--swatch-stroke-3', '--swatch-stroke-4'];

interface ToolbarAction {
  id: string;
  label: string;
  icon: typeof Copy;
  onClick: () => void;
}

function useSelection(): AnyCanvasEntity[] {
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const selectedIds = useDocStore((s) => s.selectedIds);
  if (!page) return [];
  return selectedIds.map((id) => page.entities[id]).filter((e): e is AnyCanvasEntity => e !== undefined);
}

function positionFor(entities: AnyCanvasEntity[], camera: Camera, viewport: Viewport): { left: number; top: number } | null {
  const box = unionBounds(entities);
  if (!box) return null;
  const topLeft = worldToScreen({ x: box.x, y: box.y } as WorldPoint, camera, viewport);
  const bottomRight = worldToScreen({ x: box.x + box.width, y: box.y + box.height } as WorldPoint, camera, viewport);
  const centerX = Math.min(Math.max((topLeft.x + bottomRight.x) / 2, 190), Math.max(190, viewport.width - 190));
  const above = topLeft.y > 76;
  return { left: centerX, top: above ? Math.max(12, topLeft.y - 52) : bottomRight.y + 14 };
}

export function SelectionToolbar({ camera, viewport }: { camera: Camera; viewport: Viewport }) {
  const entities = useSelection();
  const position = positionFor(entities, camera, viewport);
  if (!position) return null;
  return <QuickBar entities={entities} position={position} />;
}

function QuickBar({ entities, position }: { entities: AnyCanvasEntity[]; position: { left: number; top: number } }) {
  const { t } = useTranslation();
  const store = useDocStore();
  const actions = useQuickActions(entities);

  return (
    <div
      role="toolbar"
      aria-label={t('app.quickBar.label')}
      data-selection-toolbar
      onPointerDown={(e) => { e.stopPropagation(); }}
      onDoubleClick={(e) => { e.stopPropagation(); }}
      className="pointer-events-auto absolute z-[var(--z-panels)] flex -translate-x-1/2 items-center gap-1 rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-[var(--shadow-panel)]"
      style={{ left: position.left, top: position.top }}
    >
      {QUICK_SWATCHES.map((cssVar) => (
        <Swatch key={cssVar} cssVar={cssVar} onPick={(color) => store.updateSelectedStyle({ strokeColor: color })} />
      ))}
      <span aria-hidden className="mx-0.5 h-5 w-px bg-[var(--border-default)]" />
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          title={action.label}
          aria-label={action.label}
          onClick={action.onClick}
          className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
        >
          <action.icon size={16} strokeWidth={1.75} aria-hidden />
        </button>
      ))}
    </div>
  );
}

function useQuickActions(entities: AnyCanvasEntity[]): ToolbarAction[] {
  const { t } = useTranslation();
  const store = useDocStore();
  const setEditingTextId = useUiStore((s) => s.setEditingTextId);
  const single = entities.length === 1 ? entities[0] : undefined;
  const locked = entities.every((e) => e.locked);
  const allGroups = entities.every((e) => e.type === 'group');
  const actions: ToolbarAction[] = [];
  if (single?.type === 'text') {
    actions.push({ id: 'edit', label: t('app.quickBar.editText'), icon: Pencil, onClick: () => setEditingTextId(single.id) });
  }
  actions.push(
    { id: 'duplicate', label: t('app.edit.duplicate'), icon: Copy, onClick: () => store.duplicateSelected() },
    { id: 'front', label: t('app.inspector.bringFront'), icon: BringToFront, onClick: () => store.reorderSelected('front') },
    { id: 'back', label: t('app.inspector.sendBack'), icon: SendToBack, onClick: () => store.reorderSelected('back') },
    {
      id: 'group',
      label: allGroups ? t('app.edit.ungroup') : t('app.edit.group'),
      icon: allGroups ? Ungroup : Group,
      onClick: () => (allGroups ? store.ungroupSelected() : store.groupSelected()),
    },
    { id: 'lock', label: t('app.inspector.lock'), icon: locked ? LockOpen : Lock, onClick: () => store.toggleSelectedLock() },
    { id: 'delete', label: t('app.inspector.delete'), icon: Trash2, onClick: () => store.deleteSelected() },
  );
  return actions;
}

function Swatch({ cssVar, onPick }: { cssVar: string; onPick: (color: string) => void }) {
  const read = (): string =>
    typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
  return (
    <button
      type="button"
      aria-label={`stroke ${cssVar}`}
      onClick={() => { const color = read(); if (color !== '') onPick(color); }}
      className="h-[var(--swatch-quick-size)] w-[var(--swatch-quick-size)] rounded-[var(--radius-input)] border border-[var(--border-default)] transition-transform hover:scale-105"
      style={{ background: `var(${cssVar})` }}
    />
  );
}
