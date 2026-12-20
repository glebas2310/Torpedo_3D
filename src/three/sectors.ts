import * as T from "three";
import {
  ROWS,
  SECTORS,
  pathPoint,
  rowFloor,
  rowRadius,
} from "../domain/layout";
import { pad } from "../domain/seats";

// The picking surface follows the radial aisles, the middle walkway and the
// raised south stand. It stays independent of the chair and crowd instances.
function surface(index: number) {
  const steps = 12;
  const bands = [
    [1, -0.42],
    [9, 0.42],
    [10, -0.42],
    [ROWS, 0.42],
  ];
  const points: T.Vector3[] = [];
  const triangles: number[] = [];
  for (const [row, offset] of bands) {
    for (let j = 0; j <= steps; j++) {
      const t = (index + j / steps) / SECTORS;
      const p = pathPoint(t, rowRadius(row) + offset);
      const i = points.length;
      points.push(new T.Vector3(p.x, rowFloor(row, t) + 0.77, p.z));
      if (j && i > steps) {
        const prev = i - steps - 1;
        triangles.push(prev - 1, prev, i, prev - 1, i, i - 1);
      }
    }
  }
  const geometry = new T.BufferGeometry().setFromPoints(points);
  geometry.setIndex(triangles);
  const edge = [
    ...points.slice(0, steps + 1),
    ...points.filter((_, i) => i % (steps + 1) === steps).slice(1, -1),
    ...points.slice(-steps - 1).reverse(),
    ...points
      .filter((_, i) => i % (steps + 1) === 0)
      .slice(1, -1)
      .reverse(),
  ];
  return {
    geometry,
    outline: new T.BufferGeometry().setFromPoints(edge),
    anchor: points[points.length - 1 - steps / 2],
  };
}

export function sectorPicker(host: HTMLElement, scene: T.Scene) {
  const fill = new T.MeshBasicMaterial({
    color: 0x6ccaff,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.67,
    depthTest: false,
    depthWrite: false,
  });
  fill.forceSinglePass = true;
  const stroke = new T.LineBasicMaterial({
    color: 0xd3f2ff,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  const blocks = Array.from({ length: SECTORS }, (_, i) => {
    const { geometry, outline, anchor } = surface(i);
    const mesh = new T.Mesh(geometry, fill);
    mesh.renderOrder = 10;
    const border = new T.LineLoop(outline, stroke);
    border.renderOrder = 11;
    mesh.add(border);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, anchor };
  });
  const surfaces: T.Object3D[] = blocks.map((b) => b.mesh);
  const label = document.createElement("span");
  label.className = "sector-label";
  label.hidden = true;
  host.append(label);
  const position = new T.Vector3();
  let current = -1;
  function hit(ray: T.Raycaster) {
    const first = ray.intersectObjects(surfaces, false)[0];
    return first ? surfaces.indexOf(first.object) : -1;
  }
  function highlight(index: number, camera: T.Camera) {
    if (index !== current) {
      if (current >= 0) surfaces[current].visible = false;
      current = index;
      label.hidden = current < 0;
      host.classList.toggle("over-sector", current >= 0);
      if (current >= 0) {
        surfaces[current].visible = true;
        label.textContent = "Сектор " + pad(current + 1);
      }
    }
    if (current < 0) return;
    position.copy(blocks[current].anchor).project(camera);
    label.style.left = `clamp(50px, ${(position.x + 1) * 50}%, 100% - 50px)`;
    label.style.top = `clamp(32px, ${(1 - position.y) * 50}%, 100%)`;
  }
  return { hit, highlight };
}
