import * as THREE from "three";
import { damp, hash1, smooth } from "../../../gfx/palette";
import { ArcadeShift, DOORWAY, type OvertimeEvent } from "../../../sim/overtime";
import { createAgent, type AgentModel } from "../../agents";
import { Kit, disposeTree } from "../../kit";
import type { LightPreset } from "../../lights";
import { M, canvasTexture, mat } from "../../materials";
import { makeCamera, type View3D } from "../../View3D";
import { crt, pipe } from "../../world/props";
import { OvertimeRoom, clickBox, type Gaze, type OvertimeInput } from "./OvertimeRoom";
import { CrtScreen, screenTarget } from "./screen";

const LIGHT: LightPreset = {
  sky: "#74618c", ground: "#120d16", ambient: 0.26,
  key: { pos: [-1.6, 2.8, 1.2], target: [-0.7, 0.6, -0.9], color: "#d8b8ff", power: 20, angle: 0.75, soft: 0.9 },
  points: [
    { pos: [-0.5, 1.3, 0], color: "#7be3ff", power: 1.6, range: 4 },
    { pos: [1.7, 2, -4.7], color: "#8d78c9", power: 7, range: 6 },
    { pos: [1.2, 1.7, -0.4], color: "#e8f3ff", power: 0, range: 7 },
  ],
  fog: "#08060b", fogDensity: 0.06, exposure: 1.2, env: 0.3,
};

const DOOR_X = 1.45;
const DOOR_Z = -2.3;

/** OT5. Grok's game on the screen in front of you, a dark doorway to the right, and a flash with three charges. */
export class ArcadeRoom extends OvertimeRoom {
  readonly shift = new ArcadeShift();
  private readonly game = new ReplayGame();
  private readonly screen = new CrtScreen(this.game.target.texture, { gain: 1.5 });
  private readonly grok = createAgent("grok");
  private readonly charges: THREE.Mesh[] = [];
  private flashed = 0;
  private x = DOOR_X + 0.6;
  private z = DOOR_Z - 1.4;

