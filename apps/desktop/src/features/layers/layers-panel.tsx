import { useTranslation } from 'react-i18next';
import { Panel } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { LayersBody } from './layers-body';
/**
 * Region 6 (design.md §8.2): Layers panel (240–280px, collapsible).
 * Tree of entities with visibility/lock toggles (P3.5); drag-reorder P5.
 */
export function LayersPanel() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.layersCollapsed);
  const toggle = useUiStore((s) => s.toggleLayers);
  return (
    <Panel title={t('app.panels.layers')} collapsed={collapsed} onToggleCollapsed={toggle} ariaLabel={t('app.panels.layers')}>
      <LayersBody />
    </Panel>
  );
}
