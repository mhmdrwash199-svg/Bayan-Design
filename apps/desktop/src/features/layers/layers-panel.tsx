import { useTranslation } from 'react-i18next';
import { Layers } from '@bayan/ui-kit';
import { Panel } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';

/**
 * Region 6 (design.md §8.2): Layers panel (240–280px, collapsible). Phase 1
 * shows the mandated empty state (design.md §11 — never blank panels); the
 * hierarchical tree lands in Phase 3.5.
 */
export function LayersPanel() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.layersCollapsed);
  const toggle = useUiStore((s) => s.toggleLayers);

  return (
    <Panel title={t('app.panels.layers')} collapsed={collapsed} onToggleCollapsed={toggle} ariaLabel={t('app.panels.layers')}>
      <EmptyState icon={Layers} message={t('app.panels.emptyLayers')} />
    </Panel>
  );
}

export function EmptyState({ icon: IconComponent, message }: { icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>; message: string }) {
  const I = IconComponent;
  return (
    <div className="flex flex-col items-center gap-2 pt-8 text-center">
      <I size={24} strokeWidth={1.75} className="text-[var(--text-muted)]" />
      <p className="max-w-[200px] text-sm text-[var(--text-muted)]">{message}</p>
    </div>
  );
}
