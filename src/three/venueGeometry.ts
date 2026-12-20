import * as T from "three";

export type Point = [number, number, number];

/** Structural parts share buffers and materials. Coordinates and section sizes are in metres. */
export class VenueGeometry {
  readonly group = new T.Group();
  private vertices: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private solids: { matrix: T.Matrix4; color: T.Color }[] = [];
  private tubes: { matrix: T.Matrix4; color: T.Color }[] = [];
  private wires: number[] = [];
  private wireColors: number[] = [];

  quad(a: Point, b: Point, c: Point, d: Point, hex: string) {
    const i = this.vertices.length / 3;
    const color = new T.Color(hex);
    this.vertices.push(...a, ...b, ...c, ...d);
    for (let j = 0; j < 4; j++) this.colors.push(color.r, color.g, color.b);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  box(center: Point, size: Point, hex: string, yaw = 0) {
    const rotation = new T.Quaternion().setFromAxisAngle(
      new T.Vector3(0, 1, 0),
      yaw,
    );
    const matrix = new T.Matrix4().compose(
      new T.Vector3(...center),
      rotation,
      new T.Vector3(...size),
    );
    this.solids.push({ matrix, color: new T.Color(hex) });
  }

  beam(
    a: Point,
    b: Point,
    thickness: number,
    hex: string,
    depth = thickness,
    round = false,
  ) {
    const start = new T.Vector3(...a);
    const end = new T.Vector3(...b);
    const direction = end.clone().sub(start);
    const length = direction.length();
    if (!length) return;
    const rotation = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      direction.divideScalar(length),
    );
    const matrix = new T.Matrix4().compose(
      start.lerp(end, 0.5),
      rotation,
      new T.Vector3(thickness, length, depth),
    );
    (round ? this.tubes : this.solids).push({
      matrix,
      color: new T.Color(hex),
    });
  }

  wire(a: Point, b: Point, hex: string) {
    this.wires.push(...a, ...b);
    const color = new T.Color(hex);
    this.wireColors.push(color.r, color.g, color.b, color.r, color.g, color.b);
  }

  finish() {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(this.vertices, 3),
    );
    geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(this.colors, 3),
    );
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const surface = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        vertexColors: true,
        side: T.DoubleSide,
        roughness: 0.92,
      }),
    );
    surface.material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying vec3 venuePoint;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n venuePoint = position;",
        );
      shader.fragmentShader =
        "varying vec3 venuePoint;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          // A fine mineral grain and broader aggregate pattern, in metres.
          vec3 cell = floor(venuePoint * 52.0);
          vec3 p = fract(cell * .1031);
          p += dot(p, p.yzx + 33.33);
          float grain = fract((p.x+p.y)*p.z) - .5;
          float macro = sin(venuePoint.x*.75 + sin(venuePoint.z*.8)) * sin(venuePoint.z*.62);
          float detail = 1.0 - smoothstep(.025,.105,length(fwidth(venuePoint)));
          diffuseColor.rgb *= 1.0 + detail*.21*grain + .042*macro;`,
        );
    };
    surface.receiveShadow = true;
    this.group.add(surface);

    const boxes = new T.InstancedMesh(
      new T.BoxGeometry(),
      new T.MeshStandardMaterial({ roughness: 0.83 }),
      this.solids.length,
    );
    this.solids.forEach(({ matrix, color }, index) => {
      boxes.setMatrixAt(index, matrix);
      boxes.setColorAt(index, color);
    });
    boxes.receiveShadow = true;
    boxes.castShadow = true;
    boxes.computeBoundingSphere();
    this.group.add(boxes);
    if (this.tubes.length) {
      const tubes = new T.InstancedMesh(
        new T.CylinderGeometry(0.5, 0.5, 1, 8),
        boxes.material,
        this.tubes.length,
      );
      this.tubes.forEach(({ matrix, color }, i) => {
        tubes.setMatrixAt(i, matrix);
        tubes.setColorAt(i, color);
      });
      tubes.castShadow = true;
      tubes.receiveShadow = true;
      this.group.add(tubes);
    }

    const lines = new T.BufferGeometry();
    lines.setAttribute("position", new T.Float32BufferAttribute(this.wires, 3));
    lines.setAttribute(
      "color",
      new T.Float32BufferAttribute(this.wireColors, 3),
    );
    this.group.add(
      new T.LineSegments(
        lines,
        new T.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        }),
      ),
    );
    return this.group;
  }
}
