import * as THREE from "three";
import { damp, lerp } from "../../../gfx/palette";
import { SoundShift, type OvertimeEvent } from "../../../sim/overtime";
import { Kit, mesh } from "../../kit";
import type { LightPreset } from "../../lights";
import { M, canvasTexture, lightCone, mat, ownMat } from "../../materials";
import { pipe, rack, sign, tubeFitting } from "../../world/props";
import type { View3D } from "../../View3D";
import { OvertimeRoom, type Gaze, type OvertimeInput } from "./OvertimeRoom";
import { CrtScreen, drawWave } from "./screen";

const LIGHT: LightPreset = {
  sky: "#8ea69a", ground: "#14180f", ambient: 0.32,
  key: { pos: [0.2, 3.1, -0.5], target: [0, 0.6, -1.7], color: "#e6f2d8", power: 70, angle: 0.8, soft: 0.75 },
  points: [
    { pos: [0, 1.35, 0.75], color: "#a8ffcf", power: 0.9, range: 3 },
    { pos: [-2.4, 2, -3], color: "#59e08c", power: 5, range: 8 },
    { pos: [2.4, 1.6, -2.4], color: "#ffa95e", power: 3.4, range: 7 },
  ],
  fog: "#060805", fogDensity: 0.06, exposure: 1.15, env: 0.3,
};

const SEAT_Z = -1.75;

/** OT3. Nemotron on the maintenance cradle, a tape, and two buttons. */
export class CradleRoom extends OvertimeRoom {
  readonly shift = new SoundShift();
  private readonly scope = new CrtScreen(null, { gain: 1.4 });
  private readonly trace: THREE.CanvasTexture | null;
  private readonly shockKey = new THREE.Group();
  private readonly logKey = new THREE.Group();
  private readonly pips: THREE.MeshStandardMaterial[] = [];
  private readonly clamps: THREE.MeshStandardMaterial[] = [];
  private readonly reels: THREE.Group[] = [];
  private readonly arcs: THREE.LineSegments;
  private zap = 0;
  private press = { shock: 0, log: 0 };
  private z = SEAT_Z;
  private results: Array<boolean | null> = [];

