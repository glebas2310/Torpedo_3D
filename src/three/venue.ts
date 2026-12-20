import { architecture } from "./architecture";
import { buildScoreboard } from "./scoreboard";
import * as T from "three";
import {
  BASE_RADIUS,
  ROWS,
  SECTORS,
  TRACK_RADIUS,
  pathPoint,
  rowFloor,
  rowRadius,
} from "../domain/layout";
import { VenueGeometry } from "./venueGeometry";
import type { Point } from "./venueGeometry";

const segments = SECTORS * 12;
const halfPitch = 52.5;
const laneWidth = 1.22;
const topRadius = rowRadius(ROWS) + 0.425;
const fascia = "#d7d9cb";
const steel = "#697575";

function rim(t: number, radius: number, y: number, row?: number): Point {
  if (row) y += rowFloor(row, t) - rowFloor(row);
  const { x, z } = pathPoint(t, radius);
  return [x, y, z];
}

function band(
  model: VenueGeometry,
  inner: number,
  outer: number,
  low: number,
  high: number,
  color: string,
  row?: number,
  lowRow = row,
) {
  for (let i = 0; i < segments; i++) {
    const a = i / segments,
      b = (i + 1) / segments;
    model.quad(
      rim(a, inner, low, lowRow),
      rim(b, inner, low, lowRow),
      rim(b, outer, high, row),
      rim(a, outer, high, row),
      color,
    );
  }
}

