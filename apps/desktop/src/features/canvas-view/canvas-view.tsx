/**
 * Infinite Canvas surface: tracks live viewport via ResizeObserver, mounts the
 * Fabric adapter via useCanvasRenderer, routes pointer/wheel events, and renders
 * pixel-aligned DOM overlays. Always `dir="ltr"` (design.md §14).
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';
import { useCanvasRenderer } from './use-canvas-renderer';
import { useCanvasInteractions } from './use-canvas-interactions';
import { CanvasOverlays } from './canvas-overlays';
import { TextEditorOverlay } from './text-editor-overlay';
import { SelectionToolbar } from './selection-toolbar';
import { ConnectorHandles } from './connector-handles';
import { ConnectionAnchors } from './connection-anchors';
import { Minimap } from '../minimap/minimap';

const DEFAULT_VIEWPORT = { width: 1200, height: 800 };
const TEXT_TOOLS = new Set(['text', 'heading', 'caption', 'code', 'stickyNote', 'callout', 'comment', 'label']);

function cursorForTool(tool: string): string {
  if (tool === 'hand') return 'cursor-grab';
  if (tool === 'select') return 'cursor-default';
  if (TEXT_TOOLS.has(tool)) return 'cursor-text';
  return 'cursor-crosshair';
}

function useContainerViewport(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [viewport, setViewport] = useState(DEFAULT_VIEWPORT);
  const viewportRef = useRef(DEFAULT_VIEWPORT);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const syncSize = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width <= 0 || height <= 0) return;
      viewportRef.current = { width, height };
      setViewport((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(syncSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [containerRef]);

  const getViewport = () => {
    const el = containerRef.current;
    return el && el.clientWidth > 0 && el.clientHeight > 0 ? { width: el.clientWidth, height: el.clientHeight } : viewportRef.current;
  };
  return { viewport, getViewport };
}

export function CanvasView() {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { viewport, getViewport } = useContainerViewport(containerRef);
  useDocStore((s) => s.revision);
  const camera = useDocStore((s) => s.camera);
  const selectedIds = useDocStore((s) => s.selectedIds);
  const gridVisible = useUiStore((s) => s.gridVisible);
  const activeTool = useUiStore((s) => s.activeTool);
  const editingTextId = useUiStore((s) => s.editingTextId);
  useCanvasRenderer(containerRef, viewport);
  const interactions = useCanvasInteractions({ getViewport });

  return (
    <div
      ref={containerRef}
      dir="ltr"
      role="application"
      aria-label={t('app.name')}
      data-active-tool={activeTool}
      data-canvas-surface
      className={`relative h-full min-w-0 flex-1 overflow-hidden bg-app ${gridVisible ? 'canvas-grid-dots' : ''} ${cursorForTool(activeTool)}`}
      onWheel={interactions.onWheel}
      onPointerDown={interactions.onPointerDown}
      onPointerMove={interactions.onPointerMove}
      onPointerUp={interactions.onPointerUp}
      onPointerLeave={interactions.onPointerLeave}
      onDoubleClick={interactions.onDoubleClick}
    >
      <CanvasOverlays
        camera={camera}
        dragRect={interactions.dragRect}
        connectorDraft={interactions.connectorDraft}
        marqueeRect={interactions.marqueeRect}
        strokePreview={interactions.strokePreview}
        laserDraft={interactions.laserDraft}
        selectedIds={selectedIds}
        viewport={viewport}
        hidden={editingTextId !== null}
      />
      <ConnectionAnchors camera={camera} viewport={viewport} />
      <ConnectorHandles camera={camera} viewport={viewport} containerRef={containerRef} />
      <TextEditorOverlay camera={camera} viewport={viewport} />
      {editingTextId === null ? <SelectionToolbar camera={camera} viewport={viewport} /> : null}
      <Minimap camera={camera} viewport={viewport} />
    </div>
  );
}
