import * as THREE from "three";
import { clamp, valueNoise } from "../../gfx/palette";
import { ROSTER, homeCell, type AgentId, type CellId, type NodeId } from "../../sim/types";
import { createAgent, placeFace, type AgentModel, type AgentPose, type PoseVariant } from "../agents";
import { deg, type V3 } from "../kit";
import { LightRig, type LightPreset } from "../lights";
import { makeCamera } from "../View3D";
import { Office, type OfficeState } from "./office";
import { buildAirlock, buildCell, buildSpine, cellFrame, type Animated } from "./rooms";

export const EYE: V3 = [-0.45, 1.36, 3.0];

const OFFICE_LIGHT: LightPreset = {
  sky: "#9fc0d2", ground: "#1c2226", ambient: 0.62,
  key: { pos: [0.1, 2.68, 2.35], target: [0, 0.4, 1.5], color: "#d6ecfa", power: 34, angle: 1.24, soft: 0.8 },
  points: [
    { pos: [-0.75, 1.1, 1.95], color: "#7fe0c8", power: 0.9, range: 4 },
    { pos: [2.55, 1.9, 0.6], color: "#ffb36b", power: 1.3, range: 5 },
    { pos: [1.5, 2.5, -1.4], color: "#a9cbd8", power: 2.2, range: 7 },
  ],
  fog: "#05080a", fogDensity: 0.035, exposure: 1.12, env: 0.3,
};

const AIRLOCK_LIGHT: LightPreset = {
  sky: "#a8c8d6", ground: "#20262a", ambient: 0.55,
  key: { pos: [1.5, 2.62, -1.3], target: [1.6, 0, -2.1], color: "#dff0fa", power: 30, angle: 1.2, soft: 0.8 },
  points: [
    { pos: [0.5, 2, -0.7], color: "#c8dce6", power: 3, range: 6 },
    { pos: [2.6, 2.2, -0.5], color: "#ff4a30", power: 1.2, range: 5 },
    { pos: [1.5, 2.2, -6], color: "#8fb6c6", power: 5, range: 9 },
  ],
  fog: "#070b0d", fogDensity: 0.05, exposure: 1.2, env: 0.35,
};

const SPINE_LIGHT: LightPreset = {
  sky: "#9dbccb", ground: "#1b2125", ambient: 0.5,
  key: { pos: [1.6, 2.7, -6.4], target: [1.5, 0, -9.4], color: "#dcf0fb", power: 46, angle: 1.05, soft: 0.8 },
  points: [
    { pos: [1.5, 2.4, -5], color: "#c4dce8", power: 3.5, range: 7 },
    { pos: [1.5, 2.4, -13.5], color: "#9cc4d6", power: 11, range: 10 },
    { pos: [1.5, 2.2, -21.5], color: "#ff6a48", power: 9, range: 9 },
  ],
  fog: "#060a0c", fogDensity: 0.052, exposure: 1.2, env: 0.35,
};

/** Local to the cell. */
const CELL_LIGHT: LightPreset = {
  sky: "#a4c2d0", ground: "#22282c", ambient: 0.5,
  key: { pos: [0.35, 2.8, -0.2], target: [0.35, 0, -0.45], color: "#e2f1fa", power: 34, angle: 1.15, soft: 0.75 },
  points: [
    { pos: [-1.6, 2.2, 1.7], color: "#c3dae6", power: 3.4, range: 7 },
    { pos: [1.9, 1.4, 1.2], color: "#7fb4cc", power: 1.6, range: 6 },
    { pos: [3.6, 2.3, 0], color: "#a9cbd8", power: 2.6, range: 6 },
  ],
  fog: "#070b0d", fogDensity: 0.03, exposure: 1.2, env: 0.4,
};

