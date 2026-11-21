import { useTranslation } from 'react-i18next';
import { Panel } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { InspectorBody } from './inspector-body';

/**
 * Region 5 (design.md §8.2): Properties Inspector (260–300px, collapsible).
 * Style fields for the current selection (P3.5); empty state otherwise.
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
      <InspectorBody />
    </Panel>
  );
}
