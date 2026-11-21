/** Both rulers as one conditional layer (keeps CanvasView complexity low). */
import { Ruler } from './rulers';
import type { Camera } from '@bayan/shared-types';
import type { Viewport } from '@bayan/canvas-controller';

export function RulersLayer({
  visible,
  camera,
  viewport,
}: {
  visible: boolean;
  camera: Camera;
  viewport: Viewport;
}): React.ReactNode {
  if (!visible) return null;
  return (
    <>
      <Ruler camera={camera} viewport={viewport} axis="x" />
      <Ruler camera={camera} viewport={viewport} axis="y" />
    </>
  );
}
