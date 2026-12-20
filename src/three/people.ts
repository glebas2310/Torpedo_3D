import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A horizontal cross section: height, half width, depth and forward offset.
type Ring = [number, number, number, number?];
export function contour(rings: Ring[], sides = 12) {
  const coords: number[] = [],
    indices: number[] = [];
  for (let j = 0; j < rings.length; j++) {
    const [y, w, d, z = 0] = rings[j];
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides;
      coords.push(Math.sin(a) * w, y, Math.cos(a) * d + z);
      if (j) {
        const k = (j - 1) * sides + i,
          l = (j - 1) * sides + ((i + 1) % sides);
        indices.push(k, l, k + sides, l, l + sides, k + sides);
      }
    }
  }
  const last = (rings.length - 1) * sides;
  for (let i = 1; i < sides - 1; i++)
    indices.push(0, i + 1, i, last, last + i, last + i + 1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const skin = "#e2ac88",
  hair = "#523829",
  cloth = "#ffffff",
  denim = "#344054";
export function spectatorGeometry(level: number, style = 0) {
  const parts: T.BufferGeometry[] = [];
  const close = level === 2;
  const sides = close ? 12 : 6;
  let joint = 0;
  // Joint 1 is the head. Joints 2 and 3 rotate around the elbows.
  function part(geometry: T.BufferGeometry, hex: string, tag = 0) {
    const color = new T.Color(hex),
      count = geometry.attributes.position.count;
    const rgba = new Float32Array(count * 4);
    for (let i = 0; i < count; i++)
      rgba.set([color.r, color.g, color.b, tag], i * 4);
    geometry.deleteAttribute("uv");
    geometry.setAttribute("color", new T.BufferAttribute(rgba, 4));
    geometry.setAttribute(
      "joint",
      new T.Float32BufferAttribute(new Float32Array(count).fill(joint), 1),
    );
    parts.push(geometry);
  }
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    tag = 0,
    rx = 0,
    rz = 0,
  ) {
    part(
      new T.SphereGeometry(
        1,
        close && w > 0.05 ? 10 : 6,
        close && w > 0.05 ? 6 : 3,
      )
        .scale(w, h, d)
        .rotateX(rx)
        .rotateZ(rz)
        .translate(x, y, z),
      color,
      tag,
    );
  }
  if (level === 0) {
    const shoulders = contour(
      [
        [0.012, 0.202, 0.162],
        [0.49, 0.264, 0.143],
        [0.6, 0.124, 0.101],
      ],
      4,
    );
    // Open the hidden underside. Fold the hairline down behind the ears.
    shoulders.setIndex(Array.from(shoulders.index!.array).slice(0, 48));
    part(shoulders, cloth, 1);
    const head = contour(
      [
        [0.608, 0.069, 0.072],
        [0.768, 0.113, 0.122],
        [0.83, 0.114, 0.122],
        [0.911, 0.079, 0.087],
      ],
      4,
    );
    const positions = head.attributes.position;
    for (let i = 4; i < 12; i++)
      positions.setY(i, positions.getY(i) + positions.getZ(i) * 0.36 - 0.042);
    head.computeVertexNormals();
    part(head, skin, 0.5);
    const colors = head.attributes.color;
    for (let i = 8; i < 16; i++) colors.setXYZW(i, 0.078, 0.047, 0.021, 0.25);
    return mergeGeometries(parts)!;
  }
  const hoodie = style === 1 || style === 4;
  const long = style === 2 || style === 4;
  const shortSleeve = style === 0 || style === 3;
  part(
    contour(
      close
        ? [
            [0.005, 0.164, 0.109, -0.018],
            [0.068, 0.185, 0.124, -0.025],
            [0.106, 0.188, 0.133, -0.026],
            [0.138, 0.174, 0.114, -0.018],
            [0.179, 0.18, 0.125, -0.018],
            [0.24, 0.16, 0.117, -0.012],
            [0.413, 0.187, 0.135],
            [0.514, 0.201, 0.121],
            [0.553, 0.173, 0.111],
            [0.595, 0.074, 0.083],
          ]
        : [
            [0.012, 0.185, 0.12],
            [0.49, 0.21, 0.13],
            [0.589, 0.081, 0.082],
          ],
      sides,
    ),
    cloth,
    1,
  );
  part(
    contour(
      [
        [0.56, 0.07, 0.066],
        [0.69, 0.055, 0.062, 0.014],
      ],
      sides,
    ),
    "#bd8462",
    0.5,
  );
  if (close) {
    part(
      contour(
        [
          [0.56, 0.116, 0.097],
          [0.605, 0.083, 0.079],
          [0.61, 0.063, 0.066],
        ],
        14,
      ),
      hoodie ? "#e9e5d9" : "#353638",
    );
    if (hoodie) {
      oval(0, 0.498, -0.115, 0.174, 0.125, 0.079, "#d1d4d9", 1, 0.26);
      oval(0, 0.553, -0.089, 0.19, 0.068, 0.09, "#f5f5f5", 1, 0.23);
      for (const s of [-1, 1])
        part(
          new T.CylinderGeometry(0.004, 0.004, 0.154, 5)
            .rotateX(-0.25)
            .translate(s * 0.05, 0.49, 0.123),
          "#ece6d6",
        );
    }
    if (style === 3) {
      for (let j = 0; j < 4; j++)
        part(
          contour(
            [
              [0.54 + j * 0.022, 0.127, 0.116],
              [0.563 + j * 0.022, 0.123, 0.12],
            ],
            14,
          ),
          j % 2 ? "#1b2529" : "#f4f3e8",
        );
      for (let i = 0; i < 8; i++)
        part(
          new T.BoxGeometry(0.084, 0.042, 0.024).translate(
            0.093,
            0.532 - i * 0.041,
            0.128,
          ),
          i % 2 ? "#202524" : "#eeeade",
        );
    }
    if (style === 5)
      part(
        new T.BoxGeometry(0.009, 0.45, 0.012).translate(0, 0.345, 0.13),
        "#262828",
      );
  }
  for (const s of [-1, 1]) {
    joint = 0;
    const u = s * 0.103;
    part(
      contour(
        [
          [-0.19, 0.063, 0.059],
          [-0.12, 0.079, 0.072],
          [0.15, 0.09, 0.088],
          [0.22, 0.076, 0.079],
        ],
        sides,
      )
        .rotateX(Math.PI / 2)
        .translate(u, 0.073, 0.135),
      denim,
    );
    part(
      contour(
        [
          [-0.362, 0.05, 0.056, 0.287],
          [-0.176, 0.068, 0.068, 0.311],
          [0.06, 0.078, 0.074, 0.337],
          [0.109, 0.072, 0.074, 0.318],
        ],
        sides,
      ).translate(u, 0, 0),
      denim,
    );
    if (close) {
      part(
        contour(
          [
            [-0.419, 0.058, 0.124, 0.349],
            [-0.391, 0.061, 0.135, 0.353],
            [-0.366, 0.058, 0.112, 0.339],
            [-0.316, 0.051, 0.061, 0.294],
          ],
          10,
        ).translate(u, 0, 0),
        "#252c32",
      );
      oval(u, -0.408, 0.353, 0.066, 0.019, 0.137, "#d6d3c5");
    }
    joint = 0;
    const x = s * 0.194;
    part(
      contour(
        [
          [0.21, 0.046, 0.052, 0.071],
          [0.41, 0.066, 0.064, 0.012],
          [0.51, 0.063, 0.07, 0],
          [0.547, 0.037, 0.052],
        ],
        sides,
      ).translate(x, 0, 0),
      shortSleeve ? skin : cloth,
      shortSleeve ? 0.5 : 1,
    );
    if (shortSleeve || close) {
      part(
        contour(
          [
            [0.35, 0.069, 0.071, 0.032],
            [0.505, 0.07, 0.081],
            [0.553, 0.046, 0.052],
            [0.563, 0.022, 0.031],
          ],
          sides,
        ).translate(x, 0, 0),
        cloth,
        1,
      );
      if (close)
        part(
          contour(
            [
              [0.35, 0.07, 0.072, 0.032],
              [0.373, 0.071, 0.073, 0.031],
            ],
            sides,
          ).translate(x, 0, 0),
          style === 3 ? "#eeeae0" : "#b0b2b3",
          style === 3 ? 0 : 1,
        );
    }
    joint = s < 0 ? 2 : 3;
    part(
      contour(
        [
          [-0.032, 0.04, 0.046],
          [0.043, 0.056, 0.054],
          [0.205, 0.034, 0.035],
        ],
        sides,
      )
        .rotateX(1.83)
        .translate(x, 0.231, 0.068),
      shortSleeve ? skin : "#e0e1e2",
      shortSleeve ? 0.5 : 1,
    );
    oval(x, 0.175, 0.305, 0.035, 0.045, 0.068, skin, 0.5, 0.19);
    if (close) {
      oval(x - s * 0.03, 0.192, 0.304, 0.019, 0.018, 0.047, skin, 0.5, 0.28);
      for (let i = 0; i < 4; i++)
        oval(x, 0.191 - i * 0.014, 0.351, 0.019, 0.01, 0.032, skin, 0.5, 0.15);
    }
  }
  joint = 1;
  part(
    contour(
      close
        ? [
            [0.653, 0.037, 0.046, 0.069],
            [0.672, 0.064, 0.073, 0.048],
            [0.714, 0.086, 0.093, 0.029],
            [0.759, 0.099, 0.106, 0.021],
            [0.802, 0.096, 0.111, 0.016],
            [0.852, 0.091, 0.097, 0.009],
            [0.897, 0.062, 0.062, 0.006],
          ]
        : [
            [0.65, 0.062, 0.077, 0.045],
            [0.789, 0.103, 0.109, 0.018],
            [0.863, 0.091, 0.086],
          ],
      sides,
    ),
    skin,
    0.5,
  );
  if (!close) {
    for (const sign of [-1, 1])
      part(
        new T.BoxGeometry(0.03, 0.011, 0.008).translate(
          sign * 0.036,
          0.777,
          0.103,
        ),
        "#382921",
      );
  }
  if (close) {
    for (const s of [-1, 1]) {
      oval(s * 0.095, 0.747, 0.009, 0.018, 0.034, 0.02, "#dc9877", 0.5);
      oval(s * 0.108, 0.748, 0.012, 0.006, 0.017, 0.012, "#ae7055", 0.5);
      oval(s * 0.039, 0.775, 0.117, 0.016, 0.005, 0.004, "#b9947e");
      oval(s * 0.038, 0.775, 0.121, 0.008, 0.005, 0.003, "#292323");
      oval(
        s * 0.042,
        0.791,
        0.117,
        0.021,
        0.004,
        0.004,
        "#51382e",
        0.25,
        0,
        -s * 0.07,
      );
    }
    part(
      contour(
        [
          [0.722, 0.017, 0.013, 0.125],
          [0.734, 0.016, 0.019, 0.131],
          [0.781, 0.008, 0.007, 0.12],
        ],
        8,
      ),
      "#df9d7a",
      0.5,
    );
    oval(0, 0.699, 0.122, 0.025, 0.004, 0.003, "#935b4d");
    if (style === 1 || style === 5) {
      part(
        contour(
          [
            [0.646, 0.042, 0.055, 0.064],
            [0.668, 0.069, 0.08, 0.048],
            [0.704, 0.091, 0.101, 0.024],
          ],
          14,
        ),
        hair,
        0.25,
      );
    }
  }
  // Hairline follows the forehead, temples and nape.
  const cap = close && (style === 0 || style === 4);
  const top = contour(
    [
      [0.765, 0.103, 0.116, 0.011],
      [0.842, 0.106, 0.117, 0.008],
      [0.894, 0.087, 0.096, 0.003],
      [0.918, 0.051, 0.063, 0.001],
      [0.923, 0.019, 0.021],
    ],
    sides,
  );
  const pos = top.attributes.position;
  for (let i = 0; i < sides; i++) {
    const a = (i * Math.PI * 2) / sides;
    pos.setY(i, 0.775 + 0.061 * Math.cos(a) + 0.011 * Math.sin(a * 3 + style));
    pos.setZ(i, pos.getZ(i) + 0.014 * Math.cos(a));
  }
  // Remove the flat base below the hairline, which would cut through the jaw.
  const index = top.index!;
  const triangles = Array.from(index.array).slice(0, 24 * sides);
  for (let i = 1; i < sides - 1; i++)
    triangles.push(4 * sides, 4 * sides + i, 4 * sides + i + 1);
  top.setIndex(triangles);
  top.computeVertexNormals();
  part(top, hair, 0.25);
  if (close) {
    if (long) {
      oval(0, 0.72, -0.082, 0.114, 0.193, 0.067, hair, 0.25, 0.095);
      for (let i = -3; i <= 3; i++)
        oval(
          i * 0.03,
          0.669,
          -0.127 + i * i * 0.005,
          0.032,
          0.17 + (i % 2) * 0.009,
          0.021,
          "#563b2b",
          0.25,
          0.09,
        );
    }
    if (cap) {
      part(
        contour(
          [
            [0.806, 0.111, 0.131, 0.007],
            [0.855, 0.111, 0.125, 0.008],
            [0.917, 0.081, 0.09],
            [0.939, 0.026, 0.03],
          ],
          16,
        ),
        cloth,
        1,
      );
      oval(0, 0.816, 0.143, 0.103, 0.009, 0.08, "#c0c6cb", 1, 0.08);
      oval(0, 0.941, 0, 0.015, 0.008, 0.015, "#303434");
      part(
        new T.BoxGeometry(0.063, 0.021, 0.008).translate(0, 0.826, -0.123),
        "#272c2e",
      );
    } else if (close) {
      for (let i = -3; i <= 3; i++)
        oval(
          i * 0.021,
          0.89 - 0.003 * i * i,
          0.03,
          0.04,
          0.034,
          0.081,
          "#553b2b",
          0.25,
          -0.25,
          0.12,
        );
    }
  }
  return mergeGeometries(parts)!;
}
