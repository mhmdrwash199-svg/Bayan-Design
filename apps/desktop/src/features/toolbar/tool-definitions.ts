import {
  MousePointer2,
  Hand,
  Square,
  Squircle,
  RectangleHorizontal,
  Circle,
  Triangle,
  Pentagon,
  Hexagon,
  Octagon,
  Star,
  Diamond,
  Plus,
  ChevronRight,
  ArrowBigRight,
  MessageSquare,
  Slash,
  ArrowUpRight,
  Spline,
  ArrowLeftRight,
  CornerDownRight,
  Route,
  Workflow,
  Link2,
  GitFork,
  Minus,
  PenTool,
  Pencil,
  PencilLine,
  Paintbrush,
  Highlighter,
  Eraser,
  Type,
  StickyNote,
  MessageSquareQuote,
  MessageCircle,
  Tag,
  Image,
  FileText,
  Sheet,
  Table,
  Frame,
  ALargeSmall,
  Baseline,
  ScrollText,
  RectangleVertical,
  Database,
  Cloud,
  Crosshair,
} from '@bayan/ui-kit';
import type { LucideIcon } from '@bayan/ui-kit';

/** Tool group ids per design.md §7.2 (5 groups + core navigation + presenter). */
export type ToolGroupId = 'navigation' | 'shapes' | 'connectors' | 'drawing' | 'eraser' | 'presenter' | 'text' | 'media';

export interface ToolDefinition {
  id: string;
  labelKey: string;
  icon: LucideIcon;
  /** Keyboard shortcut from design.md §13 (single source = CommandRegistry). */
  shortcut?: string;
  group: ToolGroupId;
  /** The primary (default-visible) tool of a flyout group. */
  groupDefault?: boolean;
}

/**
 * All tools, grouped per design.md §7.2. Order within a group defines flyout
 * order. Shortcut letters follow design.md §13.
 */
