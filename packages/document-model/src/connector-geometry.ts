/**
 * Branching-arrow geometry shared by the renderer and the canvas controller.
 * A branch arrow is one trunk that forks into two arms; the second arm's
 * endpoint is stored in `waypoints[0]` so it survives save/load and resize.
 */
export interface ConnectorPoint {
  x: number;
  y: number;
}

/** Where the trunk splits into the two arms (55% along the main line). */
export function branchFork(start: ConnectorPoint, end: ConnectorPoint): ConnectorPoint {
  return { x: start.x + (end.x - start.x) * 0.55, y: start.y + (end.y - start.y) * 0.55 };
}

/** Default second arm: the remaining arm rotated 45° to the other side. */
export function branchAltEnd(start: ConnectorPoint, end: ConnectorPoint): ConnectorPoint {
  const fork = branchFork(start, end);
  const vx = end.x - fork.x;
  const vy = end.y - fork.y;
  const cos = Math.SQRT1_2;
  return { x: fork.x + vx * cos - vy * cos, y: fork.y + vx * cos + vy * cos };
}
