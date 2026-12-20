import * as T from "three";

// Painted once at startup. The near treeline has parallax, the sky stays at infinity.
export function horizon() {
  let state = 313;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const group = new T.Group();
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  for (let layer = 0; layer < 3; layer++) {
    for (let j = 0; j < 330; j++) {
      const x = (j * canvas.width) / 330;
      const h =
        90 +
        Math.sin(j * 0.17) * 14 +
        Math.cos(j * 0.06) * 32 +
        random() * 58 -
        layer * 29;
      const width = 14 + random() * 34;
      const hue = 80 + random() * 37;
      const light = 36 - layer * 6 + random() * 8;
      ctx.fillStyle = "hsl(" + hue + ",20%," + light + "%)";
      ctx.fillRect(x - width / 2, 256 - h + 35, width, Math.max(h, 30));
      for (let k = 0; k < 86; k++) {
        const a = random() * Math.PI * 2,
          r = Math.sqrt(random());
        const u = x + Math.cos(a) * width * r,
          v = 256 - h + 30 + Math.sin(a) * 34 * r;
        ctx.fillStyle =
          "hsl(" +
          hue +
          "," +
          (16 + layer * 7) +
          "%," +
          (light + random() * 8 - 5 * Math.sin(a) * r) +
          "%)";
        for (const delta of [0, u < 0 ? 4096 : -4096]) {
          ctx.beginPath();
          ctx.arc(u + delta, v, 1 + random() * 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.repeat.x = 2;
  const trees = new T.Mesh(
    new T.CylinderGeometry(183, 183, 41, 100, 1, true),
    new T.MeshBasicMaterial({ map, alphaTest: 0.39, side: T.BackSide }),
  );
  trees.position.y = 17;
  group.add(trees);
  const bytes = new Uint8Array(256 * 256);
  for (let i = 0; i < bytes.length; i++) bytes[i] = random() * 256;
  const noise = new T.DataTexture(bytes, 256, 256, T.RedFormat);
  noise.wrapT = noise.wrapS = T.RepeatWrapping;
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.needsUpdate = true;
  const dusk = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(900, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { dusk, noiseMap: { value: noise } },
      vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
      fragmentShader: `
      varying vec3 dir;
      uniform float dusk;
      uniform sampler2D noiseMap;
      void main(){
        vec3 d=normalize(dir);
        float h=max(0.,d.y);
        float f=pow(h,.54);
        vec3 sky=mix(vec3(.856,.894,.873),vec3(.086,.335,.696),min(1.,1.38*f));
        vec3 night=mix(vec3(.48,.325,.30),vec3(.012,.031,.096),min(1.,1.87*f));
        vec2 p=d.xz/(.1+h)*.016;
        float n=texture2D(noiseMap,p).r*.45+texture2D(noiseMap,2.08*p).r*.29+
          texture2D(noiseMap,4.16*p).r*.15+texture2D(noiseMap,9.04*p).r*.07+texture2D(noiseMap,17.6*p).r*.04;
        float cloud=smoothstep(.48,.83,n)*smoothstep(.01,.24,h);
        vec3 color=mix(sky,night,dusk);
        color=mix(color,mix(vec3(1.),vec3(.16,.17,.235),dusk),cloud*.76);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.renderOrder = 20;
  sky.frustumCulled = false;
  group.add(sky);
  group.visible = false;
  return {
    group,
    light(evening: boolean) {
      trees.material.color.set(evening ? "#4b5770" : "#e9efe6");
      dusk.value = Number(evening);
    },
  };
}
