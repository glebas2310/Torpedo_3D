import * as T from "three";
import {
  BASE_RADIUS,
  STRAIGHT,
  ROWS,
  SECTORS,
  pathPoint,
  rowFloor,
  rowRadius,
} from "../domain/layout";
import type { Point, VenueGeometry } from "./venueGeometry";

const plaster = "#e5ded1",
  trim = "#ede9dd",
  green = "#145949",
  steel = "#596968";

// The windows and pilasters follow the curve below the southern seating deck.
function pavilion(model: VenueGeometry) {
  const radius = BASE_RADIUS - 0.24;
  for (let i = -7; i <= 7; i++) {
    const a = i * 0.053;
    const local = (u: number, y: number, d: number): Point => [
      -STRAIGHT / 2 - (radius - d) * Math.cos(a) + u * Math.sin(a),
      y,
      -(radius - d) * Math.sin(a) - u * Math.cos(a),
    ];
    const box = (
      u: number,
      y: number,
      d: number,
      w: number,
      h: number,
      l: number,
      color: string,
    ) => model.box(local(u, y, d), [w, h, l], color, Math.PI / 2 - a);
    box(0, 1.71, 0, 2.65, 3.63, 0.42, "#cfaf85");
    box(0, 0.19, 0.21, 2.62, 0.45, 0.18, "#766556");
    box(0, 3.53, 0.19, 2.72, 0.31, 0.96, plaster);
    box(0, 3.28, 0.25, 2.68, 0.13, 0.38, "#967d64");
    box(-1.28, 1.63, 0.25, 0.23, 3.33, 0.45, "#ebd3ab");
    box(-1.28, 3.16, 0.31, 0.39, 0.26, 0.54, trim);
    if (i === 0) {
      box(0, 1.53, 0.29, 2.33, 3.15, 0.14, "#0a3030");
      box(0, 1.21, 0.39, 2.08, 2.57, 0.13, green);
      box(0, 1.23, 0.46, 0.05, 2.51, 0.025, steel);
      for (const sign of [-1, 1])
        model.beam(local(0, 2.9, 0.43), local(sign, 2.44, 0.43), 0.11, plaster);
    } else {
      const door = Math.abs(i) % 4 === 1;
      const base = door ? 0.04 : 1.21;
      const h = 2.76 - base;
      box(0, base + h / 2, 0.21, 1.28, h + 0.13, 0.13, trim);
      for (const sign of [-1, 1])
        box(
          0.291 * sign,
          base + h / 2,
          0.29,
          0.535,
          h,
          0.04,
          door ? "#283c39" : "#39535a",
        );
      box(0, 2.35, 0.33, 1.22, 0.05, 0.03, trim);
      if (!door) box(0, 1.16, 0.3, 1.49, 0.12, 0.28, plaster);
    }
  }
}