  constructor(shadowSize: number) {
    super("inkling", LIGHT, { pos: [-0.05, 1.32, 1.25], look: [0.22, 1.08, -1.1], fov: 54 }, shadowSize);
    const k = new Kit();
    const wall = mat({ color: "#443f4e", rough: 0.9, tex: "concrete", bump: 1.2 });
    k.box(wall, 3.6, 3, 0.2, [-0.85, 1.5, DOOR_Z - 0.1]);
    k.box(wall, 1.6, 3, 0.2, [2.75, 1.5, DOOR_Z - 0.1]);
    k.box(wall, 1, 0.75, 0.2, [DOOR_X, 2.63, DOOR_Z - 0.1]);
    k.box(wall, 0.2, 3, 6, [-2.6, 1.5, 0]);
    k.box(wall, 0.2, 3, 6, [3, 1.5, 0]);
    k.box(M.floor(), 6, 0.1, 9, [0.2, -0.05, -1.5]);
    k.box(M.ceiling(), 6, 0.1, 9, [0.2, 3.05, -1.5]);
    for (const x of [-0.56, 0.56]) k.box(M.steelDark(), 0.1, 2.3, 0.28, [DOOR_X + x, 1.15, DOOR_Z - 0.08]);
    k.box(M.steelDark(), 1.22, 0.1, 0.28, [DOOR_X, 2.29, DOOR_Z - 0.08]);
    k.box(M.hazard(), 1, 0.01, 0.16, [DOOR_X, 0.006, DOOR_Z + 0.1]);
    // Passage behind it.
    k.box(M.concreteDark(), 0.1, 3, 3.6, [DOOR_X - 1, 1.5, DOOR_Z - 2]);
    k.box(M.concreteDark(), 0.1, 3, 3.6, [DOOR_X + 1, 1.5, DOOR_Z - 2]);
    k.box(M.concreteDark(), 2.2, 3, 0.1, [DOOR_X, 1.5, DOOR_Z - 3.6]);
    // Desk, the set, a pad, cartridges.
    k.round(M.woodDark(), 1.9, 0.05, 0.85, 0.012, [-0.6, 0.72, -0.35]);
    for (const x of [-1.48, 0.28]) k.box(M.steelDark(), 0.05, 0.7, 0.75, [x, 0.35, -0.35]);
    crt(k, [-0.55, 0.745, -0.5], 6, 0.92, M.plastic());
    k.round(M.black(), 0.24, 0.035, 0.12, 0.016, [-0.36, 0.765, 0.0], [0, -12, 0]);
    k.cyl(mat({ color: "#a5231a", rough: 0.3 }), 0.016, 0.016, 0.014, [-0.3, 0.788, 0.0]);
    k.box(mat({ color: "#30353a", rough: 0.5 }), 0.055, 0.008, 0.02, [-0.42, 0.784, 0.02], [0, -12, 0]);
    k.tube(M.rubber(), [[-0.36, 0.76, -0.06], [-0.2, 0.75, -0.12], [-0.12, 0.75, -0.3], [-0.3, 0.76, -0.5]], 0.007);
    for (let i = 0; i < 4; i++) k.round(mat({ color: ["#5a4a7c", "#3f5a63", "#6d3b2f", "#4a4f57"][i], rough: 0.6 }), 0.1, 0.02, 0.12, 0.004, [0.14 + i * 0.012, 0.756 + i * 0.021, -0.2], [0, i * 13, 0]);
    k.cyl(M.beige(), 0.036, 0.032, 0.09, [-1.3, 0.79, -0.12]);
    for (let i = 0; i < 6; i++) k.box(mat({ color: ["#6b4aa0", "#b04a32", "#3f7b86"][i % 3], rough: 0.9 }), 0.34, 0.5, 0.006, [-2.15 + i * 0.44, 1.75 + (i % 2) * 0.22, DOOR_Z + 0.006], [0, 0, hash1(i) * 8 - 4]);
    pipe(k, [-2.5, 2.85, DOOR_Z + 0.12], [2.9, 2.85, DOOR_Z + 0.12], 0.05, M.steelLight());
    // Flash unit clamped to the desk edge, pointing at the doorway.
    pipe(k, [0.3, 0.74, -0.45], [0.3, 1.0, -0.45], 0.012, M.steelLight());
    k.round(M.steelDark(), 0.2, 0.13, 0.1, 0.02, [0.32, 1.06, -0.46], [0, -148, 0]);
    k.round(M.steelLight(), 0.17, 0.1, 0.02, 0.01, [0.348, 1.06, -0.504], [0, -148, 0]);
    this.scene.add(k.build());

    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.54), this.screen.material);
    glass.position.set(-0.55 + Math.sin(0.105) * 0.262, 1.19, -0.5 + Math.cos(0.105) * 0.262);
    glass.rotation.y = 0.105;
    this.scene.add(glass);
    for (let i = 0; i < 3; i++) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), M.led("#dff2ff"));
      lamp.position.set(0.28 + i * 0.035, 1.145, -0.43 + i * 0.004);
      this.charges.push(lamp);
      this.scene.add(lamp);
    }

    this.grok.root.position.set(-1.62, 0, -0.95);
    this.grok.root.rotation.y = 0.62;
    this.scene.add(this.grok.root);
    const door = clickBox(1, 2.2, 0.04, [DOOR_X, 1.12, DOOR_Z + 0.04]);
    this.scene.add(door);
    this.hotspots.push({ id: "hit", label: "Hit [Space]", key: " ", object: glass }, { id: "flash", label: "Flash [F]", key: "f", object: door });
  }

  status(): string {
    const { shift } = this;
    const door = ["The doorway is empty.", "Something is at the edge of the door.", "It is standing there. Flash it.", "It is in the room."][shift.phase];
    const left = `Hits ${shift.hits} of 6 · Flashes ${shift.flashes}`;
    return shift.approach >= ArcadeShift.APPROACHES ? `It has given up. Finish the game. ${left}` : `${door} ${left}`;
  }

  protected play(dt: number): OvertimeEvent[] {
    return this.shift.tick(dt);
  }

  act(id: string): OvertimeEvent[] {
    const events = id === "hit" ? this.shift.hit() : this.shift.flash();
    if (events.includes("progress")) this.game.strike();
    if (events.includes("spent")) this.flashed = 1;
    return events;
  }

  screens(view: View3D, dt: number): void {
    this.game.render(view, dt, this.shift);
  }

  protected stage(dt: number, _input: OvertimeInput): Gaze {
    const { shift, agent, grok } = this;
    const won = shift.result === "won";
    this.flashed = Math.max(0, this.flashed - dt * 2.6);
    this.screen.update(this.time, won ? 0.12 : 0.02);
    this.charges.forEach((lamp, i) => (lamp.visible = i < shift.flashes));

    const door = DOORWAY[shift.phase];
    const spot = door === "absent" ? [DOOR_X + 0.75, DOOR_Z - 1.6] : door === "peeking" ? [DOOR_X + 0.5, DOOR_Z - 0.42] : door === "watching" ? [DOOR_X, DOOR_Z - 0.12] : [DOOR_X - 0.45, DOOR_Z + 1.35];
    const k = damp(door === "absent" ? 9 : 6, dt);
    this.x += (spot[0] - this.x) * k;
    this.z += (spot[1] - this.z) * k;
    agent.root.position.set(this.x, 0, this.z);
    agent.root.rotation.y = Math.atan2(this.camera.position.x - this.x, this.camera.position.z - this.z);
    agent.setPose(door === "peeking" ? "peek" : door === "inside" ? "lean" : "airlock", "standard", false);
    agent.root.visible = !(door === "absent" && this.z < DOOR_Z - 1.3);
    agent.update(dt, { time: this.time, tension: shift.phase / 3, lookAt: this.camera.position });
    grok.setPose("cell", won ? "alt" : "standard", false);
    grok.update(dt, { time: this.time, tension: shift.phase >= 2 ? 0.8 : 0.2, lookAt: this.camera.position });

    this.lights.dim(1, [1 + Math.sin(this.time * 19) * 0.07, shift.phase > 0 ? 1.3 : 0.8, 1], 1);
    const bulb = this.lights.points[2];
    bulb.intensity = this.flashed ** 2 * 70;
    bulb.position.set(0.5, 1.4, -0.8);
    if (won) return { pos: [-0.35, 1.28, 0.75], look: [-0.5, 1.18, -0.5], fov: 46 };
    return { pos: [-0.05, 1.32, 1.25], look: [0.22, 1.08, -1.1], fov: 54 };
  }

  dispose(): void {
    super.dispose();
    this.game.dispose();
  }
}

