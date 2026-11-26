/**
 * Visible connection points (edge midpoints + corners) on every bindable
 * object while an arrow tool is active or a connector is selected. The dots
 * make endpoint snapping discoverable instead of hiding it behind a 14px halo.
 */
import { useMemo } from 'react';
import { anchorPointsFor, worldToScreen } from '@bayan/canvas-controller';
import type { Viewport } from '@bayan/canvas-controller';
import type { Camera } from '@bayan/shared-types';
import { useDocStore } from '../../stores/doc-store';
import { useUiStore } from '../../stores/ui-store';

const MAX_DOTS = 600;
const MARGIN = 24;

function isConnectorTool(tool: string): boolean {
  return tool.startsWith('arrow') || tool.startsWith('connector');
}

export function ConnectionAnchors({
  camera,
  viewport,
}: {
  camera: Camera;
  viewport: Viewport;
}): React.ReactNode {
  const activeTool = useUiStore((s) => s.activeTool);
  const page = useDocStore((s) => s.bundle.pages[s.activePageId]);
  const selectedIds = useDocStore((s) => s.selectedIds);
  const visible = useMemo(() => {
    if (!page) return false;
    if (isConnectorTool(activeTool)) return true;
    return selectedIds.some((id) => page.entities[id]?.type === 'connector');
  }, [activeTool, page, selectedIds]);

  const dots = useMemo(() => {
    if (!visible || !page) return [];
    return anchorPointsFor(page.entities)
      .map((anchor) => worldToScreen(anchor.point, camera, viewport))
      .filter(
        (p) =>
          p.x >= -MARGIN && p.y >= -MARGIN && p.x <= viewport.width + MARGIN && p.y <= viewport.height + MARGIN,
      )
      .slice(0, MAX_DOTS);
  }, [visible, page, camera, viewport]);

  if (!visible || dots.length === 0) return null;
  return (
    <svg aria-hidden data-connection-anchors className="pointer-events-none absolute inset-0 z-[var(--z-canvas-overlays)] h-full w-full">
      {dots.map((p, index) => (
        <circle
          key={`${index}-${p.x}-${p.y}`}
          cx={p.x}
          cy={p.y}
          r={3.5}
          fill="var(--bg-surface)"
          stroke="var(--accent-primary)"
          strokeWidth={1.5}
        />
      ))}
    </svg>
  );
}
