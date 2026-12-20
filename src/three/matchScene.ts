import { contour } from "./people";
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

  const torso = contour(
    [
      [-0.282, 0.172, 0.109],
      [-0.25, 0.18, 0.117],
      [-0.176, 0.166, 0.113],
      [-0.065, 0.17, 0.108],
      [0.087, 0.209, 0.138],
      [0.18, 0.221, 0.128],
      [0.23, 0.191, 0.112],
      [0.276, 0.086, 0.076],
    ],
    14,
  );
  const hips = new T.SphereGeometry(1, 10, 6).scale(0.19, 0.126, 0.114);
  const headShape = contour(
    [
      [-0.122, 0.045, 0.053, 0.053],
      [-0.087, 0.076, 0.079, 0.032],
      [-0.012, 0.092, 0.107, 0.014],
      [0.068, 0.092, 0.11],
      [0.118, 0.065, 0.075],
    ],
    12,
  );
  const calf = contour(
    [
      [-0.361, 0.041, 0.045],
      [-0.29, 0.041, 0.041],
      [-0.138, 0.058, 0.066, -0.01],
      [-0.047, 0.054, 0.056],
    ],
    10,
  );
  const boot = contour(
    [
      [-0.071, 0.058, 0.135, 0.058],
      [-0.031, 0.061, 0.142, 0.061],
      [0.002, 0.058, 0.12, 0.053],
      [0.048, 0.048, 0.071, 0.001],
    ],
    10,
  );
  const limb = new T.CylinderGeometry(1, 0.77, 1, 10);
  const round = new T.SphereGeometry(1, 9, 6);
  const detail = new T.BoxGeometry();
  const accents = [cloth("#171d22"), white];
  const bootColors = [shoes, cloth("#eb6333"), white, cloth("#b5d538")];
  const fabric = cloth("#ffffff");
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
      colors: T.Color[];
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
    // All opaque fabrics, skin and accessories share one draw per geometry.
    const material = m instanceof T.MeshStandardMaterial ? fabric : m;
    const key = g.id + ":" + material.uuid;
    if (!batches.has(key))
      batches.set(key, { geometry: g, material, nodes: [], colors: [] });
    batches.get(key)!.colors.push((m as T.MeshStandardMaterial).color);
    batches.get(key)!.nodes.push(mesh);
    return mesh;
  }
  const models = game.players.map((p, i) => {
    const root = new T.Group();
    const frame = new T.Group();
    root.add(frame);
    root.scale.set(0.95 + 0.025 * (i % 5), 0.96 + 0.015 * (i % 6), 1);
    const jersey = jerseys[p.role === 0 ? p.team + 2 : p.team];
    const skin = skins[(i * 13 + Math.floor(i / 3)) % skins.length];
    body(frame, torso, jersey, 0, 1.216, 0);
    body(frame, hips, shorts[p.team], 0, 0.917, 0);

    const trim = accents[p.team];
    body(frame, limb, trim, 0, 1.476, 0, 0.098, 0.032, 0.089);
    body(frame, limb, skin, 0, 1.53, 0, 0.059, 0.117, 0.059);
    const head = new T.Group();
    head.position.set(0, 1.655, 0.018);
    frame.add(head);
    const cut = hair[(i * 7) % hair.length];
    body(head, headShape, skin, 0, 0, 0);
    body(
      head,
      round,
      cut,
      0,
      0.073,
      -0.009,
      0.101,
      0.061 + (i % 3) * 0.013,
      0.119,
    );
    body(head, round, cut, 0, 0.016, -0.061, 0.092, 0.093, 0.056);
    body(head, round, skin, 0, -0.02, 0.12, 0.014, 0.02, 0.016);
    body(head, round, cut, 0, -0.074, 0.113, 0.023, 0.004, 0.004);
    for (const side of [-1, 1]) {
      body(head, round, skin, side * 0.092, -0.014, 0.004, 0.016, 0.027, 0.018);
      body(head, round, shoes, side * 0.036, 0.011, 0.112, 0.011, 0.005, 0.005);
      body(head, round, cut, side * 0.038, 0.031, 0.105, 0.018, 0.004, 0.005);
      body(
        frame,
        detail,
        trim,
        side * 0.187,
        1.242,
        0,
        0.017,
        0.345,
        0.063,
      ).rotation.z = -side * 0.122;
      body(
        frame,
        round,
        trim,
        side * 0.15,
        1.452,
        0,
        0.078,
        0.014,
        0.039,
      ).rotation.z = -side * 0.3;
    }
    body(frame, round, trim, -0.092, 1.375, 0.115, 0.024, 0.032, 0.009);
    body(frame, detail, trim, 0.093, 1.38, 0.116, 0.051, 0.009, 0.008);
    const plate = new T.PlaneGeometry(0.19, 0.22);
    const uv = plate.attributes.uv;
    for (let j = 0; j < uv.count; j++)
      uv.setXY(
        j,
        (uv.getX(j) + (p.role % 4)) / 4,
        (uv.getY(j) + 3 - Math.floor(p.role / 4)) / 4,
      );
    body(frame, plate, numbers[p.team], 0, 1.26, -0.14).rotation.y = Math.PI;
    const joints = [-1, 1].map((side) => {
      const arm = new T.Group();
      arm.position.set(0.208 * side, 1.407, 0);
      arm.rotation.z = side * 0.23;
      frame.add(arm);

      body(arm, round, jersey, 0, -0.039, 0, 0.081, 0.107, 0.082);
      body(arm, limb, jersey, 0, -0.079, 0, 0.079, 0.155, 0.078);
      body(arm, limb, trim, 0, -0.155, 0, 0.066, 0.026, 0.066);
      body(arm, limb, skin, 0, -0.211, 0, 0.057, 0.141, 0.055);
      const elbow = new T.Group();
      elbow.position.set(0, -0.268, 0);
      arm.add(elbow);
      body(elbow, round, skin, 0, 0, 0, 0.049, 0.055, 0.049);
      body(elbow, limb, skin, 0, -0.109, 0, 0.052, 0.223, 0.046);
      body(
        elbow,
        round,
        p.role === 0 ? white : skin,
        0,
        -0.254,
        0.008,
        0.039,
        0.067,
        p.role === 0 ? 0.073 : 0.045,
      );
      if (!p.role) body(elbow, limb, shoes, 0, -0.202, 0, 0.044, 0.048, 0.048);
      const leg = new T.Group();
      leg.position.set(0.109 * side, 0.94, 0);
      frame.add(leg);
      body(leg, limb, shorts[p.team], 0, -0.157, 0, 0.089, 0.32, 0.085);
      body(leg, limb, trim, 0, -0.302, 0, 0.075, 0.024, 0.072);
      body(leg, round, skin, 0, -0.374, 0, 0.063, 0.125, 0.065);
      const knee = new T.Group();
      knee.position.set(0, -0.428, 0);
      leg.add(knee);

      body(knee, calf, jersey, 0, 0, 0);
      body(knee, limb, trim, 0, -0.077, 0, 0.061, 0.028, 0.062);
      const foot = new T.Group();
      foot.position.set(0, -0.362, 0);
      knee.add(foot);
      body(foot, boot, bootColors[(i + 2) % 4], 0, 0, 0);
      body(foot, round, shoes, 0, -0.068, 0.056, 0.062, 0.013, 0.14);
      for (let j = 0; j < 3; j++)
        body(
          foot,
          detail,
          trim,
          0,
          0.032 - j * 0.01,
          0.066 + j * 0.018,
          0.068,
          0.008,
          0.009,
        );
      return { arm, elbow, leg, knee, foot };
    });
    return { root, frame, joints, head };
  });
  // Reuse the live pose buffers for a planar sunlight silhouette on the pitch.
  // One pass per shape, independent of the stadium's cached shadow map.
  const shade = new T.Group();
  const shadowMaterial = new T.MeshBasicMaterial({
    color: "#142219",
    transparent: true,
    opacity: 0.33,
    depthFunc: T.LessDepth,
    side: T.DoubleSide,
    forceSinglePass: true,
  });
  shadowMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      vec4 projected=instanceMatrix*vec4(transformed,1.);
      projected.xz+=projected.y*vec2(.75,-.375);
      projected.y=.019;
      vec4 mvPosition=modelViewMatrix*projected;
      gl_Position=projectionMatrix*mvPosition;
    `,
    );
  };
  group.add(shade);
  for (const batch of batches.values()) {
    batch.mesh = new T.InstancedMesh(
      batch.geometry,
      batch.material,
      batch.nodes.length,
    );
    if (batch.material === fabric)
      batch.colors.forEach((color, i) => batch.mesh!.setColorAt(i, color));
    batch.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.mesh.frustumCulled = false;
    group.add(batch.mesh);
    if (batch.material === fabric) {
      const silhouette = new T.InstancedMesh(
        batch.geometry,
        shadowMaterial,
        batch.nodes.length,
      );
      silhouette.instanceMatrix = batch.mesh.instanceMatrix;
      silhouette.frustumCulled = false;
      shade.add(silhouette);
    }
  }
  // Dark panels at the twelve vertices of an icosahedron.
  const sphere = new T.IcosahedronGeometry(ballRadius, 8);
  const corners = new T.IcosahedronGeometry(1).attributes.position;
  const colors = new Float32Array(sphere.attributes.position.count * 3);
  const v = new T.Vector3(),
    centre = new T.Vector3();
  for (let i = 0; i < sphere.attributes.position.count; i += 3) {
    centre.set(0, 0, 0);
    for (let j = 0; j < 3; j++)
      centre.add(v.fromBufferAttribute(sphere.attributes.position, i + j));
    centre.normalize();
    let closest = 0;
    for (let k = 0; k < corners.count; k++)
      closest = Math.max(
        closest,
        centre.dot(v.fromBufferAttribute(corners, k)),
      );
    colors.fill(closest > 0.938 ? 0.021 : 0.986, 3 * i, 3 * i + 9);
  }
  sphere.setAttribute("color", new T.BufferAttribute(colors, 3));
  const ball = new T.Mesh(
    sphere,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 }),
  );
  group.add(ball);

  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 64;
  const ctx = stamp.getContext("2d")!;
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  gradient.addColorStop(0, "rgba(13,18,12,.84)");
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
        { root, frame, joints, head } = models[i];
      root.position.set(p.x, 0.013, p.z);
      root.rotation.y = p.facing;
      const swing = Math.sin(p.stride),
        intensity = Math.min(1, p.speed / 4.7);
      const kick = Math.sin((Math.PI * p.kick) / 0.38);

      const ready =
        p.role === 0 ? Math.max(0, 1 - Math.abs(game.ball.x - p.x) / 22) : 0;
      const lean = 0.12 * intensity + 0.14 * ready;
      frame.rotation.set(
        lean,
        0.115 * swing * intensity + kick * 0.23,
        0.035 * swing * intensity,
      );
      frame.position.z = -0.92 * lean;
      head.rotation.x = -lean * 0.76 + 0.046 * Math.sin(game.time * 2.5 + i);
      const track = Math.atan2(game.ball.x - p.x, game.ball.z - p.z) - p.facing;
      head.rotation.y = 0.48 * Math.sin(track);
      let extension = 0;
      joints.forEach(({ arm, elbow, leg, knee, foot }, side) => {
        const sign = side ? 1 : -1;
        const motion = sign * swing * intensity;
        const back = Math.max(0, sign * Math.cos(p.stride)) * intensity;
        arm.rotation.x = -motion * 0.83 - kick * 0.29 + 0.22 * intensity;
        arm.rotation.z =
          sign * (0.16 + 0.17 * intensity + ready * 0.62 + 0.23 * kick);
        elbow.rotation.x =
          -0.25 - 1.02 * intensity - 0.5 * ready + 0.15 * motion;
        leg.rotation.x =
          motion * 0.64 -
          back * 0.26 -
          (side ? kick * 1.13 : 0) -
          lean -
          0.29 * ready;
        leg.rotation.z = sign * ready * 0.17;
        knee.rotation.x =
          0.09 + back * 1.1 + 0.53 * ready + (side ? kick * 0.34 : 0);
        const thigh = leg.rotation.x + lean,
          shin = thigh + knee.rotation.x;
        foot.rotation.x = -shin * 0.75 + back * 0.56;
        extension = Math.max(
          extension,
          0.428 * Math.cos(thigh) + 0.362 * Math.cos(shin),
        );
      });
      frame.position.y =
        extension -
        0.859 +
        0.94 * (1 - Math.cos(lean)) +
        0.008 * Math.sin(game.time * 2.5 + i);
      dummy.position.set(p.x + 0.07, 0.022, p.z + 0.14);
      dummy.scale.set(1.19, 1, 0.86);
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
  return { group, tick, game, shade };
}
