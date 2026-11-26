/**
 * Command definitions (data). Module-scope arrays — registration order and
 * grouping live here; handlers are wired to stores/services at module scope
 * (ERR-017: single definition site for commands).
 */
import {
  Undo2,
  Redo2,
  Grid3X3,
  Magnet,
  ChevronsDownUp,
  Settings,
  Command as CommandIcon,
  Bug,
  PanelLeft,
  ArrowUpToLine,
  ArrowDownToLine,
  ZoomIn,
  ZoomOut,
  Maximize,
  FilePlus,
  FolderOpen,
  Save,
  SaveAll,
  Group,
  Ungroup,
  Copy,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Layers,
  ArrowLeftToLine,
  ArrowRightToLine,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  SlidersHorizontal,
  Map as MapIcon,
  Scan,
  Focus,
  Lock,
  FolderKanban,
  ChevronLeft,
  ChevronRight,
} from '@bayan/ui-kit';
import i18next from 'i18next';
import { fitToRect, unionBounds } from '@bayan/canvas-controller';
import type { AnyCanvasEntity } from '@bayan/document-model';
import { useUiStore } from '../../stores/ui-store';
import { useDocStore } from '../../stores/doc-store';
import { TOOL_DEFINITIONS } from '../../features/toolbar/tool-definitions';
import {
  saveCurrentProject,
  openProjectFile,
  newProject as startNewProject,
  exportSelectedTableXlsx,
  importSvgFile,
  importExcelFile,
} from '../../services/document-io';
import type { Command } from './command-registry';

const ZOOM_STEP = 1.2;
const MIN_ZOOM_PERCENT = 2;
const MAX_ZOOM_PERCENT = 6400;

function percentToZoom(percent: number): number {
  return Math.min(MAX_ZOOM_PERCENT, Math.max(MIN_ZOOM_PERCENT, percent)) / 100;
}

export const TOOL_COMMANDS: Command[] = TOOL_DEFINITIONS.map((tool) => ({
  id: `tool.${tool.id}`,
  labelKey: `app.toolbar.tools.${tool.labelKey}`,
  icon: tool.icon,
  shortcut: tool.shortcut,
  group: 'tools',
  run: () => useUiStore.getState().setActiveTool(tool.id),
}));

export const VIEW_COMMANDS: Command[] = [
  { id: 'view.grid', labelKey: 'app.statusBar.grid', icon: Grid3X3, shortcut: "Ctrl+'", group: 'actions', run: () => useUiStore.getState().toggleGrid() },
  { id: 'view.snap', labelKey: 'app.statusBar.snap', icon: Magnet, group: 'actions', run: () => useUiStore.getState().toggleSnap() },
  { id: 'view.layers', labelKey: 'app.panels.layers', icon: Layers, group: 'actions', run: () => useUiStore.getState().toggleLayers() },
  {
    id: 'view.inspector',
    labelKey: 'app.panels.inspector',
    icon: SlidersHorizontal,
    group: 'actions',
    run: () => useUiStore.getState().toggleInspector(),
  },
  { id: 'view.pages', labelKey: 'app.panels.pages', icon: PanelLeft, group: 'actions', run: () => useUiStore.getState().togglePages() },
  {
    id: 'view.zoomIn',
    labelKey: 'app.statusBar.zoom',
    icon: ZoomIn,
    shortcut: 'Ctrl+=',
    group: 'actions',
    run: () => {
      const next = percentToZoom(Math.round(useUiStore.getState().zoom * 100 * ZOOM_STEP));
      const cam = useDocStore.getState().camera;
      useDocStore.getState().setCamera({ ...cam, zoom: next });
    },
  },
  {
    id: 'view.zoomOut',
    labelKey: 'app.statusBar.zoom',
    icon: ZoomOut,
    shortcut: 'Ctrl+-',
    group: 'actions',
    run: () => {
      const next = percentToZoom(Math.round((useUiStore.getState().zoom * 100) / ZOOM_STEP));
      const cam = useDocStore.getState().camera;
      useDocStore.getState().setCamera({ ...cam, zoom: next });
    },
  },
  {
    id: 'view.zoomReset',
    labelKey: 'app.statusBar.zoom',
    icon: Maximize,
    shortcut: 'Ctrl+1',
    group: 'actions',
    run: () => useDocStore.getState().setCamera({ x: 0, y: 0, zoom: 1 }),
  },
  { id: 'view.dockTop', labelKey: 'app.toolbar.dockTop', icon: ArrowUpToLine, group: 'actions', run: () => useUiStore.getState().setToolbarDock('top') },
  { id: 'view.dockBottom', labelKey: 'app.toolbar.dockBottom', icon: ArrowDownToLine, group: 'actions', run: () => useUiStore.getState().setToolbarDock('bottom') },
  {
    id: 'view.zoomFit',
    labelKey: 'app.view.zoomFit',
    icon: Scan,
    shortcut: 'Shift+1',
    group: 'actions',
    run: () => {
      const bounds = unionBounds(activeEntities());
      useDocStore.getState().setCamera(bounds ? fitToRect(bounds, canvasViewport(), 80) : { x: 0, y: 0, zoom: 1 });
    },
  },
  {
    id: 'view.zoomSelection',
    labelKey: 'app.view.zoomSelection',
    icon: Focus,
    shortcut: 'Shift+2',
    group: 'actions',
    run: () => {
      const state = useDocStore.getState();
      const page = state.bundle.pages[state.activePageId];
      const picked = state.selectedIds.map((id) => page?.entities[id]).filter((e): e is AnyCanvasEntity => e !== undefined);
      const bounds = unionBounds(picked);
      if (bounds) state.setCamera(fitToRect(bounds, canvasViewport(), 120));
    },
  },
  { id: 'view.minimap', labelKey: 'app.view.minimap', icon: MapIcon, group: 'actions', run: () => useUiStore.getState().toggleMinimap() },
  {
    id: 'view.panelsCollapseAll',
    labelKey: 'app.panels.layers',
    icon: ChevronsDownUp,
    group: 'actions',
    run: () => {
      const s = useUiStore.getState();
      s.toggleLayers();
      s.toggleInspector();
    },
  },
];

