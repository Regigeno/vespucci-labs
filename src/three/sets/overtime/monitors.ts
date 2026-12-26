import * as THREE from "three";
import { damp, hash1, lerp, smooth } from "../../../gfx/palette";
import { AnomalyShift, type Anomaly, type OvertimeEvent } from "../../../sim/overtime";
import { Kit } from "../../kit";
import type { LightPreset } from "../../lights";
import { M, canvasTexture, mat } from "../../materials";
import type { View3D } from "../../View3D";
import { atHome, type Facility, type Shot } from "../../world/Facility";
import { crt, pipe, rack } from "../../world/props";
import { RoomSet } from "../RoomSet";
import { dressBay } from "./bay";
import { OvertimeRoom, type Gaze, type OvertimeInput } from "./OvertimeRoom";
import { CrtScreen, drawWave, screenTarget } from "./screen";

const LIGHT: LightPreset = {
  sky: "#6d6a88", ground: "#0f0d14", ambient: 0.3,
  key: { pos: [-1.6, 2.9, 1.5], target: [-0.3, 0.9, -1.1], color: "#b9c4de", power: 24, angle: 0.8, soft: 0.9 },
  points: [
    { pos: [-0.35, 1.35, 0.1], color: "#a7c9c4", power: 1.5, range: 4 },
    { pos: [2.5, 2.1, -3], color: "#9a5cff", power: 9, range: 7 },
    { pos: [2.2, 1.6, 0.3], color: "#7f8fb8", power: 1.8, range: 5 },
  ],
  fog: "#07060a", fogDensity: 0.055, exposure: 1.2, env: 0.3,
};

const COLS = [-0.79, 0.09];
const ROWS = [1.38, 0.72];
const BANK_Z = -1.05;

/** Station 4 from the four corners. Only one of the monitors is ever somewhere else. */
const OFFICE: Shot[] = [
  { pos: [-0.5, 1.75, 4.6], look: [0.1, 1.05, 0], fov: 54 },
  { pos: [3.05, 2.55, 4.6], look: [-0.5, 0.75, 1.1], fov: 58 },
  { pos: [-0.3, 1.8, 0.7], look: [-0.5, 1.2, 5.4], fov: 58 },
  { pos: [-2.4, 2.5, 4.4], look: [1.5, 0.8, 0.2], fov: 56 },
];

/** OT4. Cell 09, four monitors, and Inkling in the corner. */
export class MonitorRoom extends OvertimeRoom {
  readonly shift = new AnomalyShift();
  private readonly targets = Array.from({ length: AnomalyShift.SCREENS }, () => screenTarget(384, 288));
  private readonly screensOn = this.targets.map((t) => new CrtScreen(t.texture, { gain: 1.9, mono: 0.72, tint: "#d3ecdf" }));
  private readonly wave = canvasTexture(384, 288, (c, w, h) => drawWave(c, w, h, 0, 0));
  private readonly bay = new RoomSet(
    {
      sky: "#9fb0a4", ground: "#1d1a14", ambient: 0.6,
      key: { pos: [0, 3, -1], target: [0, 0, -2.6], color: "#ffe2b4", power: 60, angle: 1, soft: 0.8 },
      points: [{ pos: [0, 2.6, -4.6], color: "#a8c4b0", power: 9 }],
      fog: "#070806", fogDensity: 0.05,
    },
    62, [2.6, 2.75, 1.5], [-0.3, 0.7, -3.4], 512,
  );
  private next = 0;
  private wait = 0;
  private near = 0;
  private refused = -1;
  private refusedFor = 0;