/** Per-resident tint for the fill light, so every feed has its own mood. */
const CELL_FILL: Partial<Record<AgentId, { color: string; power: number }>> = {
  gpt: { color: "#dfe9ee", power: 4 },
  gemini: { color: "#4fd2f5", power: 3.4 },
  claude: { color: "#ffa95e", power: 4.4 },
  grok: { color: "#c07aff", power: 3.2 },
  muse: { color: "#ffb678", power: 4.4 },
  nemotron: { color: "#59e08c", power: 3.2 },
  inkling: { color: "#9a5cff", power: 4.4 },
};

const SPINE_SPOTS: V3[] = [[1.45, 0, -8.2], [0.55, 0, -10], [2.4, 0, -10.6], [1.35, 0, -12.6], [2.3, 0, -14.6], [0.6, 0, -15.4], [1.6, 0, -17.4], [1.2, 0, -19.4]];
const AIRLOCK_SPOTS: V3[] = [[2, 0, -1.55], [1, 0, -2.5], [2.6, 0, -2.8], [1.6, 0, -3], [0.5, 0, -1.7], [2.7, 0, -0.9], [1.5, 0, -2], [0.6, 0, -2.9]];

export interface Occupancy {
  locations: Record<AgentId, NodeId>;
  variants?: ReadonlyMap<AgentId, PoseVariant>;
  /** Gemini has doubled in CAM 04. */
  gemini?: { realLeft: boolean } | null;
  tension?: number;
}

export interface Shot {
  pos: V3;
  look: V3;
  fov?: number;
  /** Story prop left on the desk. */
  desk?: "recorder" | "note";
}

/** Someone standing in the office for a story scene. */
export interface Guest {
  id: AgentId;
  pos: V3;
  yaw: number;
  pose: AgentPose;
}

export const EYE_FOV = 50;

/** Everyone in their own cell, apart from the ones you name. */
export function atHome(moved: Partial<Record<AgentId, NodeId>> = {}): Record<AgentId, NodeId> {
  const locations = {} as Record<AgentId, NodeId>;
  for (const id of ROSTER) locations[id] = moved[id] ?? homeCell(id);
  return locations;
}

const QUIET: OfficeState = {
  time: 0, hours: 0, sealShut: false, forcedOpen: false, heat: 0, occupied: false, ringing: false,
  onCall: false, alert: false, tube: 0.95, power: true, fuses: { a: 80, b: 100, seated: "a" },
};

/** The whole of Sector B2. One scene, one cast; every camera is a different way of looking at it. */
export class Facility {
  readonly scene = new THREE.Scene();
  readonly office = new Office();
  readonly lights: LightRig;
  readonly eye = makeCamera(EYE_FOV, EYE, [-0.2, 1.2, 0]);
  readonly agents = new Map<AgentId, AgentModel>();
  private readonly twin: AgentModel;
  private readonly airlock = buildAirlock();
  private readonly spine: Animated = buildSpine();
  private readonly cells = new Map<AgentId, Animated>();
  private readonly cctv = makeCamera(66);
  private time = 0;
  private who: Occupancy | null = null;

  constructor(shadowSize: number) {
    this.lights = new LightRig(this.scene, shadowSize);
    this.scene.add(this.office.root, this.airlock, this.spine.root);
    for (const id of ROSTER) {
      const model = createAgent(id);
      this.agents.set(id, model);
      this.scene.add(model.root);
      const cell = buildCell(id);
      const frame = cellFrame(homeCell(id));
      cell.root.position.set(...frame.pos);
      cell.root.rotation.y = deg(frame.yaw);
      this.cells.set(id, cell);
      this.scene.add(cell.root);
    }
    this.twin = createAgent("gemini");
    this.scene.add(this.twin.root);
    this.lights.apply(OFFICE_LIGHT);
  }

  agent(id: AgentId): AgentModel {
    return this.agents.get(id)!;
  }

