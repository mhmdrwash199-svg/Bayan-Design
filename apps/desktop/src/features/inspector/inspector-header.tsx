/**
 * Contextual properties-card header: names the active tool or selected entity
 * and gives the card a way to close. The title is what makes the panel read as
 * "this tool's controls" rather than one generic inspector.
 */
import { useTranslation } from 'react-i18next';
import { Group, SlidersHorizontal, X } from '@bayan/ui-kit';
import type { LucideIcon } from '@bayan/ui-kit';
import type { AnyCanvasEntity, ShapeEntity } from '@bayan/document-model';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { TOOL_DEFINITIONS } from '../toolbar/tool-definitions';

const SHAPE_TOOL_ID: Partial<Record<ShapeEntity['shapeKind'], string>> = {
  rect: 'rect',
  'rounded-rect': 'roundedRect',
  square: 'square',
  circle: 'circle',
  ellipse: 'ellipse',
  triangle: 'triangle',
  polygon: 'polygon',
  star: 'star',
  diamond: 'diamond',
  line: 'line',
  parallelogram: 'parallelogram',
  trapezoid: 'trapezoid',
  cross: 'cross',
  chevron: 'chevron',
  'block-arrow': 'blockArrow',
  'speech-bubble': 'speechBubble',
  document: 'document',
  database: 'database',
  cloud: 'cloud',
};

const CONNECTOR_TOOL_ID: Record<string, string> = {
  straight: 'arrowStraight',
  curved: 'arrowCurved',
  elbow: 'connectorElbow',
  orthogonal: 'connectorOrthogonal',
  flowchart: 'connectorFlowchart',
  relationship: 'connectorRelationship',
  branch: 'arrowBranch',
  'double-arrow': 'arrowDouble',
};

function toolIdFor(entity: AnyCanvasEntity): string | undefined {
  if (entity.type === 'shape') return SHAPE_TOOL_ID[entity.shapeKind];
  if (entity.type === 'connector') return CONNECTOR_TOOL_ID[entity.connectorKind];
  if (entity.type === 'path') return 'pen';
  if (entity.type === 'text') return 'text';
  if (entity.type === 'table') return 'table';
  if (entity.type === 'frame') return 'frame';
  return undefined;
}

function toolById(id: string | undefined) {
  if (!id) return undefined;
  return TOOL_DEFINITIONS.find((tool) => tool.id === id);
}

type Translate = (key: string) => string;

function panelLabel(entity: AnyCanvasEntity | undefined, tool: ReturnType<typeof toolById>, t: Translate): string {
  if (entity?.type === 'group') return t('app.inspector.groupName');
  if (tool) return t(`app.toolbar.tools.${tool.labelKey}`);
  return t('app.panels.inspector');
}

function panelSubtitle(selectionCount: number, entity: AnyCanvasEntity | undefined, t: Translate): string {
  if (selectionCount > 1) return t('app.inspector.multiHint');
  if (entity) return t('app.inspector.selectedHint');
  return t('app.inspector.defaultsHint');
}

function HeaderTitle({ entity, activeTool }: { entity: AnyCanvasEntity | undefined; activeTool: string }) {
  const { t } = useTranslation();
  const selectionCount = useDocStore((s) => s.selectedIds.length);
  const tool = toolById(entity ? toolIdFor(entity) : activeTool);
  const IconComponent: LucideIcon = entity?.type === 'group' ? Group : (tool?.icon ?? SlidersHorizontal);
  const label = panelLabel(entity, tool, t);
  const subtitle = panelSubtitle(selectionCount, entity, t);

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-input)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]">
        <IconComponent size={16} strokeWidth={1.75} aria-hidden />
      </span>
      <div className="min-w-0">
        <h2 className="truncate text-sm font-semibold text-[var(--text-primary)]">
          {selectionCount > 1 ? t('app.statusBar.selection', { count: selectionCount }) : label}
        </h2>
        <p className="truncate text-xs text-[var(--text-muted)]">{subtitle}</p>
      </div>
    </div>
  );
}

export function InspectorHeader({ entity, activeTool }: { entity: AnyCanvasEntity | undefined; activeTool: string }) {
  const { t } = useTranslation();
  const toggleInspector = useUiStore((s) => s.toggleInspector);
  return (
    <div className="flex items-center justify-between gap-2 border-b border-[var(--border-default)] px-3 py-2.5">
      <HeaderTitle entity={entity} activeTool={activeTool} />
      <button
        type="button"
        onClick={toggleInspector}
        aria-label={t('app.inspector.close')}
        title={t('app.inspector.close')}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-input)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]"
      >
        <X size={15} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