/** The game Grok made: a wireframe of Cell 10, the camera on the wall, and what broke it. */
class ReplayGame {
  readonly target = screenTarget(480, 340);
  private readonly scene = new THREE.Scene();
  private readonly camera = makeCamera(46, [0.35, 1.5, 3.5], [0.25, 1.12, 0]);
  private readonly mercury: AgentModel = createAgent("mercury");
  private readonly lens = new THREE.Group();
  private readonly marker: THREE.Mesh;
  private readonly pips: THREE.Mesh[] = [];
  private readonly offline: THREE.Mesh;
  private readonly wire = new THREE.MeshBasicMaterial({ color: "#58d6ff", wireframe: true, transparent: true, opacity: 0.32 });
  private swing = 0;
  private time = 0;
  private wait = 0;

  constructor() {
    this.scene.background = new THREE.Color("#04060d");
    this.scene.fog = new THREE.FogExp2("#04060d", 0.09);
    this.mercury.root.traverse((node) => {
      const m = node as THREE.Mesh;
      if (m.isMesh) m.material = this.wire;
      if ((node as THREE.Sprite).isSprite) node.visible = false;
    });
    this.mercury.root.position.set(-0.35, 0, 0);
    this.mercury.root.rotation.y = 0.9;
    this.scene.add(this.mercury.root);
    const grid = new THREE.GridHelper(12, 24, "#7a3cff", "#4a2a8c");
    const back = new THREE.GridHelper(12, 24, "#4a2a8c", "#2c1b56");
    back.rotation.x = Math.PI / 2;
    back.position.set(0, 3, -3);
    this.scene.add(grid, back);
    const line = (geometry: THREE.BufferGeometry, color: string) => new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color }));
    const body = line(new THREE.BoxGeometry(0.5, 0.26, 0.26), "#ffcf4a");
    const eye = line(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), "#ffcf4a");
    eye.rotation.z = Math.PI / 2;
    eye.position.x = -0.32;
    this.lens.add(body, eye);
    this.lens.position.set(1.12, 1.72, 0);
    this.scene.add(this.lens);

    // The timing bar sits on the glass, in front of the room.
    const hud = new THREE.Group();
    const flat = (w: number, h: number, color: string, x: number, y: number, z = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, fog: false, depthTest: false }));
      m.position.set(x, y, z);
      m.renderOrder = 10;
      hud.add(m);
      return m;
    };
    flat(BAR + 0.02, 0.075, "#58d6ff", 0, -0.33);
    flat(BAR, 0.055, "#070b16", 0, -0.33);
    const [a, b] = ArcadeShift.BAND;
    flat(BAR * (b - a), 0.055, "#c98a1c", BAR * ((a + b) / 2 - 0.5), -0.33);
    this.marker = flat(0.016, 0.11, "#ffffff", 0, -0.33);
    for (let i = 0; i < ArcadeShift.HITS; i++) this.pips.push(flat(0.045, 0.045, "#1b2a44", -0.17 + i * 0.068, 0.35));
    const card = canvasTexture(512, 160, (c, w, h) => {
      c.fillStyle = "#04060d";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = c.fillStyle = "#ff5a46";
      c.lineWidth = 8;
      c.strokeRect(8, 8, w - 16, h - 16);
      c.font = "700 76px monospace";
      c.textAlign = "center";
      c.fillText("API OFFLINE", w / 2, h * 0.66);
    });
    this.offline = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.27), new THREE.MeshBasicMaterial({ map: card, fog: false, depthTest: false }));
    this.offline.renderOrder = 11;
    this.offline.position.set(0, 0.06, 0);
    this.offline.visible = false;
    hud.add(this.offline);
    hud.position.set(0, 0, -1);
    this.camera.add(hud);
    this.scene.add(this.camera);
  }

  strike(): void {
    this.swing = 1;
  }

  render(view: View3D, dt: number, shift: ArcadeShift): void {
    this.time += dt;
    this.wait -= dt;
    this.swing = Math.max(0, this.swing - dt * 2.2);
    if (this.wait > 0) return;
    const step = 1 / 24;
    this.wait = step;
    const over = shift.result === "won";
    const hurt = shift.hits / ArcadeShift.HITS;
    this.marker.position.x = BAR * (shift.marker - 0.5);
    this.marker.visible = !over && shift.hits < ArcadeShift.HITS;
    this.pips.forEach((p, i) => (p.material as THREE.MeshBasicMaterial).color.set(i < shift.hits ? "#ffcf4a" : "#1b2a44"));
    this.offline.visible = over && Math.sin(this.time * 5) > -0.6;
    this.mercury.setPose(over ? "slumped" : this.swing > 0.25 ? "jumpscare" : "airlock", "standard", false);
    this.mercury.root.position.x = -0.35 + smooth(0.2, 1, this.swing) * 0.42;
    this.mercury.root.position.y = 0;
    this.mercury.update(step, { time: this.time, tension: 0.6, lookAt: null });
    this.wire.color.set(over ? "#34506a" : "#58d6ff");
    this.lens.rotation.set(0, 0, -hurt * 1.15 + (this.swing > 0.5 ? (Math.random() - 0.5) * 0.4 : 0));
    this.lens.position.y = 1.72 - hurt * 0.12;
    view.renderTo(this.target, this.scene, this.camera);
  }

  dispose(): void {
    disposeTree(this.scene);
    this.target.dispose();
  }
}

const BAR = 0.94;
