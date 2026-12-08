import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function chairGeometry() {
  // Rounded plastic shell in the same local frame as the original chair and seat anchor.
  const shape = new T.Shape();
  const outline = [
    [-0.211, -0.139],
    [-0.173, -0.189],
    [0.173, -0.189],
    [0.211, -0.139],
    [0.211, 0.129],
    [0.171, 0.185],
    [-0.171, 0.185],
    [-0.211, 0.129],
  ];
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const profile = {
    depth: 0.035,
    bevelEnabled: false,
    bevelSize: 0.009,
    bevelThickness: 0.009,
    bevelSegments: 1,
    steps: 1,
    curveSegments: 1,
  };
  const pan = new T.ExtrudeGeometry(shape, profile)
    .rotateX(-Math.PI / 2)
    .translate(0, -0.034, 0);
  const back = new T.ExtrudeGeometry(shape, profile)
    .scale(1, 0.88, 1)
    .rotateX(-0.16)
    .translate(0, 0.144, -0.19);
  const support = new T.BoxGeometry(0.115, 0.39, 0.16)
    .toNonIndexed()
    .translate(0, -0.22, -0.079);
  const parts = [pan, back, support];
  for (const [i, g] of parts.entries()) {
    const count = g.attributes.position.count;
    const values = new Float32Array(count * 3).fill(i === 2 ? 0.32 : 1);
    g.setAttribute("color", new T.BufferAttribute(values, 3));
  }
  const model = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return model;
}
