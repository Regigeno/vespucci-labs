import * as THREE from "three";
import { damp, lerp } from "../../../gfx/palette";
import { DisposalShift, type OvertimeEvent } from "../../../sim/overtime";
import { Kit, mesh, type V3 } from "../../kit";
import type { LightPreset } from "../../lights";
import { M, canvasTexture, lightCone, mat } from "../../materials";
import { pipe, sign } from "../../world/props";
import { OvertimeRoom, clickBox, type Gaze, type OvertimeInput } from "./OvertimeRoom";

const LIGHT: LightPreset = {
  sky: "#9fb0a4", ground: "#1d1a14", ambient: 0.34,
  key: { pos: [0, 2.75, -0.35], target: [0, 0, -0.7], color: "#ffe2b4", power: 40, angle: 0.92, soft: 0.7 },
  points: [
    { pos: [-2.4, 2.1, -4], color: "#8fb09a", power: 5, range: 8 },
    { pos: [2.6, 1.6, -3.4], color: "#ff5a34", power: 2.6, range: 6 },
    { pos: [0, 1.5, 1.7], color: "#ffcf94", power: 1.2, range: 4 },
  ],
  fog: "#070806", fogDensity: 0.07, exposure: 1.15, env: 0.3,
};

const LINES = ["Bay clear of chassis", "Eight wipe stamps", "Lock count", "Margin note"];
const REST = { pos: [-0.36, 0.782, 0.17] as V3, tilt: -Math.PI / 2, turn: 0.16 };

/** The disposal bay without anyone in it. Overtime 4 shows it on a monitor. */
export function dressBay(k: Kit): THREE.Object3D[] {
  const wall = mat({ color: "#5d6660", rough: 0.92, tex: "concrete", bump: 1.2 });
  k.box(wall, 0.2, 3.2, 8.4, [-3.1, 1.6, -2]);
  k.box(wall, 0.2, 3.2, 8.4, [3.1, 1.6, -2]);
  k.box(wall, 6.4, 3.2, 0.2, [0, 1.6, -6.1]);
  k.box(wall, 6.4, 3.2, 0.2, [0, 1.6, 2.1]);
  k.box(M.floor(), 6.4, 0.1, 8.4, [0, -0.05, -2]);
  k.box(M.ceiling(), 6.4, 0.1, 8.4, [0, 3.25, -2]);
  // Incinerator hatch at the end, and the rail the bodies come in on.
  k.box(M.steelDark(), 1.9, 1.9, 0.16, [0, 1.15, -5.95]);
  k.box(M.black(), 1.35, 1.3, 0.05, [0, 1.12, -5.85]);
  for (let i = 0; i < 7; i++) k.box(M.steel(), 1.35, 0.06, 0.05, [0, 0.58 + i * 0.18, -5.82]);
  for (const x of [-1.02, 1.02]) k.box(M.hazard(), 0.1, 2.1, 0.04, [x, 1.1, -5.86]);
  k.box(M.steelLight(), 0.12, 0.08, 7.6, [0, 3.06, -2.2]);
  for (let i = 0; i < 5; i++) {
    const z = -1.4 - i * 0.95;
    const x = i % 2 ? 0.95 : -1.05;
    pipe(k, [x, 3.2, z], [x, 2.25 - (i % 3) * 0.2, z], 0.011, M.steelLight());
    k.add(new THREE.TorusGeometry(0.07, 0.013, 8, 16, Math.PI * 1.45), M.steelLight(), [x, 2.18 - (i % 3) * 0.2, z], [0, i * 40, 110]);
  }
  // Eight empty body racks.
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const z = -1.5 - (i % 4) * 1.12;
    k.at([side * 2.86, 0, z], side < 0 ? 90 : -90, () => {
      k.box(M.steelDark(), 0.86, 2.2, 0.05, [0, 1.15, -0.1]);
      for (const x of [-0.42, 0.42]) k.box(M.steel(), 0.05, 2.25, 0.16, [x, 1.13, 0]);
      for (const y of [0.55, 1.1, 1.62]) k.box(M.rubber(), 0.74, 0.045, 0.02, [0, y, 0.02]);
      k.box(M.paper(), 0.17, 0.11, 0.006, [0, 2.02, 0.0]);
    });
  }
  k.box(M.grate(), 1.1, 0.02, 4.2, [0, 0.006, -3.4]);
  pipe(k, [-2.95, 0, -5.6], [-2.95, 3.2, -5.6], 0.07);
  pipe(k, [2.95, 2.7, -5.8], [2.95, 2.7, 2], 0.06, M.steelLight());
  k.round(M.steelDark(), 0.36, 0.52, 0.5, 0.03, [2.55, 0.26, 0.2]);
  const name = sign("DISPOSAL BAY", 1.5, 0.34, { bg: "#a8842c", size: 0.44, sub: "ALL CHASSIS MUST BE STAMPED WIPED" });
  name.position.set(0, 2.45, -5.98);
  const stamp = sign("8 / 8 WIPED", 0.86, 0.3, { bg: "#cfc8b6", fg: "#8d2a1e", size: 0.5 });
  stamp.position.set(-1.9, 1.7, -5.98);
  stamp.rotation.z = 0.05;
  return [name, stamp];
}

