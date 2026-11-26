import { useTranslation } from 'react-i18next';
import { useUiStore } from '../../stores/ui-store';
import { useDocStore } from '../../stores/doc-store';
import { TOOL_DEFINITIONS } from '../toolbar/tool-definitions';
import { InspectorBody } from './inspector-body';
import { InspectorHeader } from './inspector-header';

/** Tools that actually paint something, so their style card is useful before drawing. */
const PROPERTY_TOOL_IDS = new Set(
  TOOL_DEFINITIONS.filter(
    (tool) => tool.group === 'shapes' || tool.group === 'drawing' || tool.group === 'connectors' || tool.group === 'text',
  ).map((tool) => tool.id),
);

/**
 * Excalidraw-style Floating Properties Card: appears cleanly over the canvas
 * whenever an entity is selected OR a drawing/shape tool is active.
 */
export function InspectorPanel() {
  const { t } = useTranslation();
  const collapsed = useUiStore((s) => s.inspectorCollapsed);
  const activeTool = useUiStore((s) => s.activeTool);
  const selectionCount = useDocStore((s) => s.selectedIds.length);
  const firstId = useDocStore((s) => s.selectedIds[0]);
  const page = useDocStore((s) => (firstId ? s.bundle.pages[s.activePageId] : undefined));
  const entity = firstId && page ? page.entities[firstId] : undefined;

  // Media/import tools have no style of their own: their card would only show
  // controls that cannot affect anything, so it stays hidden until an entity
  // is selected.
  const showCard = !collapsed && (selectionCount > 0 || PROPERTY_TOOL_IDS.has(activeTool));
  if (!showCard) return null;

  return (
    <aside
      aria-label={t('app.panels.inspector')}
      className="pointer-events-auto flex max-h-[calc(100vh-140px)] w-[var(--panel-inspector-width)] flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-panel)]"
    >
      <InspectorHeader entity={entity} activeTool={activeTool} />
      <div className="min-h-0 overflow-y-auto p-3">
        <InspectorBody />
      </div>
    </aside>
  );
}
