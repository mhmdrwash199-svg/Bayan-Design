import { useTranslation } from 'react-i18next';
import { useUiStore } from '../../stores/ui-store';
import { useDocStore } from '../../stores/doc-store';
import { InspectorBody } from './inspector-body';

/**
 * Excalidraw-style Floating Properties Card: appears cleanly over the canvas
 * whenever an entity is selected OR a drawing/shape tool is active.
 */
export function InspectorPanel() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.inspectorCollapsed);
  const activeTool = useUiStore((s) => s.activeTool);
  const selectionCount = useDocStore((s) => s.selectedIds.length);

  const showCard = !collapsed && (selectionCount > 0 || (activeTool !== 'select' && activeTool !== 'hand' && activeTool !== 'eraser'));
  if (!showCard) return null;

  return (
    <aside
      aria-label={t('app.panels.inspector')}
      className="pointer-events-auto max-h-[calc(100vh-140px)] w-[224px] overflow-y-auto rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-panel)]"
    >
      <InspectorBody />
    </aside>
  );
}