/** Phase 4 document, import & export commands — all LIVE. */
export const DOCUMENT_COMMANDS: Command[] = [
  { id: 'document.new', labelKey: 'app.file.newProject', icon: FilePlus, shortcut: 'Ctrl+N', group: 'actions', run: () => startNewProject(i18next.t('app.start.untitled')) },
  { id: 'document.addPage', labelKey: 'app.pages.add', icon: FilePlus, shortcut: 'Ctrl+Shift+N', group: 'actions', run: () => useDocStore.getState().addPage() },
  { id: 'document.prevPage', labelKey: 'app.pages.prev', icon: ChevronLeft, group: 'actions', run: () => useDocStore.getState().prevPage() },
  { id: 'document.nextPage', labelKey: 'app.pages.next', icon: ChevronRight, group: 'actions', run: () => useDocStore.getState().nextPage() },
  { id: 'document.open', labelKey: 'app.file.open', icon: FolderOpen, shortcut: 'Ctrl+O', group: 'actions', run: () => void openProjectFile() },
  { id: 'document.save', labelKey: 'app.file.save', icon: Save, shortcut: 'Ctrl+S', group: 'actions', run: () => void saveCurrentProject(false) },
  { id: 'document.saveAs', labelKey: 'app.file.saveAs', icon: SaveAll, shortcut: 'Ctrl+Shift+S', group: 'actions', run: () => void saveCurrentProject(true) },
  { id: 'export.page', labelKey: 'app.file.exportPage', icon: Download, shortcut: 'Ctrl+E', group: 'actions', run: () => useUiStore.getState().openExportDialog('png') },
  { id: 'export.png', labelKey: 'app.file.exportPng', icon: ImageIcon, group: 'actions', run: () => useUiStore.getState().openExportDialog('png') },
  { id: 'export.jpeg', labelKey: 'app.file.exportJpeg', icon: ImageIcon, group: 'actions', run: () => useUiStore.getState().openExportDialog('jpeg') },
  { id: 'export.webp', labelKey: 'app.file.exportWebp', icon: ImageIcon, group: 'actions', run: () => useUiStore.getState().openExportDialog('webp') },
  { id: 'export.svg', labelKey: 'app.file.exportSvg', icon: FileText, group: 'actions', run: () => useUiStore.getState().openExportDialog('svg') },
  { id: 'export.pdf', labelKey: 'app.file.exportPdf', icon: FileText, group: 'actions', run: () => useUiStore.getState().openExportDialog('pdf') },
  { id: 'export.xlsx', labelKey: 'app.file.exportXlsx', icon: FileSpreadsheet, group: 'actions', run: () => void exportSelectedTableXlsx() },
  { id: 'import.svg', labelKey: 'app.file.importSvg', icon: Upload, group: 'actions', run: () => void importSvgFile() },
  { id: 'import.excel', labelKey: 'app.file.importExcel', icon: FileSpreadsheet, group: 'actions', run: () => void importExcelFile() },
];

