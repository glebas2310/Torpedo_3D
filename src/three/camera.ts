import { PerspectiveCamera, Vector3, MathUtils } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SEATED_EYE_HEIGHT, type Seat } from "../domain/seats";
export type Mode = "overview" | "bird" | "sector" | "seat" | "board" | "field";
export function eye(seat: Seat) {
  return new Vector3(seat.x, seat.y + SEATED_EYE_HEIGHT, seat.z);
}
export function aim(cam: PerspectiveCamera, yaw: number, pitch: number) {
  const c = Math.cos(pitch);
  cam.lookAt(
    cam.position.x + Math.sin(yaw) * c,
    cam.position.y + Math.sin(pitch),
    cam.position.z + Math.cos(yaw) * c,
  );
}
export class CameraRig {
  readonly camera = new PerspectiveCamera(39, 1, 0.09, 1800);
  readonly controls: OrbitControls;
  mode: Mode = "overview";
  seat?: Seat;
  get groundView() {
    return (
      this.mode === "seat" || this.mode === "board" || this.mode === "field"
    );
  }
  private target = new Vector3();
  trackBall(ball: { x: number; z: number }, dt: number, playing: boolean) {
    if (this.mode !== "field" || this.flight) return;
    this.target.set(ball.x, 1.05, ball.z);
    this.controls.target.lerp(this.target, playing ? 1 - Math.exp(-dt * 6) : 1);
    this.camera.lookAt(this.controls.target);
  }
  private yaw = 0;
  private pitch = 0;
  private flight?: {
    start: number;
    from: Vector3;
    to: Vector3;
    oldFocus: Vector3;
    focus: Vector3;
    fov: number;
    endFov: number;
  };
  constructor(
    canvas: HTMLCanvasElement,
    private invalidate: () => void,
  ) {
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enablePan = false;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 1200;
    this.controls.addEventListener("change", invalidate);
    let drag: { id: number; x: number; y: number } | undefined;
    canvas.addEventListener("pointerdown", (e) => {
      if (this.mode === "seat" && !this.flight) {
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
        canvas.setPointerCapture(e.pointerId);
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id || !this.seat) return;
      this.yaw = MathUtils.clamp(
        this.yaw - (e.clientX - drag.x) * 0.006,
        -1.35,
        1.35,
      );
      this.pitch = MathUtils.clamp(
        this.pitch + (e.clientY - drag.y) * 0.005,
        -0.65,
        0.65,
      );
      drag.x = e.clientX;
      drag.y = e.clientY;
      aim(this.camera, this.seat.yaw + this.yaw, this.seat.pitch + this.pitch);
      invalidate();
    });
    for (const name of ["pointerup", "pointercancel"])
      canvas.addEventListener(name, () => (drag = undefined));
    canvas.addEventListener(
      "wheel",
      (e) => {
        if (this.groundView) {
          e.preventDefault();
          this.zoom(e.deltaY > 0 ? 1.12 : 0.88);
        }
      },
      { passive: false },
    );
  }
  zoom(factor: number) {
    if (this.flight) return;
    if (this.groundView) {
      this.camera.fov = MathUtils.clamp(
        this.camera.fov * factor,
        this.mode === "seat" ? 28 : 9,
        84,
      );
      this.camera.updateProjectionMatrix();
    } else {
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.setLength(MathUtils.clamp(offset.length() * factor, 7, 1200));
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
    }
    this.invalidate();
  }
  goto(mode: Mode, seat?: Seat, immediate = false) {
    const cam = this.camera;
    const oldFocus = this.controls.enabled
      ? this.controls.target.clone()
      : cam
          .getWorldDirection(new Vector3())
          .multiplyScalar(55)
          .add(cam.position);
    this.mode = mode;
    this.seat = seat;
    this.yaw = 0;
    this.pitch = 0;
    const focus = new Vector3(0, 1, 0);
    let position: Vector3;
    if (mode === "seat" && seat) {
      position = eye(seat);
      focus.set(0, 0, 0);
    } else if (mode === "board") {
      position = new Vector3(-62, 3.2, 0);
      focus.set(-109, 11.2, 0);
    } else if (mode === "field") {
      position = new Vector3(0, 1.7, 35.6);
    } else if (mode === "sector" && seat) {
      focus.set(seat.x, seat.y, seat.z);
      position = focus
        .clone()
        .add(
          new Vector3(-seat.nx * 13, 15, -seat.nz * 13).multiplyScalar(
            Math.max(1, 1 / cam.aspect),
          ),
        );
    } else {
      const direction =
        mode === "bird"
          ? new Vector3(0, 1, 0.02)
          : new Vector3(0.52, 0.88, 1.35);
      // Fit the bowl in either orientation; leave clear space for the scene toolbar.
      const distance =
        mode === "bird"
          ? Math.max(253, 338 / cam.aspect)
          : Math.max(233, 372 / cam.aspect);
      position = direction.normalize().multiplyScalar(distance);
    }
    const endFov =
      mode === "seat"
        ? 72
        : mode === "board"
          ? Math.min(80, Math.max(23, 26 / cam.aspect))
          : mode === "field"
            ? 25
            : 39;
    this.controls.enabled = false;
    this.flight = {
      from: cam.position.clone(),
      to: position,
      oldFocus,
      focus,
      start: performance.now(),
      fov: cam.fov,
      endFov,
    };
    if (immediate || matchMedia("(prefers-reduced-motion: reduce)").matches)
      this.flight.start -= 1500;
    this.invalidate();
  }
  tick() {
    const f = this.flight;
    if (!f) return false;
    const t = Math.min(1, (performance.now() - f.start) / 950),
      k = t * t * (3 - 2 * t);
    this.camera.position.lerpVectors(f.from, f.to, k);
    this.camera.position.y +=
      Math.sin(Math.PI * k) * Math.min(16, f.from.distanceTo(f.to) * 0.12);
    this.camera.fov = MathUtils.lerp(f.fov, f.endFov, k);
    this.camera.updateProjectionMatrix();
    this.controls.target.lerpVectors(f.oldFocus, f.focus, k);
    this.camera.lookAt(this.controls.target);
    if (t === 1) {
      this.flight = undefined;
      this.controls.enabled = !this.groundView;
      if (this.controls.enabled) this.controls.update();
    }
    return t < 1;
  }
}