/** OT1. A checklist, a table, and GPT in the chair on the other side of it. */
export class BayRoom extends OvertimeRoom {
  readonly shift = new DisposalShift();
  private readonly board = new THREE.Group();
  private readonly lampRig = new THREE.Group();
  private readonly hit: THREE.Mesh;
  private readonly page: THREE.CanvasTexture | null;
  private raised = 0;
  private reading = false;
  private drawn = "";
  private readonly spot = new THREE.Vector3(0, 0, -1.75);
  private rows = 0;

  constructor(shadowSize: number) {
    super("gpt", LIGHT, { pos: [0, 1.42, 1.25], look: [0, 0.94, -1.4], fov: 54 }, shadowSize);
    const k = new Kit();
    this.scene.add(...dressBay(k));
    k.box(M.steelLight(), 1.9, 0.04, 0.78, [0, 0.755, 0.2]);
    for (const x of [-0.86, 0.86]) for (const z of [-0.12, 0.52]) k.box(M.steelDark(), 0.05, 0.74, 0.05, [x, 0.37, z]);
    k.box(M.steelDark(), 1.8, 0.03, 0.66, [0, 0.24, 0.2]);
    k.cyl(M.steelLight(), 0.05, 0.05, 0.1, [0.62, 0.825, 0.08]);
    k.round(mat({ color: "#8d2a1e", rough: 0.5 }), 0.075, 0.05, 0.05, 0.01, [0.42, 0.8, 0.36], [0, 24, 0]);
    k.box(M.wood(), 0.03, 0.07, 0.03, [0.42, 0.85, 0.36], [0, 24, 0]);
    // The chair it was left in.
    k.box(M.steelDark(), 0.5, 0.05, 0.5, [0, 0.46, -1.78]);
    k.box(M.steelDark(), 0.5, 0.62, 0.04, [0, 0.82, -2.04]);
    for (const x of [-0.23, 0.23]) for (const z of [-2, -1.56]) k.box(M.steelDark(), 0.035, 0.46, 0.035, [x, 0.23, z]);
    this.scene.add(k.build());

    this.page = canvasTexture(560, 760, () => {});
    const sheet = mesh(new THREE.PlaneGeometry(0.235, 0.32), new THREE.MeshStandardMaterial({ map: this.page, roughness: 0.9 }), [0, -0.008, 0.007]);
    const b = new Kit();
    b.round(M.wood(), 0.26, 0.36, 0.008, 0.004, [0, 0, 0]);
    b.round(M.steelLight(), 0.1, 0.03, 0.02, 0.006, [0, 0.164, 0.01]);
    this.board.add(b.build(), sheet);
    this.scene.add(this.board);
    // A bit bigger than the clipboard, so it is easy to grab.
    this.hit = clickBox(0.4, 0.5, 0.1, [0, 0, 0]);
    this.board.add(this.hit);

    const l = new Kit();
    l.cyl(M.steelDark(), 0.05, 0.24, 0.16, [0, 0, 0]);
    l.ball(M.lamp("#ffe0ab", 3), 0.055, [0, -0.06, 0]);
    pipe(l, [0, 0.05, 0], [0, 0.6, 0], 0.008, M.black());
    const cone = lightCone("#ffdca8", 0.16, 1.5, 2.3, 0.07);
    cone.position.y = -0.07;
    this.lampRig.add(l.build({ cast: false }), cone);
    this.lampRig.position.set(0, 2.7, -0.35);
    this.scene.add(this.lampRig);
    this.write();
  }

  status(): string {
    if (this.shift.moving) return this.reading ? "GPT is moving. Let go of the clipboard." : "Watching it. It goes back.";
    return `Checklist ${this.shift.lines} of 4. Hold the clipboard, or Space, to read. Let go when it moves.`;
  }

