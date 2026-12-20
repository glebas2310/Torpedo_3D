// Metres. X follows the touchline, Y is up. t starts at the NW curve/tangent.
export const SECTORS = 24;
export const ROWS = 18;
export const BASE_RADIUS = 49;
export const STRAIGHT = 84.39;
export const TRACK_RADIUS = 36.5;
export const rowRadius = (row: number) =>
  BASE_RADIUS + (row - 0.5) * 0.85 + (row > 9 ? 1.5 : 0);
// The first seating tier clears the glazed south pavilion, tapering to the common upper rim.
export function rowFloor(row: number, t?: number) {
  const base = 1.25 + (row - 1) * 0.45;
  if (t === undefined || row === ROWS) return base;
  const { nx } = pathPoint(t, BASE_RADIUS);
  const u = Math.min(1, Math.max(0, (-nx - 0.75) / 0.165));
  return base + (2.48 * u * u * (3 - 2 * u) * (ROWS - row)) / (ROWS - 1);
}
export const loopLength = (r: number) => 2 * STRAIGHT + 2 * Math.PI * r;

// Use one reference perimeter to keep radial aisles aligned across all tiers.
export function pathPoint(t: number, r: number) {
  let d = (((t % 1) + 1) % 1) * loopLength(BASE_RADIUS);
  const half = STRAIGHT / 2;
  if (d < STRAIGHT) return { x: -half + d, z: -r, nx: 0, nz: -1 };
  d -= STRAIGHT;
  if (d < Math.PI * BASE_RADIUS) {
    const angle = d / BASE_RADIUS - Math.PI / 2;
    const nx = Math.cos(angle),
      nz = Math.sin(angle);
    return { x: half + nx * r, z: nz * r, nx, nz };
  }
  d -= Math.PI * BASE_RADIUS;
  if (d < STRAIGHT) return { x: half - d, z: r, nx: 0, nz: 1 };
  const angle = (d - STRAIGHT) / BASE_RADIUS + Math.PI / 2;
  const nx = Math.cos(angle),
    nz = Math.sin(angle);
  return { x: -half + nx * r, z: nz * r, nx, nz };
}