/** History & editing commands — live via the document store's HistoryEngine. */
export const HISTORY_COMMANDS: Command[] = [
  { id: 'edit.undo', labelKey: 'app.quickActions.undo', icon: Undo2, shortcut: 'Ctrl+Z', group: 'actions', run: () => useDocStore.getState().undo() },
  { id: 'edit.redo', labelKey: 'app.quickActions.redo', icon: Redo2, shortcut: 'Ctrl+Shift+Z', group: 'actions', run: () => useDocStore.getState().redo() },
  { id: 'edit.group', labelKey: 'app.edit.group', icon: Group, shortcut: 'Ctrl+G', group: 'actions', run: () => useDocStore.getState().groupSelected() },
  { id: 'edit.ungroup', labelKey: 'app.edit.ungroup', icon: Ungroup, shortcut: 'Ctrl+Shift+G', group: 'actions', run: () => useDocStore.getState().ungroupSelected() },
  { id: 'edit.duplicate', labelKey: 'app.edit.duplicate', icon: Copy, shortcut: 'Ctrl+D', group: 'actions', run: () => useDocStore.getState().duplicateSelected() },
  { id: 'edit.delete', labelKey: 'app.inspector.delete', icon: Trash2, group: 'actions', run: () => useDocStore.getState().deleteSelected() },
  { id: 'edit.selectAll', labelKey: 'app.edit.selectAll', icon: Grid3X3, shortcut: 'Ctrl+A', group: 'actions', run: () => useDocStore.getState().selectAll() },
  { id: 'edit.lockSelection', labelKey: 'app.edit.lockSelection', icon: Lock, group: 'actions', run: () => useDocStore.getState().toggleSelectedLock() },
  { id: 'edit.alignLeft', labelKey: 'app.arrange.alignLeft', icon: ArrowLeftToLine, group: 'actions', run: () => useDocStore.getState().alignSelected('left') },
  { id: 'edit.alignCenterX', labelKey: 'app.arrange.alignCenterX', icon: AlignHorizontalJustifyCenter, group: 'actions', run: () => useDocStore.getState().alignSelected('centerX') },
  { id: 'edit.alignRight', labelKey: 'app.arrange.alignRight', icon: ArrowRightToLine, group: 'actions', run: () => useDocStore.getState().alignSelected('right') },
  { id: 'edit.alignTop', labelKey: 'app.arrange.alignTop', icon: ArrowUpToLine, group: 'actions', run: () => useDocStore.getState().alignSelected('top') },
  { id: 'edit.alignCenterY', labelKey: 'app.arrange.alignCenterY', icon: AlignVerticalJustifyCenter, group: 'actions', run: () => useDocStore.getState().alignSelected('centerY') },
  { id: 'edit.alignBottom', labelKey: 'app.arrange.alignBottom', icon: ArrowDownToLine, group: 'actions', run: () => useDocStore.getState().alignSelected('bottom') },
  { id: 'edit.distributeH', labelKey: 'app.arrange.distributeH', icon: AlignHorizontalSpaceAround, group: 'actions', run: () => useDocStore.getState().distributeSelected('horizontal') },
  { id: 'edit.distributeV', labelKey: 'app.arrange.distributeV', icon: AlignVerticalSpaceAround, group: 'actions', run: () => useDocStore.getState().distributeSelected('vertical') },
];

/** Canvas viewport size for zoom-to-fit (falls back to a sane default). */
function canvasViewport(): { width: number; height: number } {
  const el = document.querySelector<HTMLElement>('[data-canvas-surface]');
  return { width: el?.clientWidth ?? 1200, height: el?.clientHeight ?? 800 };
}

/** Visible entities of the active page in painter order. */
function activeEntities(): AnyCanvasEntity[] {
  const { bundle, activePageId } = useDocStore.getState();
  const page = bundle.pages[activePageId];
  if (!page) return [];
  return page.layerOrder
    .flatMap((layerId) => page.layers[layerId]?.entityOrder ?? [])
    .map((id) => page.entities[id])
    .filter((e): e is AnyCanvasEntity => e !== undefined && e.visible);
}

export const APP_COMMANDS: Command[] = [
  { id: 'project.manager', labelKey: 'app.projects.title', icon: FolderKanban, group: 'actions', run: () => useUiStore.getState().setProjectsOpen(true) },
  { id: 'app.settings', labelKey: 'app.settings.title', icon: Settings, shortcut: 'Ctrl+,', group: 'settings', run: () => useUiStore.getState().setSettingsOpen(true) },
  { id: 'app.palette', labelKey: 'app.palette.placeholder', icon: CommandIcon, shortcut: 'Ctrl+K', group: 'settings', run: () => useUiStore.getState().setPaletteOpen(true) },
  { id: 'app.devOverlay', labelKey: 'app.devTools.title', icon: Bug, shortcut: 'Ctrl+Shift+D', group: 'settings', run: () => useUiStore.getState().toggleDevOverlay() },
];