  /** Put everyone where the simulation says they are. Call before drawing any view. */
  place(who: Occupancy, dt: number): void {
    this.time += dt;
    this.who = who;
    const seen = { spine: 0, airlock: 0 };
    for (const id of ROSTER) {
      const model = this.agent(id);
      const node = who.locations[id];
      const variant = who.variants?.get(id) ?? "standard";
      const doubled = id === "gemini" && Boolean(who.gemini) && node === "cell_gemini";
      if (node === "office") continue;
      let look: THREE.Vector3 | null = null;
      if (node === "spine" || node === "airlock") {
        const spot = (node === "spine" ? SPINE_SPOTS : AIRLOCK_SPOTS)[seen[node]++ % 8];
        model.root.position.set(...spot);
        model.root.rotation.y = node === "airlock" ? -0.42 : (spot[0] - 1.5) * -0.2;
        model.setPose(node, variant, true);
        look = node === "airlock" ? TO_OFFICE : variant === "alt" ? TO_SPINE_CAM : null;
      } else {
        const right = doubled ? (who.gemini!.realLeft ? -0.9 : 0.9) : 0;
        this.seat(model, node as CellId, id, right);
        // The pose follows the pedestal, not the Gemini, so only the visor tells them apart.
        model.setPose("cell", doubled ? (who.gemini!.realLeft ? "standard" : "alt") : variant, true);
        if (variant === "alt" || doubled) look = this.cellCamera(node as CellId);
      }
      model.update(dt, { time: this.time, tension: doubled ? 0.4 : who.tension, lookAt: look });
    }
    if (who.gemini && who.locations.gemini === "cell_gemini") {
      this.seat(this.twin, "cell_gemini", "gemini", who.gemini.realLeft ? 0.9 : -0.9);
      this.twin.setPose("cell", who.gemini.realLeft ? "alt" : "standard", true);
      this.twin.update(dt, { time: this.time + 3, tension: 0.4, lookAt: this.cellCamera("cell_gemini"), unlit: true });
    }
  }

  private seat(model: AgentModel, cell: CellId, id: AgentId, right: number): void {
    const frame = cellFrame(cell);
    P.set(0.35 + right * Math.SQRT1_2, 0, -0.35 + right * Math.SQRT1_2);
    if (right) P.y = 0.1;
    if (id === "nemotron") P.set(0.55, 0, -0.5);
    if (id === "inkling") P.set(0.55, 0, -0.6);
    M4.makeRotationY(deg(frame.yaw)).setPosition(...frame.pos);
    model.root.position.copy(P.applyMatrix4(M4));
    // Muse sits at the piano, side-on to the lens.
    model.root.rotation.y = deg(frame.yaw + (id === "muse" ? -135 : -45));
  }

  private cellCamera(cell: CellId): THREE.Vector3 {
    const frame = cellFrame(cell);
    M4.makeRotationY(deg(frame.yaw)).setPosition(...frame.pos);
    return LENS.set(-2.1, 2.55, 2.1).applyMatrix4(M4);
  }