function noise(seed: number) {
  let value = seed;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** Mowing stripes and chalk are baked once so every marking stays coplanar and mipmapped. */
function turfTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 3072;
  canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  const fieldLength = halfPitch * 2,
    fieldWidth = 68;
  ctx.scale(canvas.width / fieldLength, canvas.height / fieldWidth);
  ctx.translate(halfPitch, 34);
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? "#52833b" : "#487733";
    ctx.fillRect(
      -halfPitch + (i * fieldLength) / 16,
      -34,
      fieldLength / 16 + 0.03,
      fieldWidth,
    );
  }
  const random = noise(9510);
  for (let i = 0; i < 155; i++) {
    const x = (random() - 0.5) * fieldLength,
      z = (random() - 0.5) * fieldWidth;
    const radius = 0.5 + random() * 5;
    const patch = ctx.createRadialGradient(x, z, 0, x, z, radius);
    patch.addColorStop(0, i % 4 === 0 ? "#ab955333" : "#222f172c");
    patch.addColorStop(1, "#43542300");
    ctx.fillStyle = patch;
    ctx.fillRect(x - radius, z - radius, 2 * radius, 2 * radius);
  }
  for (let i = 0; i < 98000; i++) {
    ctx.fillStyle = i % 3 ? "rgba(33,58,25,.15)" : "rgba(224,225,135,.20)";
    ctx.fillRect(
      (random() - 0.5) * fieldLength,
      (random() - 0.5) * fieldWidth,
      0.03 + random() * 0.22,
      0.03 + random() * 0.08,
    );
  }
  ctx.strokeStyle = "#f2efde";
  ctx.fillStyle = "#eeeccc";
  ctx.lineWidth = 0.12;
  const arc = (x: number, z: number, r: number, a = 0, b = Math.PI * 2) => {
    ctx.beginPath();
    ctx.arc(x, z, r, a, b);
    ctx.stroke();
  };
  const dot = (x: number) => {
    ctx.beginPath();
    ctx.arc(x, 0, 0.16, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.strokeRect(-halfPitch + 0.08, -33.92, fieldLength - 0.16, 67.84);
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(0, 34);
  ctx.stroke();
  arc(0, 0, 9.15);
  dot(0);
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.scale(sign, 1);
    ctx.strokeRect(halfPitch - 16.5, -20.16, 16.42, 40.32);
    ctx.strokeRect(halfPitch - 5.5, -9.16, 5.42, 18.32);
    const theta = Math.acos(5.5 / 9.15);
    arc(halfPitch - 11, 0, 9.15, Math.PI - theta, Math.PI + theta);
    dot(halfPitch - 11);
    arc(halfPitch, 34, 1, Math.PI, Math.PI * 1.5);
    arc(halfPitch, -34, 1, Math.PI / 2, Math.PI);
    ctx.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function netMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 64, 3);
  ctx.fillRect(0, 0, 3, 64);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({
    map,
    color: "#f7f5e9",
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
}
function goal(model: VenueGeometry, sign: number, net: T.Material) {
  const front = sign * halfPitch,
    back = sign * (halfPitch + 2.15),
    crown = 2.44;
  for (const z of [-3.66, 3.66]) {
    model.beam([front, 0, z], [front, crown, z], 0.12, "#f5f3e5", 0.12, true);
    model.beam([front, crown, z], [back, 1.66, z], 0.055, "#e7e7d9");
    model.beam([back, 1.66, z], [back, 0, z], 0.055, "#e7e7d9");
    model.beam([front, 0.034, z], [back, 0.034, z], 0.058, "#dddcd0");
  }
  model.beam(
    [front, crown, -3.66],
    [front, crown, 3.66],
    0.12,
    "#f5f3e5",
    0.12,
    true,
  );
  model.beam([back, 0.034, -3.66], [back, 0.034, 3.66], 0.05, "#dddcd0");
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  function sheet(
    a: Point,
    b: Point,
    c: Point,
    d: Point,
    columns: number,
    rows: number,
  ) {
    const i = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    uv.push(0, 0, columns, 0, columns, rows, 0, rows);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  sheet(
    [front, crown, -3.66],
    [front, crown, 3.66],
    [back, 1.66, 3.66],
    [back, 1.66, -3.66],
    52,
    16,
  );
  sheet(
    [back, 0, -3.66],
    [back, 0, 3.66],
    [back, 1.66, 3.66],
    [back, 1.66, -3.66],
    52,
    12,
  );
  for (const z of [-3.66, 3.66])
    sheet(
      [front, 0, z],
      [back, 0, z],
      [back, 1.66, z],
      [front, crown, z],
      16,
      15,
    );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  model.group.add(new T.Mesh(g, net));
}

function infield(model: VenueGeometry) {
  const net = netMaterial();
  // The blue-green surfaces of the two end infields are conspicuous in both aerial photographs.
  band(model, 0.01, TRACK_RADIUS, -0.085, -0.085, "#419c92");
  model.box([0, -0.06, 0], [109, 0.065, 70.2], "#577f48");
  for (const sign of [-1, 1]) {
    // Parallel runways, take-off boards, sand and throwing circle in the end sectors.
    for (const offset of [0, 6.6]) {
      const x = sign * (57.3 + offset),
        w = offset === 0 ? 54 : 49;
      model.box([x, -0.052, 0], [1.47, 0.041, w], "#844e41");
      for (const side of [-1, 1])
        model.box([x + side * 0.71, -0.026, 0], [0.038, 0.012, w], "#d4cbb7");
      model.box(
        [x, -0.024, sign * (w / 2 - 7.1)],
        [1.44, 0.02, 0.22],
        "#f2ede2",
      );
      model.box(
        [x, -0.018, sign * (w / 2 - 2.65)],
        [2.99, 0.056, 5.45],
        "#d0b791",
      );
    }
    const x = sign * 68.8,
      z = -sign * 13;
    model.box([x, -0.039, z], [3.95, 0.05, 4.25], "#c9c2ac");
    for (let j = 0; j < 32; j++) {
      const point = (k: number): Point => [
        x + 1.2 * Math.cos((k * Math.PI) / 16),
        -0.005,
        z + 1.2 * Math.sin((k * Math.PI) / 16),
      ];
      model.beam(point(j), point(j + 1), 0.063, "#ece9df");
    }
    if (sign === 1)
      model.quad(
        [54.7, -0.023, -2],
        [54.7, -0.023, -24],
        [67.4, -0.023, -14.5],
        [67.4, -0.023, -11],
        "#5c8044",
      );
    goal(model, sign, net);
  }
  const pitchMaterial = new T.MeshStandardMaterial({
    map: turfTexture(),
    roughness: 0.99,
  });
  pitchMaterial.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
    vec2 point=vMapUv*vec2(105.,68.);
    vec2 cell=floor(point*vec2(105.,62.));
    vec3 p=fract(vec3(cell.xyx)*.1031);
    p+=dot(p,p.yzx+33.33);
    float grain=fract((p.x+p.y)*p.z);
    diffuseColor.rgb*=1.+(grain-.5)*.43*(1.-smoothstep(.008,.064,length(fwidth(point))));
    `,
    );
  };
  const surface = new T.Mesh(new T.PlaneGeometry(105, 68), pitchMaterial);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.012;
  surface.receiveShadow = true;
  model.group.add(surface);
  for (const x of [-52.5, 52.5])
    for (const z of [-34, 34]) {
      model.beam([x, 0, z], [x, 1.53, z], 0.035, "#f7dc91");
      model.quad(
        [x, 1.51, z],
        [x + 0.31, 1.45, z + 0.04],
        [x + 0.23, 1.25, z + 0.07],
        [x, 1.26, z],
        "#f3ae44",
      );
    }
  for (let lane = 0; lane < 8; lane++) {
    const inner = TRACK_RADIUS + lane * laneWidth;
    band(
      model,
      inner,
      inner + laneWidth,
      -0.052,
      -0.052,
      lane % 2 ? "#743c34" : "#7e453b",
    );
    band(model, inner, inner + 0.058, -0.044, -0.044, "#d0bbb0");
    for (const x of [-27, -22, 19]) {
      model.box(
        [x, -0.031, -inner - laneWidth / 2],
        [0.075, 0.008, laneWidth],
        "#d7bb9e",
      );
    }
  }
  const trackEdge = TRACK_RADIUS + 8 * laneWidth;
  band(model, trackEdge - 0.055, trackEdge, -0.044, -0.044, "#d0bbb0");
  band(model, trackEdge, BASE_RADIUS, -0.07, -0.07, "#817c70");
  return pitchMaterial;
}

function bowl(model: VenueGeometry) {
  const rimHeight = rowFloor(ROWS);
  // The riser of each row sits exactly under its seat origin in layout.ts.
  for (let row = 1; row <= ROWS; row++) {
    const r = rowRadius(row),
      y = rowFloor(row);
    const inside = r - 0.425,
      outside = r + 0.425;
    band(
      model,
      inside,
      outside,
      y,
      y,
      row % 3 === 0 ? "#90887e" : "#78746c",
      row,
    );
    band(model, inside, inside + 0.08, y + 0.004, y + 0.004, "#aaa79d", row);
    band(
      model,
      inside,
      inside,
      row === 1 ? -0.12 : rowFloor(row - 1),
      y,
      row === 1 ? "#42604e" : "#524b46",
      row,
      row - 1,
    );
  }
  band(
    model,
    rowRadius(9) + 0.425,
    rowRadius(10) - 0.425,
    rowFloor(9),
    rowFloor(9),
    "#b0aa9f",
    9,
  );
  band(model, topRadius, topRadius + 1.6, rimHeight, rimHeight, "#c3bfb3");
  band(
    model,
    topRadius + 1.6,
    topRadius + 1.6,
    rimHeight - 0.65,
    rimHeight + 0.2,
    fascia,
  );
  band(
    model,
    topRadius + 1.82,
    topRadius + 1.82,
    rimHeight + 0.18,
    rimHeight + 0.35,
    "#eeeee1",
  );
  band(
    model,
    topRadius + 1.6,
    topRadius + 1.82,
    rimHeight + 0.2,
    rimHeight + 0.18,
    fascia,
  );

  const bays = SECTORS * 3;
  for (let i = 0; i < bays; i++) {
    const t = i / bays;
    const outer = pathPoint(t, topRadius + 1.12);
    model.beam(
      rim(t, topRadius - 3.3, rimHeight - 2.6),
      rim(t, topRadius + 1.97, rimHeight - 0.04),
      0.56,
      "#c4bcac",
      0.75,
    );
    for (const d of [0, 1.15, 2.3])
      model.beam(
        rim(t, topRadius - d, rimHeight - 1.1 - 0.5 * d),
        rim((i + 1) / bays, topRadius - d, rimHeight - 1.1 - 0.5 * d),
        0.26,
        "#aca398",
      );
    const yaw = Math.atan2(outer.nx, outer.nz);
    model.box(
      [outer.x, rimHeight / 2 - 0.25, outer.z],
      [0.6, rimHeight + 0.48, 0.85],
      fascia,
      yaw,
    );
    const next = (i + 1) / bays;
    model.beam(
      rim(t, topRadius + 0.99, rimHeight - 0.92),
      rim(next, topRadius + 0.99, rimHeight - 0.92),
      0.39,
      "#b9bcb2",
      0.63,
    );
    model.beam(
      rim(t, topRadius + 0.77, 2.5),
      rim(next, topRadius + 0.77, 2.5),
      0.22,
      "#777e78",
      0.37,
    );
    model.beam(
      rim(t, topRadius - 4.6, 1),
      rim(t, topRadius + 0.5, rimHeight - 0.4),
      0.45,
      "#a5aaa3",
      0.7,
    );
    if (i % 6 === 0) {
      const inner = topRadius - 2.77;
      model.beam(rim(t, inner, 2.64), rim(next, inner, 2.64), 0.11, "#767f78");
      for (let upright = 1; upright < 13; upright++) {
        const anchor = (i + upright / 13) / bays;
        model.beam(
          rim(anchor, inner, 0.04),
          rim(anchor, inner, 2.61),
          0.034,
          "#565f5a",
        );
      }
    } else {
      model.quad(
        rim(t, topRadius - 3, 0.1),
        rim(next, topRadius - 3, 0.1),
        rim(next, topRadius - 3, 5.6),
        rim(t, topRadius - 3, 5.6),
        "#908474",
      );
      model.quad(
        rim(t, topRadius - 2.95, 4.1),
        rim(next, topRadius - 2.95, 4.1),
        rim(next, topRadius - 2.95, 5),
        rim(t, topRadius - 2.95, 5),
        "#475755",
      );
    }
  }
  // Split-height steps in the unseated aisle centres and tubular handrails frame section edges.
  for (let i = 0; i < SECTORS; i++) {
    const t = i / SECTORS;
    const n = pathPoint(t, BASE_RADIUS);
    const yaw = Math.atan2(n.nx, n.nz);
    for (let row = 2; row <= ROWS; row++) {
      if (row >= 10 && row <= 13) continue;
      const r = rowRadius(row) - 0.64;
      model.box(
        rim(t, r, (rowFloor(row, t) + rowFloor(row - 1, t)) / 2 - 0.11),
        [1.15, 0.22, 0.43],
        "#ded7c5",
        yaw,
      );
    }
    const landing = pathPoint(t, rowRadius(9) + 0.93);
    model.box(
      [landing.x, rowFloor(9, t) + 0.015, landing.z],
      [1.28, 0.045, 0.61],
      "#c5b6a1",
      yaw,
    );
    // Break rails at the mid-height cross aisle.
    for (const [start, end] of [
      [2, 8],
      [14, 17],
    ]) {
      model.beam(
        rim(t, rowRadius(start), rowFloor(start, t) + 0.78),
        rim(t, rowRadius(end), rowFloor(end, t) + 0.78),
        0.062,
        steel,
      );
      for (let row = start; row <= end; row += 3) {
        model.beam(
          rim(t, rowRadius(row), rowFloor(row, t)),
          rim(t, rowRadius(row), rowFloor(row, t) + 0.78),
          0.055,
          steel,
        );
      }
    }
  }
  for (const [radius, y, row] of [
    [BASE_RADIUS - 0.18, rowFloor(1), 1],
    [topRadius + 1.48, rimHeight, ROWS],
  ]) {
    for (let i = 0; i < segments; i++) {
      const t = i / segments,
        end = (i + 1) / segments;
      model.beam(
        rim(t, radius, y + 0.68, row),
        rim(end, radius, y + 0.68, row),
        0.06,
        "#d7d6c9",
      );
      model.wire(
        rim(t, radius, y + 0.33, row),
        rim(end, radius, y + 0.33, row),
        "#9ca9a2",
      );
      if (i % 2 === 0)
        model.beam(
          rim(t, radius, y, row),
          rim(t, radius, y + 0.68, row),
          0.055,
          steel,
        );
    }
  }
  // A small press booth on the long stand has the white cover visible in the supplied photographs.
  const boothZ = -topRadius - 3.71;
  model.box([2, rimHeight + 1.1, boothZ], [10, 2.2, 4], "#d1d7d0");
  model.box([2, rimHeight + 1.25, boothZ + 2.03], [9.2, 1.15, 0.09], "#46666e");
  for (let x = -2; x < 7; x += 1.8)
    model.box([x, rimHeight + 1.25, boothZ + 2.09], [0.075, 1.2, 0.09], fascia);
  model.box(
    [2, rimHeight + 2.35, boothZ + 0.25],
    [11.6, 0.27, 5.15],
    "#e8e8d6",
  );
}

function floodlights(model: VenueGeometry) {
  const lamps: T.Matrix4[] = [];
  for (const xSign of [-1, 1])
    for (const zSign of [-1, 1]) {
      const x = xSign * 72,
        z = zSign * 65;
      const height = 33;
      const corners = [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ];
      function point(corner: number, y: number): Point {
        const [u, v] = corners[corner % 4];
        const h = y / height,
          halfWidth = 1.22 - 0.47 * h;
        return [
          x + halfWidth * u - xSign * h * 0.6,
          y,
          z + halfWidth * v - zSign * h * 0.6,
        ];
      }
      model.box([x, 0.03, z], [3.25, 0.5, 3.25], "#a8aba4");
      for (let j = 0; j < 4; j++) {
        model.beam(point(j, 0), point(j, height), 0.155, "#bec4be");
        for (let k = 0; k < 11; k++) {
          const low = k * 3,
            high = low + 3;
          model.beam(point(j, low), point(j + 1, high), 0.068, "#aebcb9");
          model.beam(point(j + 1, low), point(j, high), 0.063, "#afb8b3");
          model.beam(point(j, high), point(j + 1, high), 0.076, "#bcc4bc");
        }
      }
      const yaw = Math.atan2(-x, -z);
      const dx = Math.cos(yaw),
        dz = -Math.sin(yaw);
      const cx = x - 0.6 * xSign,
        cz = z - 0.6 * zSign;
      model.box([cx, height + 1.35, cz], [4.4, 5.65, 0.42], "#354242", yaw);
      for (let j = 0; j <= 7; j++) {
        model.box(
          [
            cx + Math.sin(yaw) * 0.32,
            height - 1.4 + j * 0.78,
            cz + Math.cos(yaw) * 0.32,
          ],
          [4.68, 0.11, 0.7],
          "#98a19f",
          yaw,
        );
      }
      for (let j = -3; j <= 3; j++)
        model.box(
          [
            cx + dx * j * 0.72 + Math.sin(yaw) * 0.35,
            height + 1.33,
            cz + dz * j * 0.72 + Math.cos(yaw) * 0.35,
          ],
          [0.09, 5.75, 0.47],
          "#a8b0af",
          yaw,
        );
      for (let k = 1; k < height; k += 0.38)
        model.wire([cx - 0.31, k, cz], [cx + 0.31, k, cz], steel);
      for (const side of [-1, 1])
        model.beam(
          [cx + 0.31 * side, 0, cz],
          [cx + 0.31 * side, height, cz],
          0.045,
          steel,
        );
      for (const level of [10, 20, 30.9])
        model.box([x, level, z], [3.1, 0.12, 3.1], steel);
      for (let col = 0; col < 6; col++)
        for (let row = 0; row < 7; row++) {
          const offset = (col - 2.5) * 0.72;
          const center = new T.Vector3(
            cx + dx * offset + 0.38 * Math.sin(yaw),
            height - 1 + row * 0.78,
            cz + dz * offset + 0.38 * Math.cos(yaw),
          );
          const rotation = new T.Quaternion().setFromAxisAngle(
            new T.Vector3(0, 1, 0),
            yaw,
          );
          lamps.push(
            new T.Matrix4().compose(
              center,
              rotation,
              new T.Vector3(0.51, 0.51, 0.25),
            ),
          );
        }
    }
  const lights = new T.InstancedMesh(
    new T.CylinderGeometry(0.5, 0.42, 1, 10).rotateX(Math.PI / 2),
    new T.MeshStandardMaterial({
      color: "#f4f4de",
      emissive: "#fff1bb",
      emissiveIntensity: 0.24,
    }),
    lamps.length,
  );
  lights.name = "Floodlight lenses";
  lamps.forEach((m, i) => lights.setMatrixAt(i, m));
  model.group.add(lights);
  const flare = document.createElement("canvas");
  flare.width = flare.height = 128;
  const context = flare.getContext("2d")!;
  const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,251,226,.95)");
  gradient.addColorStop(0.18, "rgba(238,243,255,.53)");
  gradient.addColorStop(0.43, "rgba(204,225,255,.11)");
  gradient.addColorStop(1, "rgba(191,223,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const glow = new T.SpriteMaterial({
    map: new T.CanvasTexture(flare),
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const spill = new T.Group();
  spill.name = "Floodlight glow";
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      const sprite = new T.Sprite(glow);
      sprite.position.set(u * 70.54, 34.36, v * 63.55);
      sprite.scale.setScalar(23);
      spill.add(sprite);
    }
  spill.visible = false;
  model.group.add(spill);
}

function grounds(model: VenueGeometry, pitchMaterial: T.Material) {
  // A dark display base keeps the photograph-derived neighbourhood secondary to the bowl.
  const apron = topRadius + 12;
  band(model, 0.01, apron, -0.25, -0.25, "#59615d");
  band(model, apron, apron, -1.9, -0.25, "#434c4b");
  band(model, apron + 0.04, apron + 0.17, -0.245, -0.245, "#89948b");
  band(model, topRadius + 6.1, apron - 0.85, -0.24, -0.24, "#637063");
  band(model, topRadius + 5.98, topRadius + 6.11, -0.227, -0.227, "#8d9184");
  model.box([2, -1.08, -97], [165, 1.6, 69], "#4e5954");
  for (const [cx, cz, length, width] of [
    [-29, -100, 62, 40],
    [44, -100, 70, 43],
  ]) {
    model.box([cx, -0.19, cz], [length + 3.8, 0.2, width + 3.8], "#849382");
    const training = new T.Mesh(
      new T.PlaneGeometry(length, width),
      pitchMaterial,
    );
    training.position.set(cx, -0.05, cz);
    training.rotation.x = -Math.PI / 2;
    model.group.add(training);
    for (const side of [-1, 1]) {
      model.box(
        [cx, 1.3, cz + side * (width / 2 + 1.2)],
        [length + 3.6, 2.7, 0.12],
        "#526e5a",
      );
      for (let x = cx - length / 2; x <= cx + length / 2; x += 8)
        model.box(
          [x, 1.5, cz + side * (width / 2 + 1.2)],
          [0.12, 3.1, 0.12],
          steel,
        );
    }
  }
  model.box([-17, 1.75, -124], [26, 4, 6], "#c3cab7");
  model.box([-17, 3.95, -124], [26.7, 0.45, 6.8], "#8eac9c");
  for (let x = -28; x <= -6; x += 3)
    model.box([x, 2, -120.94], [1.8, 1.4, 0.09], "#738987");
  // Low-poly tree crowns share a single instanced mesh with stable, subtle seasonal variation.
  const random = noise(485);
  const matrices: T.Matrix4[] = [];
  const colors: T.Color[] = [];
  const palette = ["#627d55", "#79905d", "#607858", "#859263", "#597159"];
  for (let i = 0; i < 65; i++) {
    const t = i / 65 + 0.003 * random();
    const p = pathPoint(t, apron - 2.4 - random() * 2);
    if (p.z < -40 && Math.abs(p.x) < 83) continue;
    if (Math.abs(Math.abs(p.x) - 72) < 7 && Math.abs(Math.abs(p.z) - 65) < 7)
      continue;
    const h = 5.2 + random() * 5.3,
      r = 1.75 + random() * 1.14;
    model.box([p.x, h * 0.28, p.z], [0.34, h * 0.6, 0.38], "#736f5e");
    const rotation = new T.Quaternion().setFromEuler(
      new T.Euler(random() * 0.4, random() * 6, random() * 0.4),
    );
    matrices.push(
      new T.Matrix4().compose(
        new T.Vector3(p.x, h * 0.69, p.z),
        rotation,
        new T.Vector3(r, h * 0.45, r * 0.9),
      ),
    );
    const foliage = new T.Color(palette[i % palette.length]);
    colors.push(foliage);
    for (let j = 0; j < 9; j++) {
      const angle = random() * Math.PI * 2,
        spread = 0.48 + 0.32 * random(),
        scale = r * (0.42 + 0.28 * random());
      matrices.push(
        new T.Matrix4().compose(
          new T.Vector3(
            p.x + Math.sin(angle) * r * spread,
            h * (0.5 + 0.4 * random()),
            p.z + Math.cos(angle) * r * spread,
          ),
          rotation,
          new T.Vector3(scale, scale * 1.39, scale),
        ),
      );
      colors.push(foliage.clone().multiplyScalar(0.74 + 0.34 * random()));
    }
  }
  const trees = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ flatShading: true, roughness: 0.99 }),
    matrices.length,
  );
  matrices.forEach((m, i) => {
    trees.setMatrixAt(i, m);
    trees.setColorAt(i, colors[i]);
  });
  trees.castShadow = true;
  trees.receiveShadow = true;
  model.group.add(trees);
}

export function buildVenue() {
  const model = new VenueGeometry();
  const pitchMaterial = infield(model);
  bowl(model);
  architecture(model);
  floodlights(model);
  const scoreboard = buildScoreboard(model);
  grounds(model, pitchMaterial);
  const group = model.finish();
  group.name = "Большая спортивная арена";
  return { group, scoreboard };
}