  constructor(shadowSize: number) {
    super("nemotron", LIGHT, { pos: [0, 1.5, 1.35], look: [0, 1.06, -1.6], fov: 52 }, shadowSize);
    const k = new Kit();
    const wall = mat({ color: "#4c564f", rough: 0.9, tex: "concrete", bump: 1.2 });
    k.box(wall, 7, 3.4, 0.2, [0, 1.7, -4.1]);
    k.box(wall, 0.2, 3.4, 7, [-3.2, 1.7, -0.8]);
    k.box(wall, 0.2, 3.4, 7, [3.2, 1.7, -0.8]);
    k.box(wall, 7, 3.4, 0.2, [0, 1.7, 2.6]);
    k.box(M.floor(), 7, 0.1, 7, [0, -0.05, -0.8]);
    k.box(M.ceiling(), 7, 0.1, 7, [0, 3.45, -0.8]);
    k.box(M.grate(), 2.4, 0.03, 2, [0, 0.015, SEAT_Z]);
    // Cradle: a steel seat inside a gantry, with a coil either side.
    k.round(M.steelDark(), 0.95, 0.14, 0.8, 0.02, [0, 0.42, SEAT_Z - 0.05]);
    k.box(M.steelDark(), 0.7, 0.4, 0.6, [0, 0.2, SEAT_Z - 0.05]);
    k.round(M.steelDark(), 0.9, 1.3, 0.12, 0.02, [0, 1.1, SEAT_Z - 0.5]);
    for (const s of [-1, 1]) {
      k.box(M.steel(), 0.14, 2.7, 0.2, [s * 1.15, 1.35, SEAT_Z - 0.3]);
      k.box(M.hazard(), 0.03, 2.2, 0.21, [s * 1.07, 1.3, SEAT_Z - 0.3]);
      k.cyl(M.steelDark(), 0.13, 0.17, 0.5, [s * 1.15, 1.2, SEAT_Z + 0.02], [90, 0, 0]);
      for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.15, 0.016, 8, 22), M.brass(), [s * 1.15, 1.2, SEAT_Z - 0.12 + i * 0.07]);
      k.ball(M.steelLight(), 0.085, [s * 1.15, 1.2, SEAT_Z + 0.34]);
      k.tube(M.rubber(), [[s * 1.15, 2.6, SEAT_Z - 0.2], [s * 0.9, 2.2, SEAT_Z + 0.3], [s * 0.5, 2.5, SEAT_Z - 0.1], [s * 0.3, 1.9, SEAT_Z - 0.35]], 0.026);
      k.tube(M.rubber(), [[s * 1.1, 0.2, SEAT_Z], [s * 0.9, 0.03, -0.9], [s * 0.5, 0.03, -0.2], [s * 0.35, 0.3, 0.3]], 0.024);
    }
    k.box(M.steel(), 2.45, 0.18, 0.24, [0, 2.75, SEAT_Z - 0.3]);
    rack(k, [-2.6, 0, -3.5], 28, 31, 2.3);
    rack(k, [2.55, 0, -3.55], -24, 37, 2.3);
    tubeFitting(k, [0, 3.36, -2.6], 0, 1.4);
    pipe(k, [-3.1, 3.1, -3.95], [3.1, 3.1, -3.95], 0.08, M.steelLight());
    // Console in front of the player.
    k.round(M.steelDark(), 1.9, 0.09, 0.62, 0.02, [0, 0.82, 0.42], [12, 0, 0]);
    k.box(M.steelDark(), 1.8, 0.75, 0.42, [0, 0.4, 0.34]);
    k.round(M.steel(), 0.5, 0.36, 0.2, 0.02, [0, 1.0, 0.19]);
    k.round(M.black(), 0.44, 0.29, 0.02, 0.01, [0, 1.005, 0.292]);
    k.round(M.steelLight(), 0.24, 0.012, 0.24, 0.006, [0.46, 0.872, 0.44], [12, 0, 0]);
    k.round(M.steelLight(), 0.24, 0.012, 0.24, 0.006, [-0.46, 0.872, 0.44], [12, 0, 0]);
    k.round(mat({ color: "#2b2f31", rough: 0.45 }), 0.34, 0.07, 0.24, 0.012, [-0.8, 0.9, 0.28], [12, 0, 0]);
    this.scene.add(k.build());

    this.trace = canvasTexture(320, 210, (c, w, h) => drawWave(c, w, h, 0, 0));
    this.scope.texture = this.trace;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.255), this.scope.material);
    glass.position.set(0, 1.005, 0.304);
    this.scene.add(glass);

    this.button(this.shockKey, 0.46, "#a5231a", "#ff3a22");
    this.button(this.logKey, -0.46, "#2f6b45", "#46e07f");
    const flat = -Math.PI / 2 + 0.21;
    for (const [text, x, bg] of [["SHOCK", 0.46, "#8d2a1e"], ["LOG QUIET", -0.46, "#2c4f39"]] as const) {
      const plate = sign(text, 0.22, 0.05, { bg, fg: "#efe6d2", size: 0.6 });
      plate.position.set(x, 0.843, 0.6);
      plate.rotation.x = flat;
      this.scene.add(plate);
    }
    for (let i = 0; i < 2; i++) {
      const reel = new THREE.Group();
      const r = new Kit();
      r.cyl(mat({ color: "#2c1a12", rough: 0.5 }), 0.045, 0.045, 0.01, [0, 0, 0], [0, 0, 0], 26);
      for (let a = 0; a < 3; a++) r.box(M.steelLight(), 0.125, 0.003, 0.014, [0, 0.007, 0], [0, a * 60, 0]);
      reel.add(r.build());
      reel.position.set(-0.88 + i * 0.16, 0.95, 0.26);
      reel.rotation.x = 0.21;
      this.reels.push(reel);
      this.scene.add(reel);
    }
    for (let i = 0; i < this.shift.checks.length; i++) {
      const m = ownMat({ color: "#14180f", emissive: "#46e07f", glow: 0 });
      this.pips.push(m);
      this.scene.add(mesh(new THREE.SphereGeometry(0.014, 12, 8), m, [-0.1 + i * 0.05, 0.876, 0.4]));
    }
    // One clamp lamp per strike left.
    for (let i = 0; i < 3; i++) {
      const m = ownMat({ color: "#180805", emissive: "#46e07f", glow: 1.6 });
      this.clamps.push(m);
      this.scene.add(mesh(new THREE.BoxGeometry(0.2, 0.05, 0.04), m, [-0.4 + i * 0.4, 2.75, SEAT_Z - 0.16]));
    }
    const arc = new THREE.BufferGeometry();
    arc.setAttribute("position", new THREE.BufferAttribute(new Float32Array(4 * 14 * 2 * 3), 3));
    this.arcs = new THREE.LineSegments(arc, new THREE.LineBasicMaterial({ color: "#d9f2ff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.arcs.frustumCulled = false;
    this.arcs.visible = false;
    this.scene.add(this.arcs);
    const cone = lightCone("#dff0d0", 0.2, 1.6, 2.9, 0.06);
    cone.position.set(0.1, 3.2, -1.4);
    this.scene.add(cone);

    this.hotspots.push({ id: "log", label: "Log it: quiet [L]", key: "l", object: this.logKey }, { id: "shock", label: "Shock [S]", key: "s", object: this.shockKey });
  }

  private button(group: THREE.Group, x: number, color: string, ring: string): void {
    const k = new Kit();
    k.cyl(M.steelDark(), 0.085, 0.09, 0.03, [0, 0, 0], [0, 0, 0], 28);
    k.cyl(M.lamp(ring, 0.8), 0.078, 0.078, 0.006, [0, 0.017, 0], [0, 0, 0], 28);
    k.cyl(mat({ color, rough: 0.3 }), 0.062, 0.066, 0.045, [0, 0.036, 0], [0, 0, 0], 28);
    k.ball(mat({ color, rough: 0.3 }), 0.062, [0, 0.056, 0], [1, 0.32, 1]);
    group.add(k.build());
    group.position.set(x, 0.885, 0.44);
    group.rotation.x = 0.21;
    this.scene.add(group);
  }

  status(): string {
    const { shift } = this;
    if (shift.answered) return this.results[shift.round] ? "Logged." : "Wrong call. It works a clamp loose.";
    if (shift.moving) return "It moved. Shock it.";
    return `Sound check ${Math.min(5, shift.round + 1)} of 5. Watch it and the scope. Shock only if it moves.`;
  }

  protected play(dt: number): OvertimeEvent[] {
    return this.note(this.shift.tick(dt));
  }

  act(id: string): OvertimeEvent[] {
    this.press[id as "shock" | "log"] = 1;
    return this.note(this.shift.answer(id === "shock"));
  }

  private note(events: OvertimeEvent[]): OvertimeEvent[] {
    if (events.includes("shock") || events.includes("logged")) this.results[this.shift.round] = !events.includes("wrong");
    if (events.includes("shock")) this.zap = 0.55;
    return events;
  }

  screens(_view: View3D, _dt: number): void {
    if (!this.trace) return;
    const canvas = this.trace.image as HTMLCanvasElement;
    const level = this.shift.result === "won" ? 0.7 + 0.3 * Math.sin(this.time * 3) : this.zap > 0 ? 1.2 : this.shift.moving ? 0.8 : 0.03;
    drawWave(canvas.getContext("2d")!, canvas.width, canvas.height, this.time, level, this.shift.result === "won" ? "#ffcf6b" : "#7dffb0");
    this.trace.needsUpdate = true;
    this.scope.update(this.time, this.zap > 0 ? 0.35 : 0);
  }

  protected stage(dt: number, _input: OvertimeInput): Gaze {
    const { shift, agent } = this;
    const won = shift.result === "won";
    this.zap = Math.max(0, this.zap - dt);
    for (const id of ["shock", "log"] as const) {
      this.press[id] = Math.max(0, this.press[id] - dt * 5);
      (id === "shock" ? this.shockKey : this.logKey).position.y = 0.885 - this.press[id] * 0.018;
    }
    this.reels.forEach((r) => (r.rotation.y -= dt * (shift.answered ? 0 : 2.4)));
    this.pips.forEach((m, i) => {
      const done = this.results[i];
      m.emissive.set(done === false ? "#ff3a22" : "#46e07f");
      m.emissiveIntensity = done !== undefined ? 1.7 : i === shift.round ? 0.7 + 0.6 * Math.sin(this.time * 8) : 0;
    });
    this.clamps.forEach((m, i) => {
      m.emissive.set(i < shift.strikes ? "#ff3a22" : "#46e07f");
      m.emissiveIntensity = i < shift.strikes ? 1.2 + Math.sin(this.time * 11) * 0.8 : 1.2;
    });

    // Every wrong call gets it further out of the seat.
    const moving = shift.moving;
    const shocked = this.zap > 0;
    const stage = won ? 0 : shift.strikes;
    const z = stage >= 2 ? -1.05 : SEAT_Z;
    this.z += (z - this.z) * damp(3, dt);
    const shiver = shocked ? 0.022 : moving ? 0.007 : 0;
    agent.root.position.set((Math.random() - 0.5) * shiver, stage >= 2 ? 0.03 : lerp(-0.06, -0.04, stage), this.z);
    agent.root.rotation.y = (Math.random() - 0.5) * shiver * 2;
    agent.setPose(stage >= 2 ? (moving ? "lean" : "airlock") : stage === 1 || (moving && shift.listen < 1.9) ? "upright" : "slumped", "standard", false);
    agent.update(dt, { time: this.time, tension: shocked ? 1 : moving ? 0.8 : stage * 0.25, lookAt: moving || stage > 0 ? this.camera.position : null });

    this.drawArcs(shocked);
    const [near, green, amber] = this.lights.points;
    this.lamp = shocked ? (Math.random() > 0.4 ? 0.3 : 1.3) : moving ? 0.75 + 0.25 * Math.sin(this.time * 31) : 1;
    this.lights.dim(this.lamp, [1, moving ? 1.8 : 1, 1], 0.9);
    if (shocked) {
      for (const [light, x] of [[green, -0.8], [amber, 0.8]] as const) {
        light.position.set(x, 1.3, SEAT_Z + 0.5);
        light.color.set("#a9dcff");
        light.intensity = Math.random() * 26;
      }
    }
    near.intensity *= moving ? 1.6 : 1;
    return won ? { pos: [0, 1.36, 1.0], look: [0, 1.0, -0.4], fov: 40 } : { pos: [0, 1.5, 1.35], look: [0, 1.06, -1.6], fov: 52 };
  }

  private drawArcs(on: boolean): void {
    this.arcs.visible = on;
    if (!on) return;
    const p = this.arcs.geometry.attributes.position as THREE.BufferAttribute;
    let i = 0;
    for (let a = 0; a < 4; a++) {
      const side = a % 2 ? 1 : -1;
      const end = [side * 0.25 + (Math.random() - 0.5) * 0.3, 0.9 + Math.random() * 0.6, this.z + 0.25];
      let last = [side * 1.15, 1.2, SEAT_Z + 0.34];
      for (let s = 1; s <= 14; s++) {
        const u = s / 14;
        const jag = 0.11 * Math.sin(u * Math.PI);
        const next = [
          lerp(side * 1.15, end[0], u) + (Math.random() - 0.5) * jag,
          lerp(1.2, end[1], u) + (Math.random() - 0.5) * jag * 2,
          lerp(SEAT_Z + 0.34, end[2], u) + (Math.random() - 0.5) * jag,
        ];
        p.setXYZ(i++, last[0], last[1], last[2]);
        p.setXYZ(i++, next[0], next[1], next[2]);
        last = next;
      }
    }
    p.needsUpdate = true;
  }

  dispose(): void {
    super.dispose();
    this.trace?.dispose();
  }
}
