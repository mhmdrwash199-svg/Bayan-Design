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
} from '@bayan/ui-kit';
import { useUiStore } from '../../stores/ui-store';
import { useDocStore } from '../../stores/doc-store';
import { TOOL_DEFINITIONS } from '../../features/toolbar/tool-definitions';
import {
  saveCurrentProject,
  openProjectFile,
  exportCurrentSvg,
  exportCurrentPng,
  exportCurrentPdf,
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
  { id: 'document.new', labelKey: 'app.file.newProject', icon: FilePlus, shortcut: 'Ctrl+N', group: 'actions', run: () => useDocStore.getState().newProject() },
  { id: 'document.open', labelKey: 'app.file.open', icon: FolderOpen, shortcut: 'Ctrl+O', group: 'actions', run: () => void openProjectFile() },
  { id: 'document.save', labelKey: 'app.file.save', icon: Save, shortcut: 'Ctrl+S', group: 'actions', run: () => void saveCurrentProject(false) },
  { id: 'document.saveAs', labelKey: 'app.file.saveAs', icon: SaveAll, shortcut: 'Ctrl+Shift+S', group: 'actions', run: () => void saveCurrentProject(true) },
  { id: 'export.svg', labelKey: 'app.file.exportSvg', icon: Download, group: 'actions', run: () => exportCurrentSvg() },
  { id: 'export.png', labelKey: 'app.file.exportPng', icon: ImageIcon, group: 'actions', run: () => exportCurrentPng() },
  { id: 'export.pdf', labelKey: 'app.file.exportPdf', icon: FileText, group: 'actions', run: () => void exportCurrentPdf() },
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
];

export const APP_COMMANDS: Command[] = [
  { id: 'app.settings', labelKey: 'app.settings.title', icon: Settings, shortcut: 'Ctrl+,', group: 'settings', run: () => useUiStore.getState().setSettingsOpen(true) },
  { id: 'app.palette', labelKey: 'app.palette.placeholder', icon: CommandIcon, shortcut: 'Ctrl+K', group: 'settings', run: () => useUiStore.getState().setPaletteOpen(true) },
  { id: 'app.devOverlay', labelKey: 'app.devTools.title', icon: Bug, shortcut: 'Ctrl+Shift+D', group: 'settings', run: () => useUiStore.getState().toggleDevOverlay() },
];