export const TOOL_DEFINITIONS: ToolDefinition[] = [
  // Core Navigation
  { id: 'select', labelKey: 'select', icon: MousePointer2, shortcut: 'V', group: 'navigation', groupDefault: true },
  { id: 'hand', labelKey: 'hand', icon: Hand, shortcut: 'H', group: 'navigation' },
  // Shapes Group (Flyout) — 23 vector shapes
  { id: 'rect', labelKey: 'rect', icon: Square, shortcut: 'R', group: 'shapes', groupDefault: true },
  { id: 'roundedRect', labelKey: 'roundedRect', icon: Squircle, group: 'shapes' },
  { id: 'square', labelKey: 'square', icon: Square, group: 'shapes' },
  { id: 'circle', labelKey: 'circle', icon: Circle, group: 'shapes' },
  { id: 'ellipse', labelKey: 'ellipse', icon: Circle, shortcut: 'O', group: 'shapes' },
  { id: 'triangle', labelKey: 'triangle', icon: Triangle, group: 'shapes' },
  { id: 'parallelogram', labelKey: 'parallelogram', icon: RectangleHorizontal, group: 'shapes' },
  { id: 'trapezoid', labelKey: 'trapezoid', icon: RectangleVertical, group: 'shapes' },
  { id: 'document', labelKey: 'document', icon: FileText, group: 'shapes' },
  { id: 'database', labelKey: 'database', icon: Database, group: 'shapes' },
  { id: 'cloud', labelKey: 'cloud', icon: Cloud, group: 'shapes' },
  { id: 'pentagon', labelKey: 'pentagon', icon: Pentagon, group: 'shapes' },
  { id: 'polygon', labelKey: 'polygon', icon: Pentagon, group: 'shapes' },
  { id: 'hexagon', labelKey: 'hexagon', icon: Hexagon, group: 'shapes' },
  { id: 'octagon', labelKey: 'octagon', icon: Octagon, group: 'shapes' },
  { id: 'star', labelKey: 'star', icon: Star, group: 'shapes' },
  { id: 'diamond', labelKey: 'diamond', icon: Diamond, group: 'shapes' },
  { id: 'cross', labelKey: 'cross', icon: Plus, group: 'shapes' },
  { id: 'chevron', labelKey: 'chevron', icon: ChevronRight, group: 'shapes' },
  { id: 'blockArrow', labelKey: 'blockArrow', icon: ArrowBigRight, group: 'shapes' },
  { id: 'speechBubble', labelKey: 'speechBubble', icon: MessageSquare, group: 'shapes' },
  { id: 'line', labelKey: 'line', icon: Slash, shortcut: 'L', group: 'shapes' },
  // Arrows & Connectors Group (Flyout)
  { id: 'arrowPlain', labelKey: 'arrowPlain', icon: Minus, group: 'connectors' },
  { id: 'arrowStraight', labelKey: 'arrowStraight', icon: ArrowUpRight, shortcut: 'A', group: 'connectors', groupDefault: true },
  { id: 'arrowCurved', labelKey: 'arrowCurved', icon: Spline, group: 'connectors' },
  { id: 'arrowDouble', labelKey: 'arrowDouble', icon: ArrowLeftRight, group: 'connectors' },
  { id: 'arrowBranch', labelKey: 'arrowBranch', icon: GitFork, group: 'connectors' },
  { id: 'connectorElbow', labelKey: 'connectorElbow', icon: CornerDownRight, shortcut: 'C', group: 'connectors' },
  { id: 'connectorOrthogonal', labelKey: 'connectorOrthogonal', icon: Route, group: 'connectors' },
  { id: 'connectorFlowchart', labelKey: 'connectorFlowchart', icon: Workflow, group: 'connectors' },
  { id: 'connectorRelationship', labelKey: 'connectorRelationship', icon: Link2, group: 'connectors' },
  // Drawing Group (Flyout)
  { id: 'pen', labelKey: 'pen', icon: PenTool, shortcut: 'P', group: 'drawing', groupDefault: true },
  { id: 'pencil', labelKey: 'pencil', icon: Pencil, shortcut: 'N', group: 'drawing' },
  { id: 'freehand', labelKey: 'freehand', icon: PencilLine, group: 'drawing' },
  { id: 'brush', labelKey: 'brush', icon: Paintbrush, shortcut: 'B', group: 'drawing' },
  { id: 'highlighter', labelKey: 'highlighter', icon: Highlighter, group: 'drawing' },
  // Eraser is its own standalone tool: it deletes any object it touches.
  { id: 'eraser', labelKey: 'eraser', icon: Eraser, shortcut: 'E', group: 'eraser', groupDefault: true },
  // Presenter: classroom pointing tools that never modify the document.
  { id: 'laser', labelKey: 'laser', icon: Crosshair, shortcut: 'X', group: 'presenter', groupDefault: true },
  // Text & Annotation Group (Flyout)
  { id: 'text', labelKey: 'text', icon: Type, shortcut: 'T', group: 'text', groupDefault: true },
  { id: 'heading', labelKey: 'heading', icon: ALargeSmall, group: 'text' },
  { id: 'caption', labelKey: 'caption', icon: Baseline, group: 'text' },
  { id: 'code', labelKey: 'code', icon: ScrollText, group: 'text' },
  { id: 'stickyNote', labelKey: 'stickyNote', icon: StickyNote, group: 'text' },
  { id: 'callout', labelKey: 'callout', icon: MessageSquareQuote, group: 'text' },
  { id: 'comment', labelKey: 'comment', icon: MessageCircle, group: 'text' },
  { id: 'label', labelKey: 'label', icon: Tag, group: 'text' },
  // Media & Documents Group (Flyout)
  { id: 'image', labelKey: 'image', icon: Image, shortcut: 'I', group: 'media', groupDefault: true },
  { id: 'excel', labelKey: 'excel', icon: Sheet, group: 'media' },
  { id: 'table', labelKey: 'table', icon: Table, group: 'media' },
  { id: 'frame', labelKey: 'frame', icon: Frame, shortcut: 'F', group: 'media' },
];

export const TOOL_GROUP_ORDER: ToolGroupId[] = ['navigation', 'shapes', 'connectors', 'drawing', 'eraser', 'presenter', 'text', 'media'];

/** Group display label keys under app.toolbar.groups. */
export const TOOL_GROUP_LABEL_KEYS: Record<ToolGroupId, string> = {
  navigation: 'navigation',
  shapes: 'shapes',
  connectors: 'connectors',
  drawing: 'drawing',
  eraser: 'eraser',
  presenter: 'presenter',
  text: 'text',
  media: 'media',
};

export function toolsByGroup(group: ToolGroupId): ToolDefinition[] {
  return TOOL_DEFINITIONS.filter((t) => t.group === group);
}

export function groupDefaultTool(group: ToolGroupId): ToolDefinition {
  const tool = toolsByGroup(group).find((t) => t.groupDefault);
  if (!tool) throw new Error(`Group ${group} has no default tool`);
  return tool;
}
