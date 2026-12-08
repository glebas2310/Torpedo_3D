import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { byId, bySection, type Seat } from "../domain/seats";

export type CrowdMode = "booked" | "full" | "empty";
const clothing = [
  "#263957",
  "#385144",
  "#e9e6da",
  "#2b2926",
  "#78452f",
  "#777981",
  "#a83539",
  "#56637e",
  "#bda776",
  "#754e67",
  "#345b65",
];
const palette = clothing.map((color) => new T.Color(color));
const hiddenMatrix = new T.Matrix4().makeScale(0, 0, 0);

function spectatorGeometry(detail: boolean) {
  const parts: T.BufferGeometry[] = [];
  function part(geometry: T.BufferGeometry, hex: string, tint: number) {
    const color = new T.Color(hex);
    const colors = new Float32Array(geometry.attributes.position.count * 4);
    for (let i = 0; i < colors.length; i += 4)
      colors.set([color.r, color.g, color.b, tint], i);
    geometry.setAttribute("color", new T.BufferAttribute(colors, 4));
    parts.push(geometry);
  }
  function oval(
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: string,
    tint = 0,
  ) {
    part(
      new T.SphereGeometry(1, detail ? 7 : 5, detail ? 4 : 3)
        .scale(sx, sy, sz)
        .translate(x, y, z),
      color,
      tint,
    );
  }
  oval(0, 0.35, -0.045, 0.236, 0.32, 0.141, "#f4f1eb", 1);
  oval(0, 0.785, -0.036, 0.099, 0.126, 0.098, "#cf9d7c", 0.5);
  if (detail) {
    oval(0, 0.725, 0.054, 0.063, 0.068, 0.024, "#d4a480", 0.5);
    oval(0, 0.855, -0.048, 0.102, 0.073, 0.103, "#4a3c31", 0.25);
    oval(0, 0.625, -0.04, 0.058, 0.069, 0.058, "#bc8c6f", 0.5);
    for (const side of [-1, 1]) {
      oval(side * 0.112, 0.074, 0.125, 0.087, 0.092, 0.236, "#424852");
      oval(side * 0.112, -0.175, 0.31, 0.073, 0.222, 0.072, "#39424d");
      oval(side * 0.112, -0.368, 0.356, 0.075, 0.044, 0.118, "#263039");
      oval(side * 0.185, 0.34, -0.027, 0.081, 0.219, 0.079, "#e7e8e2", 1);
      oval(side * 0.177, 0.188, 0.087, 0.065, 0.058, 0.138, "#edeee5", 1);
      oval(side * 0.156, 0.15, 0.213, 0.045, 0.035, 0.066, "#ca997a", 0.5);
    }
  }
  const result = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  return result;
}

