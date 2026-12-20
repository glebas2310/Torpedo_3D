import * as T from "three";
import { spectatorGeometry } from "./people";
import { bySection, type Seat } from "../domain/seats";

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

const gesture = `
  float seed=fract(dot(instanceMatrix[3].xyz,vec3(.721,.341,.257)));
  float beat=crowdTime*(.78+.37*seed)+seed*73.;
  float cycle=mod(beat,14.);
  float clap=smoothstep(0.,.48,cycle)*(1.-smoothstep(2.6,3.1,cycle));
  float talk=smoothstep(4.,5.,cycle)*(1.-smoothstep(7.,8.,cycle));
  float wave=smoothstep(9.,9.6,cycle)*(1.-smoothstep(10.6,11.4,cycle));
  float side=seed>.5?1.:-1.;
  if(joint==1.){
    float yaw=.12*sin(beat*.72)+side*talk*1.13;
    vec3 p=transformed-vec3(0,.63,.012);
    float nod=.053*sin(beat*3.6)*talk+.025*sin(beat);
    p.yz=mat2(cos(nod),sin(nod),-sin(nod),cos(nod))*p.yz;
    mat2 turn=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
    p.xz=turn*p.xz;
    transformed=p+vec3(0,.63,.012);
  } else if(joint==2. || joint==3.){
    float hand=joint==2.?-1.:1.;
    float lift=hand==side?wave:0.;
    vec3 pivot=vec3(hand*.194,.231,.068);
    vec3 p=transformed-pivot;
    float yaw=-hand*mix(.18+.12*sin(beat*.4)+talk*.21,.56+.19*cos(beat*18.),clap);
    float bend=.09+.83*clap+lift*(1.65+.22*sin(beat*7.))+talk*(.61+.23*sin(beat*6.+hand));
    // Rotate inwards first so the palms meet in front of the chest.
    p.xz=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw))*p.xz;
    p.yz=mat2(cos(bend),-sin(bend),sin(bend),cos(bend))*p.yz;
    p.x-=hand*clap*.021;
    transformed=p+pivot;
  }
  transformed.z+=max(position.y-.14,0.)*(.037*sin(beat*.6)+.075*talk);
`;
export function createCrowd() {
  const group = new T.Group();
  group.name = "Зрители";
  const fade = { value: 0 };
  const time = { value: 0 };
  function materialFor(animated: boolean) {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
    });
    // Opaque coverage fade keeps correct depth at every seat without transparent sorting.
    material.onBeforeCompile = (shader) => {
      shader.uniforms.crowdFade = fade;
      if (animated) {
        shader.uniforms.crowdTime = time;
        shader.vertexShader =
          "attribute float joint; uniform float crowdTime;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n" + gesture,
          );
      }
      shader.vertexShader = shader.vertexShader.replace(
        "#include <color_vertex>",
        `
      // The fourth channel marks cloth, skin and hair; it is not opacity.
      vec3 surfaceColor = color.rgb;
      if (color.a > .75) surfaceColor *= instanceColor;
      else if (color.a > .1) {
        vec3 anchor = instanceMatrix[3].xyz;
        float shade = fract(dot(anchor, vec3(.239,.537,.371)));
        if(color.a>.4) surfaceColor*=mix(.39,1.18,sqrt(shade));
        else{
          float h=fract(dot(anchor,vec3(.52,.689,.176)));
          surfaceColor*=mix(.16,2.1,h*h);
          if(h>.86)surfaceColor=mix(surfaceColor,vec3(.38,.35,.31),(h-.86)*6.);
        }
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
    material.customProgramCacheKey = () => (animated ? "gesture" : "still");
    return material;
  }
  const far = materialFor(false),
    near = materialFor(true);
  const geometries = [
    spectatorGeometry(0),
    spectatorGeometry(1),
    ...Array.from({ length: 6 }, (_, i) => spectatorGeometry(2, i)),
  ];
  const dummy = new T.Object3D();

  const tint = new T.Color();
  const clusters = [...bySection.values()].flatMap((places) => {
    const partitions: Seat[][] = [[], [], [], []];
    for (const place of places)
      partitions[(place.row > 9 ? 2 : 0) + (place.number > 19 ? 1 : 0)].push(
        place,
      );
    return partitions.filter((part) => part.length);
  });

  // Keep the far stand in opaque, frustum-culled clusters. Nearby variants share
  // a small pool instead of allocating a copy of every style for every seat.
  function instances(
    geometry: T.BufferGeometry,
    count: number,
    animated: boolean,
  ) {
    const mesh = new T.InstancedMesh(geometry, animated ? near : far, count);
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  }
  const batches = clusters.map((places) => ({
    places,
    centre: places[Math.floor(places.length / 2)],
    far: instances(geometries[0], places.length, false),
    near: instances(geometries[1], places.length, true),
    local: false,
  }));
  const close = geometries.slice(2).map((g) => instances(g, 512, true));
  const lastCamera = new T.Vector3(Infinity, 0, 0);
  let lastSeat: string | undefined;
  let dirty = true;
  let mode: CrowdMode = "booked";
  let booked: ReadonlySet<string> = new Set();
  let population: Exclude<CrowdMode, "empty"> = "booked";

  function appearance(place: Seat) {
    const key =
      Math.imul(
        place.sector * 619 + place.row * 109 + place.number,
        2654435761,
      ) >>> 0;
    const hash = Math.imul(key ^ (key >>> 15), 0x85ebca6b) >>> 0;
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

  function finish(mesh: T.InstancedMesh) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.boundingSphere!.radius += 0.25;
  }
  function distribute(camera: T.Camera, seatId?: string) {
    if (
      !dirty &&
      seatId === lastSeat &&
      lastCamera.distanceToSquared(camera.position) < 0.45
    )
      return;
    lastCamera.copy(camera.position);
    lastSeat = seatId;
    for (const mesh of close) mesh.count = 0;
    const distance = (s: Seat) =>
      (s.x - lastCamera.x) ** 2 +
      (s.y - lastCamera.y) ** 2 +
      (s.z - lastCamera.z) ** 2;
    for (const b of batches) {
      const local = distance(b.centre) < 33 ** 2;
      if (!dirty && !local && !b.local) continue;
      b.local = local;
      b.near.count = b.far.count = 0;
      for (const seat of b.places) {
        if (
          seat.id === seatId ||
          (population === "booked" && !booked.has(seat.id))
        )
          continue;
        const d = local ? distance(seat) : Infinity;
        const style =
          ((Math.imul(
            seat.sector * 607 + seat.row * 59 + seat.number,
            0x85ebca6b,
          ) >>>
            16) ^
            seat.number) %
          close.length;
        const mesh =
          d < 5.25 ** 2 ? close[style] : d < 16 ** 2 ? b.near : b.far;
        appearance(seat);
        mesh.setMatrixAt(mesh.count, dummy.matrix);
        mesh.setColorAt(mesh.count++, tint);
      }
      finish(b.near);
      finish(b.far);
    }
    close.forEach(finish);
    dirty = false;
  }
  function set(next: CrowdMode, reservations: ReadonlySet<string>) {
    dirty ||= population === "booked" && booked !== reservations;
    booked = reservations;
    mode = next;
  }
  function tick(dt: number, playing: boolean) {
    if (playing) time.value = (time.value + dt) % 86400;
    const changing = mode !== "empty" && mode !== population;
    const target = Number(mode !== "empty" && !changing);
    const step = dt * 5.7;
    fade.value += T.MathUtils.clamp(target - fade.value, -step, step);
    if (changing && fade.value === 0) {
      population = mode as Exclude<CrowdMode, "empty">;
      dirty = true;

      return true;
    }
    return fade.value !== target;
  }
  function prepare(camera: T.Camera, seatId?: string) {
    group.visible = fade.value > 0;
    if (!group.visible) return;
    distribute(camera, seatId);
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
      dirty = true;
    }
    fade.value = Number(preview !== "empty");
    prepare(camera, seatId);
    try {
      render();
    } finally {
      fade.value = oldOpacity;
      if (population !== oldPopulation) {
        population = oldPopulation;
        dirty = true;
      }
    }
  }
  return { group, set, tick, prepare, snapshot };
}
