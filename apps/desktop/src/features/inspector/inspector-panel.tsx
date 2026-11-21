import { useTranslation } from 'react-i18next';
import { SlidersHorizontal } from '@bayan/ui-kit';
import { Panel } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { EmptyState } from '../layers/layers-panel';

/**
 * Region 5 (design.md §8.2): Properties Inspector (260–300px, collapsible).
 * Phase 1: empty state until selection exists; full inspector in Phase 3.5.
 */
export function InspectorPanel() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.inspectorCollapsed);
  const toggle = useUiStore((s) => s.toggleInspector);

  return (
    <Panel
      title={t('app.panels.inspector')}
      collapsed={collapsed}
      onToggleCollapsed={toggle}
      ariaLabel={t('app.panels.inspector')}
    >
      <EmptyState icon={SlidersHorizontal} message={t('app.panels.emptyInspector')} />
    </Panel>
  );
}
