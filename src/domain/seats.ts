import {
  BASE_RADIUS,
  pathPoint,
  ROWS,
  SECTORS,
  rowFloor,
  rowRadius,
  loopLength,
} from "./layout";
export const SEATED_EYE_HEIGHT = 0.78;

export type Status = "free" | "occupied" | "blocked";
export type Stand = "Западная" | "Северная" | "Восточная" | "Южная";
export interface Seat {
  id: string;
  sector: number;
  stand: Stand;
  row: number;
  number: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  nz: number;
  yaw: number;
  pitch: number;
  distance: number;
  price: number;
  quality: number;
  status: Status;
}
export const pad = (n: number) => String(n).padStart(2, "0");
export const idFor = (s: number, r: number, n: number) =>
  [s, r, n].map(pad).join("-");
function standFor(sector: number): Stand {
  const p = pathPoint((sector - 0.5) / SECTORS, BASE_RADIUS);
  if (Math.abs(p.nx) > 0.65) return p.nx > 0 ? "Северная" : "Южная";
  return p.nz > 0 ? "Восточная" : "Западная";
}
export const sections = Array.from({ length: SECTORS }, (_, i) => ({
  number: i + 1,
  stand: standFor(i + 1),
}));
export const seats: Seat[] = [];
export const byId = new Map<string, Seat>();
export const bySection = new Map<number, Seat[]>();
for (const section of sections) {
  const group: Seat[] = [];
  bySection.set(section.number, group);
  for (let row = 1; row <= ROWS; row++) {
    const r = rowRadius(row);
    const start =
      (section.number - 1) / SECTORS + 0.9 / loopLength(BASE_RADIUS);
    const end = section.number / SECTORS - 0.9 / loopLength(BASE_RADIUS);
    const a = pathPoint(start, r),
      b = pathPoint(end, r);
    const count = Math.max(
      1,
      Math.floor(Math.hypot(b.x - a.x, b.z - a.z) / 0.51),
    );
    for (let n = 1; n <= count; n++) {
      const t = start + ((end - start) * (n - 0.5)) / count;
      const p = pathPoint(t, r);
      const y = rowFloor(row, t) + 0.43,
        eyeY = y + SEATED_EYE_HEIGHT;
      const horizontal = Math.hypot(p.x, p.z),
        distance = Math.hypot(horizontal, eyeY);
      const hash =
        (Math.imul(section.number * 113 + row * 37 + n, 2654435761) >>> 0) %
        101;
      const seat: Seat = {
        id: idFor(section.number, row, n),
        sector: section.number,
        stand: section.stand,
        row,
        number: n,
        ...p,
        y,
        yaw: Math.atan2(-p.x, -p.z),
        pitch: -Math.atan2(eyeY, horizontal),
        distance,
        status: hash < 4 ? "blocked" : hash < 20 ? "occupied" : "free",
        price: Math.abs(p.x) < 35 ? 850 : 550,
        quality: Math.round(
          100 *
            (0.5 * (1 - Math.min(1, Math.abs(p.x) / 115)) +
              0.3 * (1 - Math.min(1, horizontal / 160)) +
              0.2 * Math.min(1, eyeY / 8)),
        ),
      };
      seats.push(seat);
      group.push(seat);
      byId.set(seat.id, seat);
    }
  }
}
