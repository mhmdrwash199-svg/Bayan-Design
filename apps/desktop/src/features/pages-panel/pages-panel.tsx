import { useTranslation } from 'react-i18next';
import { FileStack } from '@bayan/ui-kit';
import { Panel } from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { EmptyState } from '../layers/layers-panel';

/**
 * Region 7 (design.md §8.2): Pages / Documents drawer inside the left sidebar.
 * Multi-page projects arrive in Phase 4; the drawer exists from Phase 1.
 */
export function PagesPanel() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.pagesCollapsed);
  const toggle = useUiStore((s) => s.togglePages);

  return (
    <Panel title={t('app.panels.pages')} collapsed={collapsed} onToggleCollapsed={toggle} ariaLabel={t('app.panels.pages')}>
      <EmptyState icon={FileStack} message={t('app.panels.emptyPages')} />
    </Panel>
  );
}
