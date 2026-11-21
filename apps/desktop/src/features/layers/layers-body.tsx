import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Lock, LockOpen, Layers as LayersIcon } from '@bayan/ui-kit';
import { useDocStore } from '../../stores/doc-store';
import { EmptyState } from '../empty-state';
import type { AnyCanvasEntity } from '@bayan/document-model';

/**
 * Layers tree (P3.5): entities of the active page in painter order with
 * visibility/lock toggles (design.md §8.2 region 6). Reorder drag lands P5.
 */
export function LayersBody() {
  const { t } = useTranslation();
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const selectedIds = useDocStore((s) => s.selectedIds);
  const select = useDocStore((s) => s.select);
  const toggleVisibility = useDocStore((s) => s.toggleEntityVisibility);
  const toggleLock = useDocStore((s) => s.toggleEntityLock);

  if (!page) return null;
  const order = page.layerOrder.flatMap((l) => page.layers[l]?.entityOrder ?? []);
  const entities = order.map((id) => page.entities[id]).filter((e): e is AnyCanvasEntity => e !== undefined);

  if (entities.length === 0) {
    return <EmptyState icon={LayersIcon} message={t('app.panels.emptyLayers')} />;
  }

  const reversed = entities.slice().reverse();
  return (
    <ul role="listbox" aria-label={t('app.panels.layers')} className="flex flex-col gap-0.5">
      {reversed.map((entity) => (
        <LayerRow
          key={entity.id}
          entity={entity}
          selected={selectedIds.includes(entity.id)}
          onSelect={() => select([entity.id])}
          onToggleVisibility={() => toggleVisibility(entity.id)}
          onToggleLock={() => toggleLock(entity.id)}
        />
      ))}
    </ul>
  );
}

function LayerRow({
  entity,
  selected,
  onSelect,
  onToggleVisibility,
  onToggleLock,
}: {
  entity: AnyCanvasEntity;
  selected: boolean;
  onSelect: () => void;
  onToggleVisibility: () => void;
  onToggleLock: () => void;
}) {
  const rowClass = `flex h-7 w-full items-center gap-2 rounded-[var(--radius-input)] px-2 text-sm transition-colors ${
    selected
      ? 'bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
      : 'text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
  }`;
  return (
    <li role="option" aria-selected={selected}>
      <button type="button" onClick={onSelect} className={rowClass}>
        <span className="flex-1 truncate text-start">{entity.name}</span>
        <ToggleButton label={`${entity.name} visibility`} pressed={!entity.visible} onPress={onToggleVisibility}>
          {entity.visible ? <Eye size={16} strokeWidth={1.75} aria-hidden /> : <EyeOff size={16} strokeWidth={1.75} aria-hidden />}
        </ToggleButton>
        <ToggleButton label={`${entity.name} lock`} pressed={entity.locked} onPress={onToggleLock}>
          {entity.locked ? <Lock size={16} strokeWidth={1.75} aria-hidden /> : <LockOpen size={16} strokeWidth={1.75} aria-hidden />}
        </ToggleButton>
      </button>
    </li>
  );
}

function ToggleButton({
  label,
  pressed,
  onPress,
  children,
}: {
  label: string;
  pressed: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <span
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={pressed}
      onClick={(e) => {
        e.stopPropagation();
        onPress();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.stopPropagation();
          onPress();
        }
      }}
      className="inline-flex text-[var(--text-muted)] hover:text-[var(--text-primary)]"
    >
      {children}
    </span>
  );
}