// Narrow barrel covers fit inside the existing unseated aisles.
function entrances(model: VenueGeometry) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#184439";
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = "white";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 47px Arial";
  const labels: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let i = 0; i < SECTORS; i++) {
    const t = i / SECTORS;
    const p = pathPoint(t, rowRadius(10) - 0.4);
    const yaw = Math.atan2(p.nx, p.nz);
    const y = rowFloor(9, t);
    const at = (u: number, h: number, d: number): Point => [
      p.x + u * p.nz + d * p.nx,
      y + h,
      p.z - u * p.nx + d * p.nz,
    ];
    const width = Math.abs(p.nx) < 0.05 ? 0.75 : 0.88;
    const depth = 3.4;
    // The sign faces inward from the aisle at the start of each model section.
    const col = i % 4,
      line = Math.floor(i / 4);
    ctx.fillText(
      "СЕКТОР " + String(i + 1).padStart(2, "0"),
      col * 256 + 128,
      line * 64 + 34,
    );
    const u = col / 4,
      v = 1 - line / 8;
    labels.push(
      ...at(0.64, 1.69, -0.08),
      ...at(-0.64, 1.69, -0.08),
      ...at(-0.64, 2.01, -0.08),
      ...at(0.64, 2.01, -0.08),
    );
    uv.push(u, v - 0.125, u + 0.25, v - 0.125, u + 0.25, v, u, v);
    const base = i * 4;
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    for (const side of [-1, 1]) {
      const u = side * width;
      model.quad(
        at(u, 0, 0),
        at(u, 1.8, 0),
        at(u, 2.04, depth),
        at(u, 0, depth),
        plaster,
      );
      model.beam(at(u, 1.8, 0), at(u, 2.04, depth), 0.115, trim);
      model.beam(at(u, 0, 0), at(u, 1.81, 0), 0.12, trim);
    }
    model.box(at(0, 0.87, 0.02), [width * 2, 1.74, 0.08], "#202526", yaw);
    model.box(at(0, 0.52, -0.035), [width * 1.86, 1.04, 0.05], green, yaw);
    for (let j = 0; j < 10; j++) {
      const point = (k: number, d: number) =>
        at(
          width * Math.cos((k * Math.PI) / 10),
          1.8 + 0.45 * Math.sin((k * Math.PI) / 10) + (d * 0.24) / depth,
          d,
        );
      model.quad(
        point(j, 0),
        point(j + 1, 0),
        point(j + 1, depth),
        point(j, depth),
        i % 5 === 0 ? green : "#9ba7a6",
      );
      model.quad(
        at(0, 1.71, 0),
        point(j, 0),
        point(j + 1, 0),
        at(0, 1.72, 0),
        "#2c3233",
      );
      for (const d of [0, depth / 2, depth])
        model.beam(point(j, d), point(j + 1, d), 0.055, trim);
    }
    // Horizontal rail over the cross-aisle, leaving the staircase clear.
    const step = 1 / SECTORS;
    for (let j = 0; j < 8; j++) {
      const rail = (k: number, h: number): Point => {
        const q = t + step * (0.067 + (k * 0.866) / 8),
          pt = pathPoint(q, rowRadius(9) + 0.39);
        return [pt.x, rowFloor(9, q) + h, pt.z];
      };
      for (const h of [0.43, 0.86])
        model.beam(rail(j, h), rail(j + 1, h), 0.042, steel);
      model.beam(rail(j, 0), rail(j, 0.86), 0.046, steel);
      if (j === 7) model.beam(rail(j + 1, 0), rail(j + 1, 0.86), 0.046, steel);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(labels, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  model.group.add(new T.Mesh(g, new T.MeshBasicMaterial({ map })));
}

function dugouts(model: VenueGeometry) {
  for (const cx of [-15, 0, 15]) {
    const w = cx === 0 ? 4 : 10;
    const z = -47.85;
    for (let j = 0; j < 9; j++) {
      const point = (u: number, k: number): Point => {
        const a = (k * Math.PI) / 18;
        return [cx + u, 0.86 + 1.28 * Math.sin(a), z + 1.3 * (1 - Math.cos(a))];
      };
      model.quad(
        point(-w / 2, j),
        point(w / 2, j),
        point(w / 2, j + 1),
        point(-w / 2, j + 1),
        j === 8 ? "#287660" : "#0e554a",
      );
      for (let u = -w / 2; u <= w / 2; u += 2)
        model.beam(point(u, j), point(u, j + 1), 0.05, steel);
    }
    model.box([cx, 0.41, z], [w, 0.94, 0.09], green);
    model.box([cx, 0.33, z + 0.7], [w - 0.16, 0.12, 0.48], steel);
    for (let u = -w / 2 + 0.32; u < w / 2; u += 0.56) {
      model.box([cx + u, 0.42, z + 0.71], [0.49, 0.1, 0.43], "#d6dad5");
      model.box([cx + u, 0.66, z + 0.49], [0.49, 0.48, 0.08], "#c6d1cb");
    }
    for (const side of [-1, 1])
      model.box([cx + (side * w) / 2, 0.97, z + 0.86], [0.065, 2, 0.09], steel);
  }
}

export function architecture(model: VenueGeometry) {
  trackside(model);
  pavilion(model);
  entrances(model);
  dugouts(model);
  const r = rowRadius(ROWS),
    y = rowFloor(ROWS);
  // White parapets step up on both straights. Keep the press cabin behind the last row.
  for (let i = 0; i < SECTORS * 8; i++) {
    const pt = (j: number, h: number, d = 0): Point => {
      const p = pathPoint(j / (SECTORS * 8), r + 1.98 + d);
      return [p.x, y + h, p.z];
    };
    const height = Math.abs(pt(i, 0)[0]) < 46 ? 1.35 : 0.78;
    model.quad(
      pt(i, 0.15),
      pt(i + 1, 0.15),
      pt(i + 1, height),
      pt(i, height),
      plaster,
    );
    model.beam(pt(i, height), pt(i + 1, height), 0.115, trim, 0.17);
    if (i % 2 === 0)
      model.beam(pt(i, -0.56, 0.14), pt(i, height, 0.14), 0.16, plaster, 0.24);
  }
  for (const x of [-3, 7]) {
    model.box([x, y + 1.1, -r + 0.45], [0.2, 2.35, 0.22], steel);
    model.beam([x, y + 1.6, -r + 0.45], [x, y + 2.2, -r + 1.28], 0.09, steel);
  }
  model.box([2, y + 2.76, -r - 1.86], [13, 0.16, 6.7], "#abb4af");
  for (let x = -4; x < 8.5; x += 1.5)
    model.box([x, y + 2.6, -r - 1.87], [0.105, 0.2, 6.64], steel);
  // Ribbed green roof above the outer gallery on the west straight.
  for (let j = 0; j < 10; j++) {
    const point = (u: number, k: number): Point => [
      u,
      6.2 + 3.3 * Math.sin((k * Math.PI) / 20),
      -r - 2.55 - 4.3 * Math.cos((k * Math.PI) / 20),
    ];
    model.quad(
      point(-36, j),
      point(36, j),
      point(36, j + 1),
      point(-36, j + 1),
      "#156b5c",
    );
    for (let u = -36; u <= 36; u += 4)
      model.beam(point(u, j), point(u, j + 1), 0.065, "#569287");
  }
}

function trackside(model: VenueGeometry) {
  // Alternating dark and white boards along the east straight. No external logos.
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 76px Arial";
  for (const side of [0, 1]) {
    ctx.fillStyle = side ? "#f0efe6" : "#152025";
    ctx.fillRect(side * 1024, 0, 1024, 128);
    ctx.fillStyle = side ? "#1b2626" : "#f0f4f1";
    ctx.fillText(side ? "ВЛАДИМИР" : "ФК  ТОРПЕДО", side * 1024 + 512, 68);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const signs = new T.InstancedMesh(
    new T.PlaneGeometry(13.44, 0.84),
    new T.MeshStandardMaterial({ map }),
    6,
  );
  for (let j = 0; j < 6; j++) {
    const x = (j - 2.5) * 13.83;
    model.box([x, 0.405, 47.95], [13.46, 0.87, 0.14], "#3a4744");
    signs.setMatrixAt(
      j,
      new T.Matrix4().makeRotationY(Math.PI).setPosition(x, 0.411, 47.86),
    );
  }
  model.group.add(signs);
  for (const side of [-1, 1]) {
    for (let j = -42; j <= 42; j += 3) {
      model.beam([j, 0, side * 48.31], [j, 1.47, side * 48.31], 0.047, green);
      if (j === 42) continue;
      model.beam(
        [j, 1.47, side * 48.31],
        [j + 3, 1.47, side * 48.31],
        0.046,
        green,
      );
      for (let k = 0; k < 12; k++) {
        const x = j + k / 4;
        model.wire([x, 0.06, side * 48.31], [x, 1.47, side * 48.31], "#325844");
      }
    }
    model.box([0, 0.006, side * 36.53], [84, 0.084, 0.103], "#d7d7cd");
    for (let i = 0; i < 8; i++) {
      const r = 36.5 + (i + 0.5) * 1.22;
      const x = side * (37 - 3.81 * i);
      model.box([x, -0.031, side * r], [0.091, 0.01, 1.22], trim);
      model.box(
        [x + 0.16, -0.031, side * (r - 0.26)],
        [0.26, 0.01, 0.075],
        "#dfac59",
      );
    }
  }
}
