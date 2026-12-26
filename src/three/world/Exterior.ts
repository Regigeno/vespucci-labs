import * as THREE from "three";
import { PALETTE, damp, hash1 } from "../../gfx/palette";
import { Kit, mesh, type V3 } from "../kit";
import { LightRig, type LightPreset } from "../lights";
import { M, canvasTexture, glow, lightCone, mat, ownMat } from "../materials";
import { makeCamera } from "../View3D";
import { cctv, pipe, sign } from "./props";
import { Rain, Sky, flame, smoke } from "./weather";

/** Outside face of the building. The side door is at x = 0. */
const WALL = -21;
const LEFT = -7;
const RIGHT = 27;

export const SIDE_DOOR: V3 = [0, 1.55, WALL];
export const CAR: V3 = [-6.4, 0, -6.6];

export type Weather = "storm" | "dawn" | "fire";

const STORM: LightPreset = {
  sky: "#5f7f92", ground: "#0c1013", ambient: 0.34,
  key: { pos: [-3.6, 6.35, -11], target: [-2.6, 0, -11.6], color: "#ffd9a0", power: 420, angle: 1.05, soft: 0.85 },
  points: [
    { pos: [0, 2.86, WALL + 0.75], color: "#ffcf8f", power: 15, range: 14 },
    { pos: [9, 6.2, -9], color: "#ffcf94", power: 70, range: 26 },
    { pos: [0.1, 1.9, WALL - 1.6], color: "#bfe3f2", power: 0, range: 8 },
  ],
  fog: "#0a0f13", fogDensity: 0.021, exposure: 1.15, env: 0.3,
};

const DAWN: LightPreset = {
  sky: "#c3b7b4", ground: "#3a3430", ambient: 1.25,
  key: { pos: [-22, 13, 4], target: [2, 0, -17], color: "#ffb27a", power: 2600, angle: 0.62, soft: 0.9 },
  points: [
    { pos: [0, 2.86, WALL + 0.75], color: "#ffcf8f", power: 5, range: 10 },
    { pos: [-14, 5, -34], color: "#ff9d63", power: 60, range: 40 },
  ],
  fog: "#6a5a55", fogDensity: 0.013, exposure: 0.95, env: 0.75,
};

const FIRE: LightPreset = {
  sky: "#5b4238", ground: "#160c07", ambient: 0.36,
  key: { pos: [6, 12, -16], target: [2, 0, -7], color: "#ff8a3c", power: 900, angle: 1.1, soft: 0.9 },
  points: [
    { pos: [3, 5, WALL + 2.4], color: "#ff6a1c", power: 170, range: 34 },
    { pos: [13, 6, WALL + 2.4], color: "#ff7a28", power: 190, range: 34 },
    { pos: [0.1, 1.6, WALL - 1], color: "#ff5a14", power: 26, range: 12 },
  ],
  fog: "#1a0d08", fogDensity: 0.016, exposure: 1.05, env: 0.25,
};

const PRESET: Record<Weather, LightPreset> = { storm: STORM, dawn: DAWN, fire: FIRE };

/** The lot, the building and the door Milo uses. */
export class Exterior {
  readonly scene = new THREE.Scene();
  readonly lights: LightRig;
  readonly eye = makeCamera(46, [0, 1.65, 0], [0, 2, WALL]);
  /** 0 shut, 1 open. */
  door = 0;
  /** Card reader accepted. */
  granted = false;
  rainfall = 1;
  private readonly sky = new Sky();
  private readonly rain = new Rain();
  private readonly doorPivot = new THREE.Group();
  private readonly hall = ownMat({ color: "#10181c", emissive: "#cfeaf6", glow: 0 });
  private readonly reader = ownMat({ color: "#120505", emissive: PALETTE.alertRed, glow: 1.6 });
  private readonly readerGlow = glow("#ff3a2a", 0.34, 0.5);
  private readonly beacon = ownMat({ color: "#2a0705", emissive: "#ff2a1a", glow: 0 });
  private readonly beaconGlow = glow("#ff3322", 3.4, 0);
  private readonly lampGlow: THREE.Object3D[] = [];
  private readonly blaze = new THREE.Group();
  private readonly flames: Array<THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>> = [];
  private readonly plume = smoke(34, 40);
  private weather: Weather = "storm";
  private flash = 0;
  private time = 0;

