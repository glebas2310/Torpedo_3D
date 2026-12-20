import * as T from "three";
import { STRAIGHT, ROWS, rowRadius, rowFloor } from "../domain/layout";
import type { VenueGeometry } from "./venueGeometry";

const x = -(STRAIGHT / 2 + rowRadius(ROWS) + 2.6);
const y = rowFloor(ROWS) + 5.4;

// South end. Scale estimated from the width of the aisle bays in the club photographs.
export function buildScoreboard(model: VenueGeometry) {
  const metal = "#536162";
  model.box([x, y, 0], [0.76, 7.45, 18.8], "#232e33");
  for (const z of [-7.95, -2.65, 2.65, 7.95]) {
    model.box([x - 0.2, (y + 3.6) / 2, z], [0.52, y + 3.6, 0.37], metal);
    model.beam([x - 0.4, 5, z], [x - 2.1, 0, z], 0.25, metal);
    model.box([x - 0.9, 0.2, z], [2.9, 0.75, 1.4], "#aca89f");
  }
  for (const level of [-3.66, 0, 3.66]) {
    model.box([x - 0.58, y + level, 0], [0.25, 0.2, 18.9], metal);
  }
  for (let i = -9; i <= 9; i += 1.5)
    model.box([x - 0.43, y, i], [0.12, 7.1, 0.08], metal);
  model.box([x, y + 3.79, 0], [1.1, 0.16, 19], "#a9afb1");
  model.box([x - 1.1, y - 3.85, 0], [1.6, 0.15, 19], metal);
  for (let z = -9; z <= 9; z += 1.5)
    model.beam([x - 1.84, y - 3.8, z], [x - 1.84, y - 2.8, z], 0.05, metal);
  for (const h of [2.8, 3.3])
    model.beam([x - 1.84, y - h, -9], [x - 1.84, y - h, 9], 0.05, metal);

  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 500;
  const ctx = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const screen = new T.Mesh(
    new T.PlaneGeometry(18.45, 7.15),
    new T.MeshBasicMaterial({ map, toneMapped: false, fog: false }),
  );
  screen.name = "Табло";
  screen.rotation.y = Math.PI / 2;
  screen.position.set(x + 0.415, y, 0);
  model.group.add(screen);

  // Low-resolution additive LED spill, with the same orientation and depth test as the screen.
  const glow = document.createElement("canvas");
  glow.width = 256;
  glow.height = 128;
  const g = glow.getContext("2d")!;
  const halo = new T.Mesh(
    new T.PlaneGeometry(23, 11.5),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(glow),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
    }),
  );
  halo.material.map!.colorSpace = T.SRGBColorSpace;
  halo.rotation.copy(screen.rotation);
  halo.position.set(x + 0.43, y, 0);
  model.group.add(halo);
  function lighting(dusk: boolean) {
    halo.visible = dusk;
    halo.material.opacity = 0.32;
    screen.material.color.setScalar(dusk ? 1.45 : 1);
  }
  function update(seconds: number, score: readonly number[]) {
    ctx.fillStyle = "#071321";
    ctx.fillRect(0, 0, 1280, 500);
    ctx.fillStyle = "#142237";
    ctx.fillRect(966, 0, 314, 500);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    function text(
      value: string,
      u: number,
      v: number,
      size: number,
      color = "#f2fbff",
      width = 900,
    ) {
      ctx.font = "bold " + size + "px Arial";
      ctx.fillStyle = ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.fillText(value, u, v, width);
      ctx.shadowBlur = 0;
    }
    text("ФУТБОЛ   •   ВЛАДИМИР", 483, 56, 49, "#ffcf81");
    text(score.join("–"), 483, 245, 189, "#caffdf", 385);
    for (const side of [0, 1]) {
      const u = side ? 796 : 170;
      ctx.save();
      ctx.translate(u, 230);
      ctx.fillStyle = side ? "#175be1" : "#151b23";
      ctx.strokeStyle = side ? "#83d0ff" : "#f9f9f9";
      ctx.lineWidth = 10;
      ctx.beginPath();
      if (!side) ctx.arc(0, 0, 99, 0, Math.PI * 2);
      else {
        ctx.moveTo(-90, -90);
        ctx.lineTo(90, -90);
        ctx.quadraticCurveTo(94, 60, 0, 108);
        ctx.quadraticCurveTo(-94, 60, -90, -90);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      text(side ? "Р" : "Т", 0, 8, 155);
      ctx.restore();
      text(side ? "РОДИНА" : "ТОРПЕДО", u, 408, 52, "#eff9ff", 315);
    }
    text("ВРЕМЯ", 1123, 108, 51, "#ffcf81");
    const clock = [Math.floor(seconds / 60), seconds % 60]
      .map((v) => String(v).padStart(2, "0"))
      .join(":");
    text(clock, 1123, 249, 94, "#fff1ad", 292);
    text(
      seconds < 2700 ? "1 ТАЙМ" : seconds < 5400 ? "2 ТАЙМ" : "МАТЧ",
      1123,
      392,
      43,
      "#ffcf81",
    );
    ctx.fillStyle = "#9bb2bf";
    ctx.fillRect(964, 24, 3, 452);
    ctx.fillStyle = "rgba(0,0,0,.27)";
    for (let v = 0; v < 500; v += 5) ctx.fillRect(0, v, 1280, 1);
    for (let u = 0; u < 1280; u += 5) ctx.fillRect(u, 0, 1, 500);
    map.needsUpdate = true;
    g.clearRect(0, 0, 256, 128);
    g.filter = "blur(9px)";
    g.drawImage(canvas, 25, 24, 206, 80);
    halo.material.map!.needsUpdate = true;
  }
  update(0, [0, 0]);
  lighting(false);
  return { update, lighting };
}