  /** Frame and light a security camera. Returns the camera to draw with. */
  aimCctv(node: Exclude<NodeId, "office">, sway = 0): THREE.PerspectiveCamera {
    const occupied = this.occupied("airlock");
    const pair = node === "cell_gemini" && this.doubled;
    this.reveal((at) => at === node || at === "spine" || (node === "spine" && at !== "office") || (node === "airlock" && at === "airlock"));
    const cam = this.cctv;
    const flicker = 0.84 + valueNoise(this.time * 5.8) * 0.16;
    this.office.root.visible = node === "airlock";
    this.airlock.visible = node === "airlock" || node === "spine";
    this.spine.root.visible = true;
    for (const [id, cell] of this.cells) {
      cell.root.visible = node === "spine" || node === homeCell(id);
      if (cell.root.visible) cell.update(this.time);
    }
    this.spine.update(this.time);
    if (node === "airlock") {
      this.lights.apply(AIRLOCK_LIGHT);
      this.lights.dim(flicker, [1, occupied ? 3.4 * (0.6 + 0.4 * Math.sin(this.time * 5.7)) : 0.2, 1]);
      aim(cam, 74, [0.32, 2.5, -0.32], [1.75 + sway * 0.08, 0.95, -2.3]);
    } else if (node === "spine") {
      this.lights.apply(SPINE_LIGHT);
      this.lights.dim(flicker, 1);
      aim(cam, 56, [2.25, 2.36, -4.05], [1.4 + sway * 0.12, 0.85, -10.6]);
    } else {
      const id = node.slice(5) as AgentId;
      const frame = cellFrame(node);
      M4.makeRotationY(deg(frame.yaw)).setPosition(...frame.pos);
      const fill = CELL_FILL[id];
      const base = CELL_LIGHT.points;
      this.lights.apply(fill ? { ...CELL_LIGHT, points: [{ ...base[0] }, { ...base[1], ...fill }, base[2]] } : CELL_LIGHT, M4);
      this.lights.dim(flicker, 1);
      cam.fov = pair ? 37 : 48;
      cam.position.set(-2.14, 2.62, 2.14).applyMatrix4(M4);
      cam.lookAt(P.set(0.4 + sway * 0.06, pair ? 1.12 : 0.98, -0.4 + sway * 0.06).applyMatrix4(M4));
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    return cam;
  }

  /** Close on both Geminis' heads, for the marking prompt. */
  aimPair(): THREE.PerspectiveCamera {
    const cam = this.aimCctv("cell_gemini");
    const frame = cellFrame("cell_gemini");
    M4.makeRotationY(deg(frame.yaw)).setPosition(...frame.pos);
    cam.fov = 15.5;
    cam.position.set(-2.14, 1.95, 2.14).applyMatrix4(M4);
    cam.lookAt(P.set(0.35, 1.63, -0.35).applyMatrix4(M4));
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return cam;
  }

  /** Straight-on view of the seal, for the terminal's Seal page. */
  aimSeal(): THREE.PerspectiveCamera {
    this.showOffice();
    this.lights.apply(OFFICE_LIGHT);
    aim(this.cctv, 58, [1.42, 1.62, 2.95], [1.5, 1.2, 0]);
    this.cctv.updateMatrixWorld();
    return this.cctv;
  }

  private get doubled(): boolean {
    return Boolean(this.who?.gemini) && this.who!.locations.gemini === "cell_gemini";
  }

  private occupied(node: NodeId): boolean {
    return ROSTER.some((id) => this.who?.locations[id] === node);
  }

  /** You hear Mercury. You do not see it, on camera or through the door. */
  private reveal(inView: (at: NodeId) => boolean): void {
    for (const id of ROSTER) this.agent(id).root.visible = id !== "mercury" && this.who !== null && inView(this.who.locations[id]);
    this.twin.root.visible = this.doubled && inView("cell_gemini");
  }

  private showOffice(): void {
    this.office.root.visible = true;
    this.airlock.visible = true;
    this.spine.root.visible = true;
    for (const cell of this.cells.values()) cell.root.visible = false;
    this.reveal((at) => at === "airlock" || at === "spine");
  }

  /** Set the room and lamps for the player's own eyes. `turn` is 0 at the desk and 1 facing the fuses. */
  prepareOffice(state: OfficeState, dt: number, turn: number): void {
    this.showOffice();
    this.office.update(dt, state);
    this.lights.apply(OFFICE_LIGHT);
    const on = state.power ? 1 : 0;
    const [desk, box, beyond] = this.lights.points;
    const beat = state.occupied ? 0.55 + 0.45 * Math.sin(state.time * 5.7) : 0;
    if (turn > 0.5) {
      desk.position.set(-0.45, 1.5, 4.5);
      desk.color.set("#ffb255");
    }
    this.lights.dim(state.tube * on, [on * (turn > 0.5 ? 3.4 : 1), on + beat * 1.6, on * (state.sealShut ? 0.4 : 1)], on ? 0.75 + state.tube * 0.25 : 0.1);
    if (beat > 0) box.color.set("#ff4a30");
    if (!on) {
      // Blackout: the fuse amber and the airlock's own battery lamp are all that is left.
      desk.position.set(-0.45, 1.4, 4.7);
      desk.color.set("#ff9a3c");
      desk.intensity = 0.55;
      beyond.intensity = 0.9;
    }
    if (!state.sealShut && state.heat > 40) beyond.color.set("#ffb48c");
  }

  /** Set up the office for a story scene, seen from wherever you like. Returns the camera. */
  film(shot: Shot, state: Partial<OfficeState>, dt: number, guest?: Guest): THREE.PerspectiveCamera {
    this.office.recorder.visible = shot.desk === "recorder";
    this.office.note.visible = shot.desk === "note";
    this.prepareOffice({ ...QUIET, time: this.time, ...state }, dt, 0);
    if (guest) {
      const model = this.agent(guest.id);
      model.root.visible = true;
      model.root.position.set(...guest.pos);
      model.root.rotation.y = guest.yaw;
      model.setPose(guest.pose, "standard", true);
      model.update(dt, { time: this.time, tension: 0.5, lookAt: LENS.set(...shot.pos) });
    }
    aim(this.eye, shot.fov ?? EYE_FOV, shot.pos, shot.look);
    this.eye.updateMatrixWorld();
    return this.eye;
  }

  /** It is in the room. Only the flicker shows you. */
  stalk(id: AgentId, t: number, dt: number): void {
    const model = this.agent(id);
    model.root.visible = true;
    model.root.position.set(1.45 - t * 0.35, 0, 0.35 + t * 0.35);
    model.root.rotation.y = -0.6;
    model.setPose("airlock", "standard", true);
    model.update(dt, { time: this.time + t, tension: 1, lookAt: TO_OFFICE });
  }

  /** Bring a resident to the lens. `t` runs from the first frame of the attack, in seconds. */
  scare(id: AgentId, t: number, camera: THREE.PerspectiveCamera, dt: number): void {
    for (const [other, model] of this.agents) model.root.visible = other === id;
    this.twin.root.visible = false;
    const model = this.agent(id);
    if (t <= dt * 1.5) model.setPose("jumpscare", "standard", true);
    model.root.rotation.y = Math.atan2(camera.position.x - 1.5, camera.position.z + 0.4);
    const rush = clamp(t / 0.16, 0, 1);
    const reach = id === "nemotron" ? 0.72 : id === "grok" ? 0.62 : 0.5;
    camera.getWorldDirection(DIR);
    P.copy(camera.position).addScaledVector(DIR, 2.4 + (reach - 2.4) * rush * rush - Math.min(0.1, t * 0.05));
    P.y -= 0.02;
    model.update(dt, { time: this.time + t, tension: 1, lookAt: camera.position });
    placeFace(model, P);
    const strobe = Math.sin(t * 52) > 0 ? 1 : 0.4;
    const [a, b, c] = this.lights.points;
    this.lights.dim(0.02, 0, 0.35);
    this.lights.key.position.copy(camera.position).add(V.set(0.5, 0.8, 0.3));
    this.lights.key.target.position.copy(P);
    this.lights.key.color.set("#ffe2cf");
    this.lights.key.intensity = 7 * strobe;
    a.position.copy(P).add(V.set(-1.1, 0.2, -0.2));
    b.position.copy(P).add(V.set(1.1, 0.5, -0.3));
    c.position.copy(camera.position).add(V.set(0, -0.5, 0));
    for (const light of [a, b, c]) light.color.set("#ff2614");
    a.intensity = 6 * strobe;
    b.intensity = 6 * strobe;
    c.intensity = 0.5 * strobe;
  }
}

function aim(cam: THREE.PerspectiveCamera, fov: number, pos: V3, look: V3): void {
  cam.fov = fov;
  cam.position.set(...pos);
  cam.lookAt(...look);
  cam.updateProjectionMatrix();
}

const P = new THREE.Vector3();
const V = new THREE.Vector3();
const DIR = new THREE.Vector3();
const LENS = new THREE.Vector3();
const M4 = new THREE.Matrix4();
const TO_OFFICE = new THREE.Vector3(...EYE);
const TO_SPINE_CAM = new THREE.Vector3(2.25, 2.36, -4.05);
