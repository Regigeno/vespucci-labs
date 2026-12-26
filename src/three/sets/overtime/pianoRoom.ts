import * as THREE from "three";
import { damp, hash1, lerp, smooth } from "../../../gfx/palette";
import { PianoShift, type OvertimeEvent } from "../../../sim/overtime";
import { Kit, mesh, type V3 } from "../../kit";
import type { LightPreset } from "../../lights";
import { M, canvasTexture, glow, mat } from "../../materials";
import { cctv, chair, dustMotes, piano, pipe } from "../../world/props";
import { OvertimeRoom, clickBox, type Gaze, type OvertimeInput } from "./OvertimeRoom";

const LIGHT: LightPreset = {
  sky: "#b7a48d", ground: "#1b140e", ambient: 0.4,
  key: { pos: [1.3, 2.7, 0.7], target: [0.05, 0.5, -1.1], color: "#ffd3a0", power: 38, angle: 0.95, soft: 0.85 },
  points: [
    { pos: [-1.55, 1.62, -1.25], color: "#ffae62", power: 3.4, range: 5 },
    { pos: [2.3, 1.9, 0.4], color: "#c9dbe4", power: 2.4, range: 5 },
    { pos: [0, 1.4, 0.9], color: "#ffe0b8", power: 0.8, range: 3 },
  ],
  fog: "#0c0906", fogDensity: 0.05, exposure: 1.15, env: 0.35,
};

const PIANO: V3 = [-0.25, 0, -1.45];
/** Dust, relative to the piano: position, facing (up or out), radius. Lid, key panel, keys, bench. */
const SPOTS: Array<{ at: V3; flat: boolean; r: number }> = [
  { at: [-0.44, 0.97, -0.028], flat: false, r: 0.17 },
  { at: [0.42, 0.98, -0.028], flat: false, r: 0.16 },
  { at: [-0.38, 0.734, 0.15], flat: true, r: 0.17 },
  { at: [0.3, 0.734, 0.15], flat: true, r: 0.18 },
  { at: [-0.24, 0.516, 0.72], flat: true, r: 0.17 },
  { at: [0.24, 0.516, 0.74], flat: true, r: 0.16 },
];
/** Pointer past this many stage pixels is a look at Muse. */
const LOOK_X = 1080;

/** OT2. Cell 07 after hours. The cloth is in your hand and Muse is in the chair beside you. */
export class PianoRoom extends OvertimeRoom {
  readonly shift = new PianoShift();
  private readonly spots: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  private readonly touch = new THREE.Group();
  private readonly cloth: THREE.Group;
  private readonly slip: THREE.Mesh;
  private readonly motes = dustMotes(90, [-1.4, 0.5, -1.6], [1.4, 2, 0.4]);
  private watching = false;
  private near = 0;