  constructor(private readonly facility: Facility, shadowSize: number) {
    super("inkling", LIGHT, { pos: [-0.1, 1.42, 1.35], look: [0.12, 1.24, -1.1], fov: 54 }, shadowSize);
    const k = new Kit();
    const wall = mat({ color: "#3b3f49", rough: 0.9, tex: "concrete", bump: 1.2 });
    k.box(wall, 8, 3.1, 0.2, [0.4, 1.55, -3.7]);
    k.box(wall, 0.2, 3.1, 7, [-2.5, 1.55, -0.6]);
    k.box(wall, 0.2, 3.1, 7, [3.6, 1.55, -0.6]);
    k.box(M.floor(), 8, 0.1, 7, [0.4, -0.05, -0.6]);
    k.box(M.ceiling(), 8, 0.1, 7, [0.4, 3.15, -0.6]);
    // Shelf of monitors.
    for (const y of ROWS) k.box(M.steelDark(), 2, 0.035, 0.62, [-0.35, y - 0.018, BANK_Z - 0.05]);
    for (const x of [-1.34, 0.64]) for (const z of [-1.36, -0.84]) k.box(M.steelDark(), 0.045, 2.1, 0.045, [x, 1.05, z]);
    ROWS.forEach((y) => COLS.forEach((x) => crt(k, [x, y, BANK_Z], 0, 0.74, y === ROWS[0] ? M.plastic() : M.beige())));
    k.box(M.woodDark(), 2.2, 0.05, 0.5, [-0.35, 0.44, 0.1]);
    for (const x of [-1.3, 0.6]) k.box(M.steelDark(), 0.05, 0.42, 0.42, [x, 0.21, 0.1]);
    for (let i = 0; i < 7; i++) k.tube(M.rubber(), [[-1.2 + i * 0.3, 0.7, -1.4], [-1 + i * 0.32, 0.3, -1.6 - hash1(i) * 0.4], [0.4 + i * 0.3, 0.02, -1.7 - hash1(i * 3) * 0.8], [2.4, 0.02, -2.6 - i * 0.1]], 0.014);
    rack(k, [-2.1, 0, -2.2], 80, 51, 2.2);
    pipe(k, [-2.4, 2.9, -3.5], [3.5, 2.9, -3.5], 0.07, M.steelLight());
    // Ink on the wall behind it.
    for (let i = 0; i < 22; i++) k.cyl(M.black(), 0.05 + hash1(i * 7) * 0.2, 0.05 + hash1(i * 7) * 0.2, 0.004, [1.3 + hash1(i * 3.3) * 2.1, 0.5 + hash1(i * 5.1) * 2, -3.595], [90, 0, 0], 14);
    this.scene.add(k.build());

    let i = 0;
    for (const y of ROWS) for (const x of COLS) {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.43), this.screensOn[i].material);
      glass.position.set(x, y + 0.36, BANK_Z + 0.21);
      this.scene.add(glass);
      this.hotspots.push({ id: String(i), label: `${i + 1}`, key: String(i + 1), object: glass });
      i++;
    }
    const b = new Kit();
    this.bay.scene.add(...dressBay(b), b.build());
    this.agent.root.position.set(2.3, 0, -2.9);
  }

  status(): string {
    const { shift } = this;
    if (this.refusedFor > 0) return "That one is the office. Inkling is closer.";
    return `Wrong frames found: ${shift.found} of 5. Pick the monitor that is not showing the office. It creeps while you think.`;
  }

  protected play(dt: number): OvertimeEvent[] {
    return this.shift.tick(dt);
  }

  act(id: string): OvertimeEvent[] {
    const events = this.shift.pick(Number(id));
    if (events.includes("wrong")) {
      this.refused = Number(id);
      this.refusedFor = 1.6;
    }
    return events;
  }

  /** Refresh one monitor per call, so four live feeds cost one extra view. */
  screens(view: View3D, dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 1 / 26;
    const i = this.next;
    this.next = (this.next + 1) % this.targets.length;
    const odd = i === this.shift.odd || this.shift.result === "won";
    this.screensOn[i].texture = odd && this.shift.kind === "wave" && this.shift.result !== "won" ? this.wave : this.targets[i].texture;
    if (odd) this.drawOdd(view, this.targets[i], this.shift.result === "won" ? "cam10" : this.shift.kind, dt);
    else {
      this.facility.place({ locations: atHome() }, dt);
      const camera = this.facility.film(OFFICE[i], { hours: 3, tube: 0.9 }, dt);
      view.renderTo(this.targets[i], this.facility.scene, camera);
    }
  }

  private drawOdd(view: View3D, target: THREE.WebGLRenderTarget, kind: Anomaly, dt: number): void {
    const { facility } = this;
    if (kind === "wave") {
      if (!this.wave) return;
      const canvas = this.wave.image as HTMLCanvasElement;
      drawWave(canvas.getContext("2d")!, canvas.width, canvas.height, this.time, 0.7);
      this.wave.needsUpdate = true;
      return;
    }
    if (kind === "bay") {
      view.renderTo(target, this.bay.scene, this.bay.camera);
      return;
    }
    const node = kind === "piano" ? "cell_muse" : kind === "game" ? "cell_grok" : "cell_mercury";
    // The piano with nobody at it.
    facility.place({ locations: atHome(kind === "piano" ? { muse: "airlock" } : {}) }, dt);
    view.renderTo(target, facility.scene, facility.aimCctv(node));
  }

  protected stage(dt: number, _input: OvertimeInput): Gaze {
    const { shift, agent } = this;
    const won = shift.result === "won";
    this.refusedFor = Math.max(0, this.refusedFor - dt);
    this.screensOn.forEach((screen, i) => {
      const cut = won || (i === shift.odd && shift.kind === "cam10") ? 0.25 + 0.55 * Math.max(0, Math.sin(this.time * 2.2 + i)) ** 4 : 0.03;
      screen.update(this.time + i, shift.settling > 0 ? 1 : this.refusedFor > 0 && this.refused === i ? 0.5 : cut);
    });

    // It only ever moves in the dark between looks: the corner, the shelf, your shoulder.
    this.near += ((won ? 0 : shift.near) - this.near) * damp(2.4, dt);
    const n = this.near;
    agent.root.position.set(lerp(2.45, 0.98, n), 0, lerp(-3, -0.1, smooth(0, 1, n)));
    agent.root.rotation.y = Math.atan2(this.camera.position.x - agent.root.position.x, this.camera.position.z - agent.root.position.z);
    agent.setPose(n > 0.62 ? "lean" : n > 0.28 ? "airlock" : "cell", "standard", false);
    agent.update(dt, { time: this.time, tension: 0.2 + n * 0.8, lookAt: this.camera.position });
    this.lights.dim(1, [1 + Math.sin(this.time * 17) * 0.06, 1 + n * 0.4, 1 + n], 1);
    this.lights.points[1].position.set(agent.root.position.x + 0.5, 2.3, agent.root.position.z - 0.7);
    return { pos: [-0.1, 1.42, 1.35], look: [0.12, 1.24, -1.1], fov: 54 };
  }

  dispose(): void {
    super.dispose();
    this.bay.dispose();
    this.wave?.dispose();
    for (const t of this.targets) t.dispose();
  }
}
