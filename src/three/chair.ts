import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function chairGeometry(close = true) {
  // Continuous moulded shell, with a dished pan, a flared rim and rolled corners.
  const profile = close
    ? [
        [-0.055, 0.198, 0.175],
        [-0.015, 0.205, 0.202],
        [0.005, 0.174, 0.221],
        [-0.006, 0.07, 0.226],
        [-0.008, -0.095, 0.226],
        [0.012, -0.15, 0.224],
        [0.052, -0.176, 0.219],
        [0.229, -0.209, 0.221],
        [0.301, -0.219, 0.212],
        [0.342, -0.222, 0.176],
        [0.349, -0.24, 0.169],
        [0.325, -0.253, 0.194],
        [0.264, -0.247, 0.219],
        [0.033, -0.207, 0.22],
        [-0.042, -0.14, 0.216],
        [-0.055, 0.198, 0.175],
      ]
    : [
        [-0.018, 0.199, 0.226],
        [0.004, -0.169, 0.225],
        [0.33, -0.226, 0.222],
      ];
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const spans = close ? [-1, -0.89, -0.46, 0, 0.46, 0.89, 1] : [-1, 1];
  const n = spans.length;
  for (const [j, [y, z, w]] of profile.entries()) {
    for (const [k, u] of spans.entries()) {
      const edge = close ? u ** 4 : 0;
      const brightness =
        (j === 0 ? 0.68 : j === 1 ? 0.78 : 1) * (1 - 0.18 * edge);
      positions.push(
        w * u,
        y + edge * (y > 0.27 ? -0.028 : 0.019),
        z + edge * (z < -0.12 ? 0.041 : 0),
      );
      colors.push(brightness, brightness, brightness);
      if (j && k) {
        const a = j * n + k;
        indices.push(a - n - 1, a - n, a, a - n - 1, a, a - 1);
      }
    }
  }
  if (close)
    for (const k of [0, n - 1]) {
      for (let j = 0; j < 7; j++) {
        const a = j * n + k,
          b = (profile.length - 1 - j) * n + k;
        indices.push(a, b, b - n, a, b - n, a + n);
      }
    }
  const shell = new T.BufferGeometry();
  shell.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  shell.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  shell.setIndex(indices);
  shell.computeVertexNormals();
  if (!close) return shell;
  const parts = [shell];
  function fixture(g: T.BufferGeometry, shade: number) {
    g.deleteAttribute("uv");
    g.setAttribute(
      "color",
      new T.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3).fill(shade),
        3,
      ),
    );
    parts.push(g);
  }
  fixture(
    new T.BoxGeometry(0.12, 0.37, 0.09).translate(0, -0.244, -0.072),
    0.11,
  );
  fixture(
    new T.BoxGeometry(0.449, 0.073, 0.103).translate(0, -0.075, -0.069),
    0.17,
  );
  for (const sign of [-1, 1])
    fixture(
      new T.CylinderGeometry(0.014, 0.014, 0.012, 7).translate(
        0.13 * sign,
        0,
        -0.077,
      ),
      0.51,
    );
  return mergeGeometries(parts)!;
}