  constructor(shadowSize: number) {
    this.lights = new LightRig(this.scene, shadowSize);
    this.lights.key.shadow.camera.far = 70;
    this.scene.add(this.sky.mesh, this.rain.root);
    this.buildGround();
    this.buildFacade();
    this.buildDoor();
    this.buildLot();
    this.buildFire();
    this.set("storm");
  }

  set(weather: Weather): void {
    this.weather = weather;
    this.rainfall = weather === "storm" ? 1 : weather === "fire" ? 0.35 : 0;
    this.door = 0;
    this.granted = false;
    this.flash = 0;
    this.blaze.visible = weather === "fire";
    for (const g of this.lampGlow) g.visible = weather === "storm";
    this.lights.apply(PRESET[weather]);
  }

  lightning(): void {
    this.flash = 1;
  }

  /** Call after moving `eye`, before drawing. */
  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    this.flash = Math.max(0, this.flash - dt * 1.7);
    const strike = this.flash > 0 ? this.flash * (0.55 + 0.45 * Math.sin(t * 70)) : 0;
    const dawn = this.weather === "dawn" ? 1 : 0;
    this.sky.set(t, strike, dawn, this.weather === "fire" ? 0.8 + Math.sin(t * 5) * 0.1 : 0, this.eye.position);
    this.rain.update(t, this.eye, this.rainfall);

    this.lights.apply(PRESET[this.weather]);
    const [porch, far, hall] = this.lights.points;
    if (this.weather === "storm") {
      this.lights.hemi.intensity += strike * 3.4;
      porch.intensity *= 0.9 + 0.1 * Math.sin(t * 31) * Math.sin(t * 2.3);
      if (this.door > 0) hall.intensity = 16 * this.door;
      else {
        // Until the door opens, this lamp stands at the gate.
        hall.position.set(-2.9, 5.9, 12.2);
        hall.color.set("#ffd29a");
        hall.distance = 26;
        hall.intensity = 80;
      }
    } else if (this.weather === "fire") {
      porch.intensity *= 0.75 + 0.25 * Math.sin(t * 11) * Math.sin(t * 6.1);
      far.intensity *= 0.75 + 0.25 * Math.sin(t * 9 + 2) * Math.sin(t * 7.3);
      this.lights.key.intensity *= 0.85 + 0.15 * Math.sin(t * 8.3);
      for (const f of this.flames) f.material.uniforms.uTime.value = t;
      this.plume.material.uniforms.uTime.value = t;
    }