  constructor(shadowSize: number) {
    super("muse", LIGHT, { pos: [-0.3, 1.62, 0.5], look: [-0.2, 0.78, -1.3], fov: 54 }, shadowSize);
    const k = new Kit();
    const wall = M.concreteDark();
    k.box(wall, 6, 3, 0.2, [0, 1.5, -2.1]);
    k.box(wall, 0.2, 3, 5, [-2.4, 1.5, 0]);
    k.box(wall, 0.2, 3, 5, [2.9, 1.5, 0]);
    k.box(wall, 6, 3, 0.2, [0, 1.5, 2.1]);
    k.box(M.floor(), 6, 0.1, 5, [0, -0.05, 0]);
    k.box(M.ceiling(), 6, 0.1, 5, [0, 3.05, 0]);
    k.cyl(mat({ color: "#5c2a24", rough: 1, tex: "fabric" }), 1.7, 1.7, 0.012, [0.3, 0.006, -0.5], [0, 0, 0], 40);
    piano(k, PIANO, 0, true);
    k.round(M.woodDark(), 0.92, 0.06, 0.36, 0.02, [PIANO[0], 0.48, PIANO[2] + 0.73]);
    for (const x of [-0.4, 0.4]) for (const z of [-0.13, 0.13]) k.box(M.woodDark(), 0.045, 0.46, 0.045, [PIANO[0] + x, 0.23, PIANO[2] + 0.73 + z]);
    // Lamp by the piano, sheets on the floor, a watching camera.
    pipe(k, [-1.55, 0, -1.5], [-1.55, 1.55, -1.5], 0.016, M.brass());
    k.cyl(M.brass(), 0.15, 0.16, 0.02, [-1.55, 0.01, -1.5]);
    k.cyl(mat({ color: "#d9a868", rough: 0.9, emissive: "#ff9d4a", glow: 0.55 }), 0.13, 0.23, 0.26, [-1.55, 1.62, -1.5]);
    for (let i = 0; i < 11; i++) k.box(M.paper(), 0.21, 0.002, 0.29, [-1.2 + hash1(i * 3.7) * 3.4, 0.014 + i * 0.001, -1.2 + hash1(i * 9.1) * 2.4], [0, hash1(i) * 360, 0]);
    chair(k, [1.45, 0, -1.02], -160);
    cctv(k, [2.6, 2.7, -1.8], -40);
    pipe(k, [-2.4, 2.75, -1.95], [2.9, 2.75, -1.95], 0.05, M.steelLight());
    this.scene.add(k.build(), this.motes);
    const lamp = glow("#ffb066", 1.1, 0.3);
    lamp.position.set(-1.55, 1.6, -1.45);
    this.scene.add(lamp);

    const fluff = canvasTexture(128, 128, (c, w) => {
      const image = c.createImageData(w, w);
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - 64, y - 64) / 64;
        const n = hash1(x * 3.1 + y * 57.3) * 0.5 + hash1(Math.floor(x / 5) * 9.7 + Math.floor(y / 4) * 31.1) * 0.5;
        const i = (y * w + x) * 4;
        image.data[i] = 206;
        image.data[i + 1] = 198;
        image.data[i + 2] = 182;
        image.data[i + 3] = 255 * Math.max(0, 1 - d * d) * (0.45 + n * 0.75);
      }
      c.putImageData(image, 0, 0);
    });
    for (const s of SPOTS) {
      const material = new THREE.MeshStandardMaterial({ map: fluff, color: "#ffffff", transparent: true, depthWrite: false, roughness: 1, emissive: "#6b6353", emissiveIntensity: 0.35, emissiveMap: fluff });
      const spot = new THREE.Mesh(new THREE.PlaneGeometry(s.r * 2.3, s.r * (s.flat ? 1.5 : 1.7)), material);
      spot.position.set(PIANO[0] + s.at[0], s.at[1], PIANO[2] + s.at[2]);
      if (s.flat) spot.rotation.x = -Math.PI / 2;
      spot.receiveShadow = true;
      this.spots.push(spot);
      this.scene.add(spot);
    }
    this.touch.add(
      clickBox(1.46, 0.42, 0.02, [PIANO[0], 0.97, PIANO[2] - 0.035]),
      clickBox(1.46, 0.02, 0.36, [PIANO[0], 0.722, PIANO[2] + 0.13]),
      clickBox(0.95, 0.02, 0.4, [PIANO[0], 0.506, PIANO[2] + 0.73]),
    );
    this.scene.add(this.touch);
    this.cloth = buildHand();
    this.scene.add(this.cloth);
    this.slip = mesh(new THREE.PlaneGeometry(0.2, 0.11), M.paper(), [PIANO[0] + 0.02, 0.737, PIANO[2] + 0.17], [-90, 0, 8]);
    this.slip.visible = false;
    this.scene.add(this.slip);
  }

  status(): string {
    if (this.shift.stare > 0.55 && !this.watching) return "Muse is getting up. Look at her: move to the right edge.";
    if (this.watching) return this.shift.stare > 0.05 ? "She sits back down while you watch." : "She is sitting. Go back to the dust.";
    return `Dust on ${this.shift.left} spot${this.shift.left === 1 ? "" : "s"}. Hold and rub with the cloth. Look right to check on Muse.`;
  }

  protected play(dt: number, input: OvertimeInput): OvertimeEvent[] {
    this.watching = input.x > LOOK_X;
    let spot: number | null = null;
    if (!this.watching) {
      const hit = this.over(this.touch, input);
      if (hit) {
        this.cloth.position.lerp(hit.point, damp(20, dt));
        if (input.down) {
          this.spots.forEach((s, i) => {
            if (this.shift.dust[i] > 0.05 && s.position.distanceTo(hit.point) < SPOTS[i].r + 0.03) spot = i;
          });
        }
      }
    }
    return this.shift.tick(dt, { spot, watching: this.watching });
  }

  protected stage(dt: number, input: OvertimeInput): Gaze {
    const { shift, agent } = this;
    const won = shift.result === "won";
    this.spots.forEach((spot, i) => {
      spot.material.opacity = smooth(0.03, 1, shift.dust[i]) * 0.95;
      spot.visible = shift.dust[i] > 0.05;
    });
    this.slip.visible = won;
    this.cloth.visible = !won && !this.watching;
    this.cloth.rotation.set(input.down ? Math.sin(this.time * 22) * 0.05 : 0, input.down ? Math.sin(this.time * 17) * 0.22 : 0, 0);

    const stare = won ? 0 : shift.stare;
    const standing = stare > 0.55;
    this.near += (smooth(0.55, 1, stare) - this.near) * damp(4, dt);
    agent.root.position.set(lerp(1.45, 0.62, this.near), 0, lerp(-1.02, -0.42, this.near));
    // Seated she faces the wall. Then the head comes round, then all of her.
    const facing = Math.atan2(this.camera.position.x - agent.root.position.x, this.camera.position.z - agent.root.position.z);
    const yaw = standing ? facing : 0.35;
    agent.root.rotation.y += (yaw - agent.root.rotation.y) * damp(4, dt);
    agent.setPose(stare > 0.82 ? "lean" : standing ? "airlock" : "upright", "standard", false);
    agent.update(dt, { time: this.time, tension: stare, lookAt: stare > 0.28 ? this.camera.position : null });
    this.lights.dim(1 - stare * 0.35 * (0.6 + 0.4 * Math.sin(this.time * 23)), [1, 1, 1], 1);

    const p = this.motes.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) < 0.4 ? 2 : p.getY(i) - dt * 0.03);
    p.needsUpdate = true;

    if (won) return { pos: [-0.2, 1.3, -0.35], look: [PIANO[0] + 0.02, 0.72, PIANO[2] + 0.12], fov: 40 };
    return this.watching ? { pos: [-0.2, 1.58, 0.55], look: [1.1, 1.05, -0.95], fov: 50 } : { pos: [-0.3, 1.62, 0.5], look: [-0.05, 0.78, -1.3], fov: 54 };
  }
}