  protected play(dt: number, input: OvertimeInput): OvertimeEvent[] {
    if (this.shift.result !== "playing") return [];
    // Once lifted, the clipboard stays up until the button is released.
    const onBoard = input.down && (this.reading || this.over(this.hit, input) !== null);
    this.reading = input.hold || onBoard;
    return this.shift.tick(dt, this.reading);
  }

  protected stage(dt: number, _input: OvertimeInput): Gaze {
    const { shift, agent } = this;
    const won = shift.result === "won";
    this.raised += ((this.reading || won ? 1 : 0) - this.raised) * damp(9, dt);
    const r = this.raised;
    this.board.position.set(lerp(REST.pos[0], -0.03, r), lerp(REST.pos[1], won ? 1.21 : 1.13, r), lerp(REST.pos[2], 0.79, r));
    this.board.rotation.set(lerp(REST.tilt, -0.42, r), 0, lerp(REST.turn, 0.03, r));
    this.write();

    // Slumped, sitting up, standing, leaning over the table, then at arm's length.
    const threat = won ? 0.1 : shift.threat;
    const step = threat < 0.32 ? 0 : threat < 0.5 ? 1 : threat < 0.68 ? 2 : threat < 0.85 ? 3 : 4;
    const z = [-1.75, -1.75, -1.2, -0.5, -0.28][step];
    this.spot.z += (z - this.spot.z) * damp(5, dt);
    const jerk = shift.moving ? Math.sin(this.time * 38) * 0.012 : 0;
    agent.root.position.set(jerk, 0, this.spot.z);
    agent.root.rotation.y = jerk * 2;
    agent.setPose((["slumped", "upright", "airlock", "lean", "lean"] as const)[step], "standard", false);
    agent.update(dt, { time: this.time, tension: shift.moving ? 0.95 : threat * 0.7, lookAt: step > 0 || shift.moving ? this.camera.position : null });

    // The lamp stutters whenever it moves, so there is something to see over the top of the page.
    this.lamp = shift.moving ? (Math.sin(this.time * 47) > -0.2 ? 0.75 : 0.18) : 1;
    this.lampRig.rotation.z = Math.sin(this.time * 1.3) * (0.03 + (shift.moving ? 0.05 : 0));
    this.lights.dim(this.lamp, [1, shift.moving ? 2.4 : 1, 0.6 + r * 1.6], 0.9);
    return {
      pos: [0, 1.42, 1.25],
      look: [0, lerp(0.94, 0.86, r), -1.4 + r * 0.7],
      fov: lerp(54, 47, r),
    };
  }

  private write(): void {
    const page = this.page;
    const { lines, fill, result } = this.shift;
    const state = `${lines}|${Math.floor(fill * 24)}|${result}`;
    if (!page || state === this.drawn) return;
    this.drawn = state;
    this.rows = lines;
    const canvas = page.image as HTMLCanvasElement;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#e4d8bb";
    c.fillRect(0, 0, 560, 760);
    c.fillStyle = "rgba(110,80,40,0.10)";
    c.beginPath();
    c.arc(440, 640, 70, 0, 7);
    c.fill();
    c.fillStyle = "#26211b";
    c.font = '700 40px "Helvetica Neue", Arial, sans-serif';
    c.fillText("DISPOSAL BAY", 40, 84);
    c.font = '500 21px "Helvetica Neue", Arial, sans-serif';
    c.fillText("Vespucci Labs · Form 8-W · after hours", 40, 118);
    c.fillRect(40, 138, 480, 3);
    LINES.forEach((text, i) => {
      const y = 196 + i * 92;
      c.strokeStyle = c.fillStyle = "#26211b";
      c.lineWidth = 3;
      c.strokeRect(42, y, 34, 34);
      c.font = '500 29px "Helvetica Neue", Arial, sans-serif';
      c.fillText(text, 96, y + 28);
      if (i < this.rows) {
        c.strokeStyle = "#8d2a1e";
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(47, y + 17);
        c.lineTo(58, y + 30);
        c.lineTo(80, y - 8);
        c.stroke();
      } else if (i === this.rows) {
        c.fillStyle = "rgba(38,33,27,0.16)";
        c.fillRect(96, y + 44, 420, 9);
        c.fillStyle = "#8d2a1e";
        c.fillRect(96, y + 44, 420 * fill, 9);
      }
    });
    if (lines >= 4) {
      c.save();
      c.translate(66, 662);
      c.rotate(-0.07);
      c.fillStyle = "#2b3f6b";
      c.font = "italic 600 34px Georgia, serif";
      c.fillText("He never clocked out.", 0, 0);
      c.restore();
    }
    page.needsUpdate = true;
  }
}