    const lit = this.weather === "dawn" ? 0 : Math.max(0, Math.sin(t * 1.9)) ** 6;
    this.beacon.emissiveIntensity = lit * 3;
    this.beaconGlow.material.opacity = lit * 0.75;
    this.doorPivot.rotation.y += (this.door * 1.45 - this.doorPivot.rotation.y) * damp(4, dt);
    this.hall.emissiveIntensity = this.door * 0.75;
    const color = this.granted ? PALETTE.ledGreen : PALETTE.alertRed;
    this.reader.emissive.set(color);
    this.reader.emissiveIntensity = this.granted || t % 1.4 < 0.8 ? 1.9 : 0.3;
    this.readerGlow.material.color.set(color);
    this.readerGlow.material.opacity = this.granted || t % 1.4 < 0.8 ? 0.55 : 0.1;
  }

  private buildGround(): void {
    const wet = mat({ color: "#3d444a", rough: 0.42, tex: "asphalt", bump: 1.1, env: 1.15 });
    const ground = new THREE.PlaneGeometry(130, 130, 1, 1);
    const uv = ground.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 40);
    const lot = mesh(ground, wet, [0, 0, -10], [-90, 0, 0]);
    lot.castShadow = false;
    this.scene.add(lot);

    // Standing water: flat, near-mirror patches that catch the lamps.
    const water = mat({ color: "#2a343b", rough: 0.12, metal: 0.55, env: 2.4 });
    const pools: Array<[number, number, number]> = [[-1.6, -5.4, 1.5], [1.9, -9.2, 1.9], [-2.4, -13.6, 2.2], [0.9, -17.2, 1.2], [5.2, -14, 2.4], [-6.8, -10.4, 1.7], [4.4, -4, 1.4], [-4, -18.4, 1.1]];
    for (const [i, [x, z, r]] of pools.entries()) {
      const shape = new THREE.Shape();
      for (let k = 0; k <= 26; k++) {
        const a = (k / 26) * Math.PI * 2;
        const w = r * (0.72 + 0.2 * Math.sin(a * 2 + i) + 0.12 * Math.sin(a * 5 + i * 2.3));
        if (k === 0) shape.moveTo(Math.cos(a) * w * 1.3, Math.sin(a) * w * 0.8);
        else shape.lineTo(Math.cos(a) * w * 1.3, Math.sin(a) * w * 0.8);
      }
      const pool = mesh(new THREE.ShapeGeometry(shape), water, [x, 0.006, z], [-90, 0, 0]);
      pool.castShadow = false;
      this.scene.add(pool);
    }

    const k = new Kit();
    const paint = mat({ color: "#8f8c80", rough: 0.6 });
    for (let i = 0; i < 6; i++) k.box(paint, 0.12, 0.006, 4.6, [-13.4 + i * 2.8, 0.004, -6.4]);
    for (let i = 0; i < 5; i++) k.box(paint, 0.12, 0.006, 4.6, [4.4 + i * 2.8, 0.004, -6.4]);
    k.box(M.concrete(), 5.2, 0.16, 1.7, [0, 0.08, WALL + 0.85]);
    k.box(M.concrete(), RIGHT - LEFT, 0.14, 0.5, [(LEFT + RIGHT) / 2, 0.07, WALL + 0.25]);
    this.scene.add(k.build({ cast: false }));
  }

  private buildFacade(): void {
    const k = new Kit();
    const wall = mat({ color: "#5d666c", rough: 0.85, tex: "concrete", bump: 1.6 });
    const dark = M.concreteDark();
    const front = (x0: number, x1: number, y0: number, y1: number, z = WALL) => k.box(wall, x1 - x0, y1 - y0, 0.5, [(x0 + x1) / 2, (y0 + y1) / 2, z - 0.25]);
    front(LEFT, -0.62, 0, 8.4);
    front(0.62, RIGHT, 0, 8.4);
    front(-0.62, 0.62, 2.4, 8.4);
    k.box(wall, 0.5, 8.4, 18, [LEFT + 0.25, 4.2, WALL - 9.3]);
    k.box(dark, RIGHT - LEFT, 0.4, 18.4, [(LEFT + RIGHT) / 2, 8.6, WALL - 9]);
    // Ribs, a deep parapet and an upper block give the slab some weight.
    for (let i = 0; i < 9; i++) k.box(dark, 0.42, 7.9, 0.66, [3.4 + i * 2.75, 4.35, WALL + 0.05]);
    k.box(dark, RIGHT - LEFT + 0.6, 1.05, 0.9, [(LEFT + RIGHT) / 2, 8.3, WALL - 0.05]);
    k.box(wall, 17, 5.2, 12, [15.4, 11.4, WALL - 8]);
    k.box(dark, 17.5, 0.5, 12.5, [15.4, 14.1, WALL - 8]);
    k.box(wall, 5.5, 2.3, 5, [-2.2, 9.9, WALL - 6]);
    // No windows. Vents only.
    for (let i = 0; i < 4; i++) for (let s = 0; s < 6; s++) k.box(M.steelDark(), 1.5, 0.05, 0.1, [6.15 + i * 5.5, 6 + s * 0.13, WALL + 0.06], [28, 0, 0]);
    pipe(k, [-4.4, 0, WALL + 0.14], [-4.4, 8, WALL + 0.14], 0.08, M.steel());
    pipe(k, [-4.0, 0, WALL + 0.12], [-4.0, 5.2, WALL + 0.12], 0.045, M.steelLight());
    pipe(k, [2.4, 0, WALL + 0.12], [2.4, 7.8, WALL + 0.12], 0.06, M.steel());
    k.round(M.steel(), 0.7, 1.05, 0.24, 0.02, [-2.9, 1.4, WALL + 0.12]);
    for (const [x, z] of [[2, -4], [4.4, -5], [-4.4, -3]]) {
      k.box(M.steel(), 1.7, 1.1, 1.4, [x, 9.3, WALL + z]);
      k.cyl(M.steelDark(), 0.5, 0.5, 0.16, [x, 9.92, WALL + z]);
    }
    // Radio mast.
    const mast: V3 = [-4.2, 11, WALL - 7];
    for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [0, 0.4]]) pipe(k, [mast[0] + dx, mast[1], mast[2] + dz], [mast[0] + dx * 0.12, 20.5, mast[2] + dz * 0.12], 0.05, M.steelLight());
    for (let i = 0; i < 9; i++) {
      const y = 11.4 + i;
      const s = 0.35 * (1 - (i / 9) * 0.86);
      pipe(k, [mast[0] - s, y, mast[2] - s], [mast[0] + s, y + 0.7, mast[2] - s], 0.022, M.steelLight());
      pipe(k, [mast[0] + s, y, mast[2] - s], [mast[0], y + 0.7, mast[2] + s], 0.022, M.steelLight());
    }
    cctv(k, [1.5, 3.2, WALL + 0.35], -28);
    this.scene.add(k.build());

    this.scene.add(mesh(new THREE.SphereGeometry(0.16, 14, 10), this.beacon, [mast[0], 20.6, mast[2]]));
    this.beaconGlow.position.set(mast[0], 20.6, mast[2]);
    this.scene.add(this.beaconGlow);

    const name = sign("VESPUCCI LABS", 9.6, 1.1, { bg: "#0c1012", fg: "#e9e4d8", glow: 0.75, size: 0.62 });
    name.position.set(12.4, 7.05, WALL + 0.42);
    this.scene.add(name);
  }

  private buildDoor(): void {
    const k = new Kit();
    for (const x of [-0.68, 0.68]) k.box(M.steelDark(), 0.14, 2.46, 0.3, [x, 1.39, WALL - 0.02]);
    k.box(M.steelDark(), 1.5, 0.14, 0.3, [0, 2.56, WALL - 0.02]);
    k.box(M.concreteDark(), 2.6, 0.16, 1.25, [0, 3.24, WALL + 0.62]);
    k.box(M.hazard(), 1.24, 0.01, 0.2, [0, 0.166, WALL + 0.16]);
    // A few metres of corridor behind the door.
    k.box(M.concrete(), 0.1, 2.5, 5, [-0.75, 1.35, WALL - 3]);
    k.box(M.concrete(), 0.1, 2.5, 5, [0.75, 1.35, WALL - 3]);
    k.box(M.floor(), 1.5, 0.1, 5, [0, 0.11, WALL - 3]);
    k.box(M.ceiling(), 1.5, 0.1, 5, [0, 2.6, WALL - 3]);
    k.box(M.steelDark(), 1.5, 2.5, 0.1, [0, 1.35, WALL - 5.4]);
    k.round(M.black(), 0.13, 0.22, 0.06, 0.012, [0.96, 1.32, WALL + 0.03]);
    k.box(M.steelLight(), 0.09, 0.012, 0.03, [0.96, 1.27, WALL + 0.06]);
    k.cyl(M.steelDark(), 0.11, 0.16, 0.12, [0, 3.1, WALL + 0.75]);
    this.scene.add(k.build());
    this.scene.add(mesh(new THREE.BoxGeometry(0.16, 0.03, 3.6), this.hall, [0, 2.53, WALL - 2.8]));

    const leaf = new Kit();
    leaf.round(mat({ color: "#4a5a58", rough: 0.45, metal: 0.55, tex: "metal", bump: 0.3 }), 1.22, 2.3, 0.07, 0.01, [0.61, 1.3, 0]);
    leaf.box(M.steelLight(), 0.92, 0.055, 0.05, [0.62, 1.22, 0.06]);
    leaf.box(M.steelDark(), 1.1, 0.32, 0.012, [0.61, 0.36, 0.04]);
    for (const y of [0.5, 1.3, 2.1]) leaf.cyl(M.steelLight(), 0.02, 0.02, 0.14, [0, y, 0.035]);
    this.doorPivot.add(leaf.build());
    const plate = sign("EMPLOYEES ONLY", 0.72, 0.2, { bg: "#a8842c", size: 0.44, sub: "SECTOR B2 · CARD ACCESS" });
    plate.position.set(0.61, 1.78, 0.042);
    this.doorPivot.add(plate);
    this.doorPivot.position.set(-0.61, 0.02, WALL - 0.03);
    this.scene.add(this.doorPivot);

    const led = mesh(new THREE.SphereGeometry(0.014, 12, 8), this.reader, [0.96, 1.385, WALL + 0.066]);
    this.readerGlow.position.set(0.96, 1.385, WALL + 0.12);
    this.scene.add(led, this.readerGlow);

    const bulb = mesh(new THREE.SphereGeometry(0.075, 14, 10), M.lamp("#ffd39a", 3), [0, 3.0, WALL + 0.75]);
    bulb.castShadow = false;
    const halo = glow("#ffc27a", 2.4, 0.5);
    halo.position.set(0, 2.96, WALL + 0.8);
    const cone = lightCone("#ffcf94", 0.14, 1.5, 2.9, 0.12);
    cone.position.set(0, 2.98, WALL + 0.75);
    this.lampGlow.push(halo, cone);
    this.scene.add(bulb, halo, cone);
  }

  private buildLot(): void {
    const k = new Kit();
    for (const [x, z, dir] of [[-4.2, 12.2, 1], [-4.8, -11, 1], [7.8, -9, 1], [-16, -15, 1], [20, -13, -1]] as const) {
      pipe(k, [x, 0, z], [x, 6.6, z], 0.075, M.steelDark());
      k.cyl(M.concrete(), 0.24, 0.28, 0.5, [x, 0.25, z]);
      pipe(k, [x, 6.6, z], [x + dir * 1.2, 6.75, z], 0.045, M.steelDark());
      k.round(M.steelDark(), 0.7, 0.12, 0.3, 0.03, [x + dir * 1.3, 6.72, z]);
      k.box(M.lamp("#ffdcaa", 3), 0.5, 0.02, 0.2, [x + dir * 1.3, 6.65, z]);
      const halo = glow("#ffc887", 3, 0.42);
      halo.position.set(x + dir * 1.3, 6.55, z);
      const cone = lightCone("#ffd7a3", 0.3, 3.4, 6.6, 0.11);
      cone.position.set(x + dir * 1.3, 6.62, z);
      this.lampGlow.push(halo, cone);
      this.scene.add(halo, cone);
    }
    // Perimeter fence.
    const link = canvasTexture(64, 64, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "#8c979d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
    });
    const wire = new THREE.MeshStandardMaterial({ color: "#9aa5ab", map: link, transparent: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5, depthWrite: false });
    if (link) {
      link.wrapS = link.wrapT = THREE.RepeatWrapping;
      link.repeat.set(140, 14);
    }
    const run = (x: number, z: number, length: number, yaw: number) => {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(length, 2.7), wire);
      panel.position.set(x, 1.35, z);
      panel.rotation.y = (yaw * Math.PI) / 180;
      this.scene.add(panel);
      k.at([x, 0, z], yaw, () => {
        for (let i = 0; i <= length / 3; i++) pipe(k, [-length / 2 + i * 3, 0, 0], [-length / 2 + i * 3, 2.9, 0], 0.035, M.steel());
        pipe(k, [-length / 2, 2.72, 0], [length / 2, 2.72, 0], 0.024, M.steel());
      });
    };
    run(-21, -17, 54, 90);
    run(-13.1, 10, 15.8, 0);
    run(16.6, 10, 22.8, 0);
    for (const x of [-5, 5]) {
      k.box(M.concreteDark(), 0.7, 3.1, 0.7, [x, 1.55, 10]);
      k.box(M.hazard(), 0.72, 0.24, 0.72, [x, 0.7, 10]);
    }
    k.at([4.3, 0, 10], 0, () => {
      k.round(M.steel(), 0.4, 1.1, 0.4, 0.03, [0, 0.55, 0]);
      k.box(M.hazard(), 0.09, 4.4, 0.05, [-0.5, 3.1, 0], [0, 0, 14]);
    });
    run(-14, -27, 14, 0);
    const gate = sign("VESPUCCI LABS", 1.9, 0.62, { bg: "#0f1518", fg: "#e9e4d8", size: 0.3, sub: "PRIVATE FACILITY · NO PUBLIC ACCESS" });
    gate.position.set(-6.6, 1.7, 10.1);
    this.scene.add(gate);
    this.car(k);
    k.at([3.3, 0, WALL + 1.2], 0, () => {
      k.round(mat({ color: "#2f4238", rough: 0.6, metal: 0.4, tex: "metal" }), 1.9, 1.2, 1.1, 0.04, [0.6, 0.72, 0]);
      k.box(M.black(), 1.95, 0.06, 1.16, [0.6, 1.36, 0], [4, 0, 0]);
    });
    for (let i = 0; i < 5; i++) k.cyl(M.hazard(), 0.09, 0.09, 1, [-3.2 + i * 1.6, 0.5, WALL + 3], [0, 0, 0], 12);
    this.scene.add(k.build());

    // Tree line beyond the fence.
    const pines = new Kit();
    const needle = mat({ color: "#131b19", rough: 1 });
    for (let i = 0; i < 44; i++) {
      const side = i < 26;
      const x = side ? -25 - hash1(i * 3.3) * 14 : -24 + (i - 26) * 1.6;
      const z = side ? 8 - i * 1.9 : -38 - hash1(i * 2.1) * 8;
      const h = 7 + hash1(i * 7.9) * 7;
      for (let t = 0; t < 4; t++) pines.cyl(needle, 0.05, (1.9 - t * 0.36) * (h / 11), h * 0.36, [x + (hash1(i + t) - 0.5) * 0.2, h * (0.3 + t * 0.2), z], [0, i * 40, 0], 7);
    }
    this.scene.add(pines.build({ cast: false, receive: false }));
  }

  private car(k: Kit): void {
    const paint = mat({ color: "#54332c", rough: 0.24, metal: 0.55, env: 1.3 });
    const glass = mat({ color: "#0a0f12", rough: 0.06, metal: 0.4, env: 1.6 });
    k.at(CAR, 0, () => {
      k.round(paint, 1.72, 0.56, 4.15, 0.16, [0, 0.6, 0]);
      k.round(paint, 1.7, 0.2, 3.9, 0.08, [0, 0.42, 0]);
      k.round(glass, 1.42, 0.52, 1.95, 0.2, [0, 1.06, 0.15]);
      k.round(paint, 1.36, 0.1, 1.45, 0.05, [0, 1.33, 0.18]);
      for (const x of [-0.8, 0.8]) for (const z of [-1.3, 1.32]) {
        k.cyl(M.rubber(), 0.32, 0.32, 0.22, [x, 0.32, z], [0, 0, 90], 22);
        k.cyl(M.steelLight(), 0.17, 0.17, 0.23, [x, 0.32, z], [0, 0, 90], 14);
      }
      for (const x of [-0.6, 0.6]) {
        k.round(M.lamp("#6b0f0a", 0.4), 0.36, 0.13, 0.05, 0.02, [x, 0.68, 2.06]);
        k.round(mat({ color: "#c9d3d8", rough: 0.1, env: 1.5 }), 0.36, 0.15, 0.05, 0.02, [x, 0.66, -2.06]);
      }
      k.box(M.steelDark(), 1.5, 0.1, 0.06, [0, 0.42, 2.08]);
      k.box(M.steelDark(), 1.5, 0.1, 0.06, [0, 0.42, -2.08]);
      k.box(M.paper(), 0.44, 0.12, 0.01, [0, 0.56, 2.1]);
    });
  }

  private buildFire(): void {
    const at = (x: number, y: number, z: number, w: number, h: number) => {
      const f = flame(w, h, this.flames.length * 0.37 + 0.2);
      f.position.set(x, y, z);
      this.flames.push(f);
      this.blaze.add(f);
    };
    for (let i = 0; i < 4; i++) at(6.15 + i * 5.5, 5.7, WALL + 0.45, 2.3, 4.2);
    at(0, 0.2, WALL + 0.35, 1.7, 3.6);
    at(4.5, 8.4, WALL - 1, 9, 5.5);
    at(12, 8.4, WALL - 0.6, 11, 7.5);
    at(-2.5, 8.6, WALL - 2, 7, 5);
    at(15, 13.8, WALL - 4, 14, 8);
    this.plume.position.set(9, 9, WALL - 9);
    this.blaze.add(this.plume);
    this.scene.add(this.blaze);
  }
}
