import * as T from "three";
import { horizon } from "./horizon";
import { chairGeometry } from "./chair";
import { createCrowd, type CrowdMode } from "./crowd";
import { buildMatch } from "./matchScene";
import { buildVenue } from "./venue";
import { CameraRig, aim, eye } from "./camera";
import { sectorPicker } from "./sectors";
import { bySection, type Seat } from "../domain/seats";

export function mount(
  host: HTMLElement,
  onPick: (s: Seat) => void,
  onSection: (number: number) => void,
  onMatch: (time: number, score: readonly number[]) => void,
) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", "Интерактивная трёхмерная модель стадиона");
  host.append(canvas);
  const scene = new T.Scene();
  const { group: venue, scoreboard } = buildVenue();
  scene.add(venue);
  const crowd = createCrowd();
  const match = buildMatch();
  scene.add(crowd.group, match.group);
  let playing = true;
  let lastFrame: number | undefined;
  let displayedSecond = -1;
  let displayedGoals = -1;
  const measure =
    import.meta.env.DEV && new URLSearchParams(location.search).has("perf");
  const frameTimes: number[] = [];
  let lastReport = 0;
  const terrain = new T.Mesh(
    new T.CircleGeometry(850, 64),
    new T.MeshStandardMaterial({ color: "#6a7961", roughness: 1 }),
  );
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = -2;

  const environment = horizon();
  environment.group.add(terrain);
  scene.add(environment.group);
  const sky = new T.HemisphereLight(0xe0edff, 0x978c80, 1.58);
  const sun = new T.DirectionalLight(0xffebcf, 2.55);
  sun.position.set(-90, 120, 45);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -122,
    right: 122,
    top: 115,
    bottom: -115,
    far: 340,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.055;
  sun.shadow.bias = -0.00015;
  scene.add(sky, sun);
  const fill = new T.DirectionalLight(0xbedaff, 1);
  fill.position.set(80, 35, -40);
  scene.add(fill);
  const lights = new T.Group();
  for (const x of [-71.4, 71.4])
    for (const z of [-64.4, 64.4]) {
      const light = new T.PointLight(0xfff4de, 10500, 185, 2);
      light.position.set(x, 35, z);
      lights.add(light);
    }
  scene.add(lights);
  lights.visible = false;
  const geom = chairGeometry();
  const farChair = chairGeometry(false);
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.38,
    vertexColors: true,
  });
  const dummy = new T.Object3D();
  const chairBatches = [...bySection.values()].map((places) => {
    const mesh = new T.InstancedMesh(geom, material, places.length);
    places.forEach((seat, i) => {
      dummy.position.set(seat.x, seat.y, seat.z);
      dummy.rotation.y = Math.atan2(-seat.nx, -seat.nz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return { places, mesh, anchor: mesh.boundingSphere!.center };
  });
  function chairLod(camera: T.Camera) {
    for (const { mesh, anchor } of chairBatches)
      mesh.geometry =
        camera.position.distanceToSquared(anchor) < 22 * 22 ? geom : farChair;
  }
  let pending = false;
  function invalidate() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }
  const rig = new CameraRig(canvas, invalidate);
  const picker = sectorPicker(host, scene);
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  let hover = false;
  let hoverDirty = false;
  const canHighlight = () =>
    rig.controls.enabled && (rig.mode === "overview" || rig.mode === "bird");
  function setPointer(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    pointer.set(
      (2 * (e.clientX - r.left)) / r.width - 1,
      1 - (2 * (e.clientY - r.top)) / r.height,
    );
  }
  function clearHover() {
    if (!hover) return;
    hover = false;
    hoverDirty = true;
    invalidate();
  }
  rig.controls.addEventListener("change", clearHover);
  let seated = false,
    dusk = false;
  function atmosphere() {
    seated = rig.groundView;
    environment.group.visible = seated;
    environment.light(dusk);
    host.classList.toggle("seated", seated);
    scene.fog = seated
      ? new T.FogExp2(dusk ? "#5a6675" : "#b2c7c6", 0.00185)
      : null;
  }
  function draw(now: number) {
    pending = false;
    host.classList.toggle("in-sector", rig.mode === "sector");
    if (seated !== rig.groundView) atmosphere();
    const elapsed = lastFrame === undefined ? 0 : (now - lastFrame) / 1000;
    const dt = Math.min(0.05, elapsed);
    lastFrame = now;
    const moving = rig.tick();
    const fading = crowd.tick(dt, playing);
    crowd.prepare(rig.camera, rig.mode === "seat" ? rig.seat?.id : undefined);
    chairLod(rig.camera);
    if (playing) {
      match.tick(dt);
      const second = Math.floor(match.game.time);
      const goals = match.game.score[0] + match.game.score[1];
      if (second !== displayedSecond || goals !== displayedGoals) {
        displayedSecond = second;
        displayedGoals = goals;
        scoreboard.update(second, match.game.score);
        onMatch(second, match.game.score);
      }
    }
    rig.trackBall(match.game.ball, dt, playing);
    if (hover && !canHighlight()) clearHover();
    if (hoverDirty) {
      hoverDirty = false;
      if (hover) {
        rig.camera.updateMatrixWorld();
        ray.setFromCamera(pointer, rig.camera);
      }
      picker.highlight(hover ? picker.hit(ray) : -1, rig.camera);
    }
    renderer.render(scene, rig.camera);
    if (measure && elapsed > 0 && document.visibilityState === "visible") {
      frameTimes.push(elapsed * 1000);
      if (frameTimes.length >= 100 && now - lastReport > 2500) {
        const sorted = frameTimes.sort((a, b) => a - b);
        console.info(
          "TORPEDO performance",
          JSON.stringify({
            mode: rig.mode,
            medianMs:
              Math.round(sorted[Math.floor(sorted.length * 0.5)] * 10) / 10,
            p95Ms:
              Math.round(sorted[Math.ceil(sorted.length * 0.95) - 1] * 10) / 10,
            triangles: renderer.info.render.triangles,
            calls: renderer.info.render.calls,
          }),
        );
        frameTimes.length = 0;
        lastReport = now;
      }
    }
    if (moving || fading || playing) invalidate();
    else lastFrame = undefined;
  }
  const resize = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    rig.camera.aspect = w / h;
    rig.camera.updateProjectionMatrix();
    if (rig.mode === "overview" || rig.mode === "bird" || rig.mode === "board")
      rig.goto(rig.mode, undefined, true);
    invalidate();
  });
  resize.observe(host);
  const palette = {
    free: new T.Color("#3cb57c"),
    occupied: new T.Color("#b44a45"),
    blocked: new T.Color("#697474"),
    selected: new T.Color("#fff247"),
    lower: new T.Color("#f8bf12"),
    orange: new T.Color("#ef7314"),
    upper: new T.Color("#ce211f"),
    dim: new T.Color("#53605c"),
  };
  let pickSection: number | null = null;
  function colors(
    section: number | null,
    chosen: Set<string>,
    booked: Set<string>,
  ) {
    pickSection = section;
    const tone = new T.Color();
    for (const { places, mesh } of chairBatches) {
      places.forEach((s, i) => {
        const c = chosen.has(s.id)
          ? palette.selected
          : section === null
            ? s.row <= 4
              ? palette.lower
              : s.row <= 9
                ? palette.orange
                : palette.upper
            : s.sector !== section
              ? palette.dim
              : palette[booked.has(s.id) ? "occupied" : s.status];
        const shade =
          section === null && !chosen.has(s.id)
            ? 0.91 + (Math.imul(i + 1, 43) & 15) / 100
            : 1;
        mesh.setColorAt(i, tone.copy(c).multiplyScalar(shade));
      });
      mesh.instanceColor!.needsUpdate = true;
    }
    invalidate();
  }
  colors(null, new Set(), new Set());
  let down: { x: number; y: number } | null = null;
  canvas.addEventListener("pointermove", (e) => {
    if (down && Math.hypot(down.x - e.clientX, down.y - e.clientY) > 4)
      down = null;
    if (e.buttons || e.pointerType === "touch" || !canHighlight()) return;
    setPointer(e);
    hover = hoverDirty = true;
    invalidate();
  });
  canvas.addEventListener("pointerleave", clearHover);
  canvas.addEventListener("pointerdown", (e) => {
    clearHover();
    down =
      e.isPrimary && e.button === 0 && rig.controls.enabled
        ? { x: e.clientX, y: e.clientY }
        : null;
  });
  canvas.addEventListener("pointercancel", () => {
    down = null;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (
      !down ||
      !rig.controls.enabled ||
      Math.hypot(down.x - e.clientX, down.y - e.clientY) > 4
    ) {
      down = null;
      return;
    }
    down = null;
    setPointer(e);
    rig.camera.updateMatrixWorld();
    ray.setFromCamera(pointer, rig.camera);
    if (canHighlight()) {
      const block = picker.hit(ray);
      if (block >= 0) onSection(block + 1);
    } else if (pickSection !== null) {
      const { mesh, places } = chairBatches[pickSection - 1];
      const hit = ray.intersectObject(mesh, false)[0];
      if (hit?.instanceId !== undefined) onPick(places[hit.instanceId]);
    }
  });
  function lighting(evening: boolean) {
    dusk = evening;
    scoreboard.lighting(dusk);
    match.shade.visible = !dusk;
    atmosphere();
    const lamp = venue.getObjectByName("Floodlight lenses") as T.InstancedMesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >;
    lamp.material.emissiveIntensity = evening ? 2 : 0.24;
    venue.getObjectByName("Floodlight glow")!.visible = evening;
    lights.visible = evening;
    sky.intensity = evening ? 0.51 : 1.58;
    sun.intensity = evening ? 0.32 : 2.55;
    fill.intensity = evening ? 0.65 : 1;
    host.classList.toggle("evening", evening);
    invalidate();
  }
  // Render comparison images from independent seated cameras without moving the live camera.
  function thumbnail(s: Seat, audience?: CrowdMode) {
    const cam = new T.PerspectiveCamera(72, 1.8, 0.09, 1800);
    cam.position.copy(eye(s));
    aim(cam, s.yaw, s.pitch);
    const w = 360,
      h = 200,
      target = new T.WebGLRenderTarget(w, h);
    target.texture.colorSpace = T.SRGBColorSpace;
    const oldBackground = scene.background,
      oldTerrain = environment.group.visible;
    scene.background = new T.Color(dusk ? "#5a6675" : "#b2c7c6");
    environment.group.visible = true;
    try {
      renderer.setRenderTarget(target);
      chairLod(cam);
      crowd.snapshot(cam, s.id, () => renderer.render(scene, cam), audience);
      const pixels = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
      const out = document.createElement("canvas");
      out.width = w;
      out.height = h;
      const ctx = out.getContext("2d")!,
        frame = ctx.createImageData(w, h);
      for (let y = 0; y < h; y++)
        frame.data.set(
          pixels.subarray((h - y - 1) * w * 4, (h - y) * w * 4),
          y * w * 4,
        );
      ctx.putImageData(frame, 0, 0);
      return out;
    } finally {
      scene.background = oldBackground;
      environment.group.visible = oldTerrain;
      renderer.setRenderTarget(null);
      target.dispose();
      invalidate();
    }
  }
  rig.goto("overview", undefined, true);
  function setCrowd(mode: CrowdMode, booked: ReadonlySet<string>) {
    crowd.set(mode, booked);
    invalidate();
  }
  function playMatch(play: boolean) {
    playing = play;
    invalidate();
  }
  return { rig, colors, lighting, thumbnail, setCrowd, playMatch };
}
export type Viewer = ReturnType<typeof mount>;
