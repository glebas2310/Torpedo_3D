import * as T from "three";
import { createFootball, ballRadius } from "../domain/football";

function numberAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = "bold 46px sans-serif";
  for (let i = 0; i < 11; i++)
    ctx.fillText(String(i + 1), (i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 32);
  return new T.CanvasTexture(canvas);
}

export function buildMatch() {
  const game = createFootball();
  const group = new T.Group();
  group.name = "Демонстрационный матч";
  const cloth = (color: string) =>
    new T.MeshStandardMaterial({ color, roughness: 0.86 });
  const jerseys = ["#ebede0", "#185ad8", "#f6ab26", "#54b951"].map(cloth);
  const shorts = ["#242a2e", "#183980"].map(cloth);
  const skins = ["#a66b44", "#cb956b", "#e4b48a", "#85543d"].map(cloth);
  const hair = ["#242221", "#594531", "#8e6b44"].map(cloth);
  const shoes = cloth("#1b2224");
  const white = cloth("#f3f2df");
  const torso = new T.CylinderGeometry(0.245, 0.171, 0.55, 8, 1).scale(
    1,
    1,
    0.63,
  );
  const hips = new T.SphereGeometry(1, 8, 5).scale(0.185, 0.149, 0.108);
  const limb = new T.CylinderGeometry(1, 0.77, 1, 6);
  const round = new T.SphereGeometry(1, 9, 6);
  const atlas = numberAtlas();
  const numbers = [
    new T.MeshBasicMaterial({
      map: atlas,
      color: "#15221e",
      transparent: true,
      alphaTest: 0.42,
    }),
    new T.MeshBasicMaterial({
      map: atlas,
      color: "#faf7ef",
      transparent: true,
      alphaTest: 0.42,
    }),
  ];
  const batches = new Map<
    string,
    {
      geometry: T.BufferGeometry;
      material: T.Material;
      nodes: T.Mesh[];
      mesh?: T.InstancedMesh;
    }
  >();
  function body(
    parent: T.Object3D,
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    const key = g.id + ":" + m.uuid;
    if (!batches.has(key))
      batches.set(key, { geometry: g, material: m, nodes: [] });
    batches.get(key)!.nodes.push(mesh);
    return mesh;
  }
  const models = game.players.map((p, i) => {
    const root = new T.Group();
    const frame = new T.Group();
    root.add(frame);
    const jersey = jerseys[p.role === 0 ? p.team + 2 : p.team];
    const skin = skins[(i * 13 + Math.floor(i / 3)) % skins.length];
    body(frame, torso, jersey, 0, 1.216, 0);
    body(frame, hips, shorts[p.team], 0, 0.917, 0);
    body(frame, limb, skin, 0, 1.53, 0, 0.054, 0.13, 0.054);
    body(frame, round, skin, 0, 1.655, 0.018, 0.102, 0.133, 0.104);
    body(
      frame,
      round,
      hair[i % hair.length],
      0,
      1.724,
      -0.007,
      0.104,
      0.074,
      0.104,
    );
    body(frame, round, skin, 0, 1.65, 0.118, 0.032, 0.028, 0.026);
    const plate = new T.PlaneGeometry(0.19, 0.22);
    const uv = plate.attributes.uv;
    for (let j = 0; j < uv.count; j++)
      uv.setXY(
        j,
        (uv.getX(j) + (p.role % 4)) / 4,
        (uv.getY(j) + 3 - Math.floor(p.role / 4)) / 4,
      );
    body(frame, plate, numbers[p.team], 0, 1.26, -0.147).rotation.y = Math.PI;
    const joints = [-1, 1].map((side) => {
      const arm = new T.Group();
      arm.position.set(0.228 * side, 1.407, 0);
      arm.rotation.z = side * 0.23;
      frame.add(arm);
      body(arm, round, jersey, 0, -0.06, 0, 0.088, 0.127, 0.087);
      body(arm, limb, skin, 0, -0.219, 0.029, 0.049, 0.26, 0.048).rotation.x =
        -0.18;
      body(
        arm,
        round,
        p.role === 0 ? white : skin,
        0,
        -0.365,
        0.06,
        0.054,
        0.072,
        0.051,
      );
      const leg = new T.Group();
      leg.position.set(0.109 * side, 0.94, 0);
      frame.add(leg);
      body(leg, limb, shorts[p.team], 0, -0.157, 0, 0.089, 0.32, 0.085);
      body(leg, round, skin, 0, -0.377, 0, 0.055, 0.116, 0.06);
      const knee = new T.Group();
      knee.position.set(0, -0.428, 0);
      leg.add(knee);
      body(knee, limb, jersey, 0, -0.158, 0, 0.047, 0.335, 0.048);
      body(knee, round, shoes, 0, -0.371, 0.055, 0.063, 0.049, 0.14);
      return { arm, leg, knee };
    });
    return { root, frame, joints };
  });
  for (const batch of batches.values()) {
    batch.mesh = new T.InstancedMesh(
      batch.geometry,
      batch.material,
      batch.nodes.length,
    );
    batch.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.mesh.frustumCulled = false;
    group.add(batch.mesh);
  }
  const sphere = new T.IcosahedronGeometry(ballRadius, 2);
  const colors = new Float32Array(sphere.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 9; i++) {
    const shade = (Math.imul(i + 11, 2654435761) >>> 0) % 29 < 6 ? 0.09 : 0.96;
    colors.fill(shade, i * 9, i * 9 + 9);
  }
  sphere.setAttribute("color", new T.BufferAttribute(colors, 3));
  const ball = new T.Mesh(
    sphere,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.46,
      emissive: "#706c58",
      emissiveIntensity: 0.14,
    }),
  );
  group.add(ball);

  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 64;
  const ctx = stamp.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  gradient.addColorStop(0, "rgba(13,18,12,.56)");
  gradient.addColorStop(1, "rgba(13,18,12,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadows = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(stamp),
      transparent: true,
      depthWrite: false,
    }),
    models.length + 1,
  );
  shadows.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shadows.frustumCulled = false;
  group.add(shadows);
  const dummy = new T.Object3D();
  function renderPose() {
    for (let i = 0; i < models.length; i++) {
      const p = game.players[i],
        { root, frame, joints } = models[i];
      root.position.set(p.x, 0.013, p.z);
      root.rotation.y = p.facing;
      const swing = Math.sin(p.stride),
        intensity = Math.min(1, p.speed / 4.7);
      const kick = Math.sin((Math.PI * p.kick) / 0.38);
      frame.rotation.x = 0.12 * intensity;
      frame.position.y =
        0.052 * intensity * Math.abs(swing) +
        0.011 * Math.sin(game.time * 2.5 + i);
      joints.forEach(({ arm, leg, knee }, side) => {
        const motion = (side ? 1 : -1) * swing * intensity;
        arm.rotation.x = -motion * 0.65 - kick * 0.26;
        leg.rotation.x = motion * 0.76 - (side ? kick * 1.42 : 0);
        knee.rotation.x =
          Math.max(0, -motion * 0.75) + (side ? kick * 0.52 : 0);
      });
      dummy.position.set(p.x + 0.18, 0.022, p.z + 0.14);
      dummy.scale.set(0.96, 1, 0.59);
      dummy.updateMatrix();
      shadows.setMatrixAt(i, dummy.matrix);
      root.updateMatrixWorld(true);
    }
    for (const { nodes, mesh } of batches.values()) {
      nodes.forEach((node, i) => mesh!.setMatrixAt(i, node.matrixWorld));
      mesh!.instanceMatrix.needsUpdate = true;
    }
    const b = game.ball;
    ball.position.set(b.x, b.y, b.z);
    ball.rotation.set(b.spin, Math.atan2(b.vx, b.vz), b.spin * 0.51);
    dummy.position.set(b.x, 0.024, b.z);
    dummy.scale.setScalar(0.42 + Math.min(0.3, b.y * 0.18));
    dummy.updateMatrix();
    shadows.setMatrixAt(models.length, dummy.matrix);
    shadows.instanceMatrix.needsUpdate = true;
  }
  let accumulated = 0;
  function tick(dt: number) {
    accumulated += dt;
    const interval = 1 / 60;
    while (accumulated >= interval) {
      game.update(interval);
      accumulated -= interval;
    }
    renderPose();
  }
  renderPose();
  return { group, tick, game };
}