export function createCrowd() {
  const group = new T.Group();
  group.name = "Зрители";
  const fade = { value: 0 };
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
  });
  // Opaque coverage fade keeps correct depth at every seat without transparent sorting.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.crowdFade = fade;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <color_vertex>",
      `
      // The fourth channel marks cloth, skin and hair; it is not opacity.
      vec3 surfaceColor = color.rgb;
      if (color.a > .75) surfaceColor *= instanceColor;
      else if (color.a > .1) {
        vec3 anchor = instanceMatrix[3].xyz;
        float shade = fract(dot(anchor, vec3(.239,.537,.371)));
        surfaceColor *= color.a > .4 ? mix(.53,1.14,shade) : mix(.36,1.65,shade);
      }
      vColor = vec4(surfaceColor, 1.0);
    `,
    );
    shader.fragmentShader =
      "uniform float crowdFade;\n" +
      shader.fragmentShader.replace(
        "#include <alphatest_fragment>",
        `
        if (crowdFade < 1.0 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) >= crowdFade) discard;
      `,
      );
  };
  const geometries = [spectatorGeometry(false), spectatorGeometry(true)];
  const dummy = new T.Object3D();
  const matrix = new T.Matrix4();
  const tint = new T.Color();
  const clusters = [...bySection.values()].flatMap((places) => {
    const partitions: Seat[][] = [[], [], [], []];
    for (const place of places)
      partitions[(place.row > 9 ? 2 : 0) + (place.number > 19 ? 1 : 0)].push(
        place,
      );
    return partitions.filter((part) => part.length);
  });
  const batches = clusters.map((places) => {
    const meshes = geometries.map((geometry) => {
      const mesh = new T.InstancedMesh(geometry, material, places.length);
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(mesh);
      return mesh;
    });
    const centre = places[Math.floor(places.length / 2)];
    return { places, meshes, centre, slots: new Map<string, number>() };
  });
  const batchOf = new Map(
    batches.flatMap((batch) =>
      batch.places.map((seat) => [seat.id, batch] as const),
    ),
  );
  let mode: CrowdMode = "booked";
  let booked: ReadonlySet<string> = new Set();
  let population: Exclude<CrowdMode, "empty"> = "booked";
  let populationDirty = false;
  let omitted: Seat | undefined;
  function appearance(place: Seat) {
    const hash =
      Math.imul(
        place.sector * 619 + place.row * 109 + place.number,
        2654435761,
      ) >>> 0;
    dummy.position.set(place.x, place.y, place.z);
    dummy.rotation.set(
      (((hash >>> 13) % 11) - 5) * 0.012,
      Math.atan2(-place.nx, -place.nz) + (((hash >>> 23) % 9) - 4) * 0.025,
      0,
      "YXZ",
    );
    dummy.scale.set(
      0.82 + (hash % 15) * 0.013,
      0.9 + ((hash >>> 8) % 21) * 0.014,
      0.9 + (hash % 10) * 0.016,
    );
    dummy.updateMatrix();
    tint
      .copy(palette[hash % palette.length])
      .multiplyScalar(0.87 + (hash % 18) / 100);
  }
  function populate() {
    for (const { places, meshes, slots } of batches) {
      slots.clear();
      let index = 0;
      for (const place of places) {
        if (population !== "full" && !booked.has(place.id)) continue;
        appearance(place);
        slots.set(place.id, index);
        for (const mesh of meshes) {
          mesh.setMatrixAt(index, dummy.matrix);
          mesh.setColorAt(index, tint);
        }
        index++;
      }
      for (const mesh of meshes) {
        mesh.count = index;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        if (index) mesh.computeBoundingSphere();
      }
    }
    const previous = omitted;
    omitted = undefined;
    exclude(previous);
  }
  function exclude(place?: Seat) {
    if (place === omitted) return;
    for (const seat of [omitted, place]) {
      if (!seat) continue;
      const batch = batchOf.get(seat.id)!;
      const slot = batch.slots.get(seat.id);
      if (slot === undefined) continue;
      appearance(seat);
      matrix.copy(seat === place ? hiddenMatrix : dummy.matrix);
      for (const mesh of batch.meshes) {
        mesh.setMatrixAt(slot, matrix);
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    omitted = place;
  }
  function set(next: CrowdMode, reservations: ReadonlySet<string>) {
    populationDirty ||= booked !== reservations;
    booked = reservations;
    mode = next;
    if (population === "booked" && populationDirty) {
      populate();
      populationDirty = false;
    }
  }
  function tick(dt: number) {
    const changing = mode !== "empty" && mode !== population;
    const target = Number(mode !== "empty" && !changing);
    const step = dt * 5.7;
    fade.value += T.MathUtils.clamp(target - fade.value, -step, step);
    if (changing && fade.value === 0) {
      population = mode as Exclude<CrowdMode, "empty">;
      populate();
      populationDirty = false;
      return true;
    }
    return fade.value !== target;
  }
  function prepare(camera: T.Camera, seatId?: string) {
    group.visible = fade.value > 0;
    if (!group.visible) return;
    exclude(seatId ? byId.get(seatId) : undefined);
    for (const { meshes, centre } of batches) {
      const distance = Math.hypot(
        camera.position.x - centre.x,
        camera.position.y - centre.y,
        camera.position.z - centre.z,
      );
      const close = distance < 16;
      meshes[0].visible = !close && meshes[0].count > 0;
      meshes[1].visible = close && meshes[1].count > 0;
    }
  }
  function snapshot(
    camera: T.Camera,
    seatId: string,
    render: () => void,
    preview = mode,
  ) {
    const oldPopulation = population;
    const oldOpacity = fade.value;
    if (preview !== "empty" && population !== preview) {
      population = preview;
      populate();
    }
    fade.value = Number(preview !== "empty");
    prepare(camera, seatId);
    try {
      render();
    } finally {
      fade.value = oldOpacity;
      if (population !== oldPopulation) {
        population = oldPopulation;
        populate();
      }
    }
  }
  return { group, set, tick, prepare, snapshot };
}