/** A folded cloth with the fingers that hold it. */
function buildHand(): THREE.Group {
  const k = new Kit();
  const cloth = mat({ color: "#c9b98c", rough: 1, tex: "fabric" });
  const glove = mat({ color: "#30383c", rough: 0.85, tex: "fabric" });
  k.round(cloth, 0.17, 0.018, 0.13, 0.008, [0, 0.012, 0], [0, 8, 0]);
  k.round(cloth, 0.13, 0.02, 0.1, 0.008, [0.015, 0.026, 0.01], [3, -12, 4]);
  k.round(glove, 0.09, 0.035, 0.1, 0.016, [0.01, 0.054, 0.06], [18, 0, 0]);
  for (let i = 0; i < 4; i++) k.round(glove, 0.019, 0.02, 0.085, 0.009, [-0.028 + i * 0.024, 0.05 - Math.abs(i - 1.5) * 0.002, -0.015], [-8, 0, 0]);
  k.round(glove, 0.02, 0.02, 0.06, 0.009, [-0.052, 0.045, 0.045], [0, 34, 0]);
  k.cyl(mat({ color: "#26323a", rough: 0.95, tex: "fabric" }), 0.042, 0.055, 0.34, [0.03, 0.17, 0.2], [48, 0, 0]);
  return k.build();
}
