import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type V3 = [number, number, number];

const DEG = Math.PI / 180;
export const deg = (d: number): number => d * DEG;

/**
 * Collects static set dressing and merges it per material, so a room full of
 * props costs a handful of draw calls. Rotations are in degrees.
 */
export class Kit {
  private readonly buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private frame = new THREE.Matrix4();

  /** Everything added inside `build` is placed relative to this frame. */
  at(pos: V3, yaw: number, build: () => void): void {
    const saved = this.frame.clone();
    this.frame = saved.clone().multiply(new THREE.Matrix4().makeRotationY(yaw * DEG).setPosition(...pos));
    build();
    this.frame = saved;
  }

  add(geometry: THREE.BufferGeometry, material: THREE.Material, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): void {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(flat.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") flat.deleteAttribute(name);
    const matrix = new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG))
      .setPosition(...pos)
      .premultiply(this.frame);
    flat.applyMatrix4(matrix);
    const list = this.buckets.get(material);
    if (list) list.push(flat);
    else this.buckets.set(material, [flat]);
  }

  /** Box with textures at world scale (one tile per 2 m). */
  box(material: THREE.Material, w: number, h: number, d: number, pos: V3, rot?: V3): void {
    const geometry = new THREE.BoxGeometry(w, h, d);
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    const spans: Array<[number, number]> = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = spans[Math.floor(i / 4)];
      uv.setXY(i, (uv.getX(i) * u) / 2, (uv.getY(i) * v) / 2);
    }
    this.add(geometry, material, pos, rot);
  }

  round(material: THREE.Material, w: number, h: number, d: number, r: number, pos: V3, rot?: V3): void {
    this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), material, pos, rot);
  }

  cyl(material: THREE.Material, rTop: number, rBottom: number, h: number, pos: V3, rot?: V3, seg = 18): void {
    this.add(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material, pos, rot);
  }

  ball(material: THREE.Material, r: number, pos: V3, scale: V3 = [1, 1, 1]): void {
    const geometry = new THREE.SphereGeometry(r, 18, 12);
    geometry.scale(...scale);
    this.add(geometry, material, pos);
  }

  tube(material: THREE.Material, points: V3[], r: number): void {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    this.add(new THREE.TubeGeometry(curve, points.length * 6, r, 6), material);
  }

  build(opts: { cast?: boolean; receive?: boolean } = {}): THREE.Group {
    const group = new THREE.Group();
    for (const [material, list] of this.buckets) {
      const merged = mergeGeometries(list);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = (opts.cast ?? true) && !material.transparent;
      mesh.receiveShadow = opts.receive ?? true;
      group.add(mesh);
      for (const g of list) g.dispose();
    }
    this.buckets.clear();
    return group;
  }
}

export interface Ring {
  y: number;
  /** Half-width. */
  x: number;
  /** Half-depth. Defaults to `x`. */
  z?: number;
  /** Centre offset front to back. */
  cz?: number;
}

/** Smooth closed shell through elliptical rings, bottom to top. The base of every torso, limb and head. */
export function loft(rings: Ring[], radial = 20, detail = 4): THREE.BufferGeometry {
  const curve = (pick: (r: Ring) => number, t: number): number => {
    const n = rings.length - 1;
    const i = Math.min(n - 1, Math.floor(t * n));
    const f = t * n - i;
    const at = (k: number) => pick(rings[Math.max(0, Math.min(n, k))]);
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
  };
  const steps = (rings.length - 1) * detail;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const y = curve((r) => r.y, t);
    const rx = Math.max(0.0005, curve((r) => r.x, t));
    const rz = Math.max(0.0005, curve((r) => r.z ?? r.x, t));
    const cz = curve((r) => r.cz ?? 0, t);
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      position.push(Math.sin(a) * rx, y, Math.cos(a) * rz + cz);
      uv.push(k / radial, t);
    }
  }
  const row = radial + 1;
  for (let s = 0; s < steps; s++) {
    for (let k = 0; k < radial; k++) {
      const a = s * row + k;
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  const cap = (s: number, up: boolean) => {
    const y = position[s * row * 3 + 1];
    let cz = 0;
    for (let k = 0; k < radial; k++) cz += position[(s * row + k) * 3 + 2] / radial;
    const centre = position.length / 3;
    position.push(0, y, cz);
    uv.push(0.5, up ? 1 : 0);
    for (let k = 0; k < radial; k++) {
      const a = s * row + k;
      if (up) index.push(a, a + 1, centre);
      else index.push(a + 1, a, centre);
    }
  };
  cap(0, false);
  cap(steps, true);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // Weld the shading across the u = 0 / 1 seam.
  const normal = geometry.attributes.normal as THREE.BufferAttribute;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let s = 0; s <= steps; s++) {
    a.fromBufferAttribute(normal, s * row);
    b.fromBufferAttribute(normal, s * row + radial);
    a.add(b).normalize();
    normal.setXYZ(s * row, a.x, a.y, a.z);
    normal.setXYZ(s * row + radial, a.x, a.y, a.z);
  }
  return geometry;
}

/** Limb segment hanging from its joint down -Y. */
export function limb(length: number, r0: number, r1: number, bulge = Math.max(r0, r1) * 1.08): THREE.BufferGeometry {
  return loft(
    [
      { y: -length - r1 * 0.5, x: r1 * 0.45 },
      { y: -length + r1 * 0.2, x: r1 },
      { y: -length * 0.4, x: bulge },
      { y: -r0 * 0.2, x: r0 },
      { y: r0 * 0.55, x: r0 * 0.45 },
    ],
    14,
    3,
  );
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...pos);
  m.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
  m.castShadow = !material.transparent;
  m.receiveShadow = true;
  return m;
}

/** Frees geometry, and any material or texture that is not in the shared cache. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((node) => {
    const m = node as THREE.Mesh;
    if (!m.geometry && !(node as THREE.Sprite).isSprite) return;
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    const list = Array.isArray(m.material) ? m.material : [m.material];
    for (const material of list as Array<THREE.Material & { map?: THREE.Texture | null; emissiveMap?: THREE.Texture | null }>) {
      if (!material || material.userData.shared) continue;
      for (const texture of [material.map, material.emissiveMap]) if (texture && !texture.userData.shared) texture.dispose();
      material.dispose();
    }
  });
}
