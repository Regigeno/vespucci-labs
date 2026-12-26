import * as THREE from "three";
import { STAGE_H, STAGE_W } from "../constants";
import { clamp, damp } from "../gfx/palette";
import { stageRect } from "../three/View3D";
import { EYE, EYE_FOV, type Facility } from "../three/world/Facility";
import type { OfficeState } from "../three/world/office";
import { el } from "../ui/dom";

const DESK_YAW = 9;
const DESK_PITCH = -4.5;
const TURN_SECONDS = 0.6;

export interface OfficeViewState extends Omit<OfficeState, "time" | "tube"> {
  terminalOpen: boolean;
}

/** The player's eyes at the desk. Moves the camera and keeps the clickable hotspots over the 3D props. */
export class OfficeView {
  readonly root: HTMLElement;
  private facingBack = false;
  private readonly monitor: HTMLButtonElement;
  private readonly phone: HTMLButtonElement;
  private readonly fuseA: HTMLButtonElement;
  private readonly fuseB: HTMLButtonElement;
  private readonly readA = el("span", "fuse-read");
  private readonly readB = el("span", "fuse-read");
  private readonly look2 = { x: 0, y: 0 };
  private readonly target = { x: 0, y: 0 };
  private turn = 0;
  private lean = 0;
  private flickerIn = 2;
  private tube = 0.95;
  private time = 0;
  private shake = 0;
  private lightsOutAt: number | null = null;

  constructor(
    private readonly facility: Facility,
    onMonitor: () => void,
    onPhone: () => void,
    onSwap: (which: "a" | "b") => void,
  ) {
    this.camera.fov = EYE_FOV;
    this.camera.updateProjectionMatrix();
    facility.office.recorder.visible = false;
    facility.office.note.visible = false;
    this.monitor = el("button", "hotspot office-monitor", [], { "aria-label": "Raise terminal" });
    this.monitor.addEventListener("click", onMonitor);
    this.phone = el("button", "hotspot office-phone", [el("span", "office-phone-hint", ["E · answer"])], { "aria-label": "Answer phone" });
    this.phone.addEventListener("click", onPhone);
    this.fuseA = el("button", "hotspot fuse-slot", [this.readA], { "aria-label": "Seat fuse A" });
    this.fuseB = el("button", "hotspot fuse-slot", [this.readB], { "aria-label": "Seat fuse B" });
    this.fuseA.addEventListener("click", () => onSwap("a"));
    this.fuseB.addEventListener("click", () => onSwap("b"));
    this.root = el("div", "office-view", [
      this.monitor,
      this.phone,
      this.fuseA,
      this.fuseB,
      el("p", "fuse-help", ["The seated fuse drains. The spare recharges. Click the spare to seat it."]),
      el("div", "office-shade"),
    ]);
  }

  get camera(): THREE.PerspectiveCamera {
    return this.facility.eye;
  }

  get rear(): boolean {
    return this.facingBack;
  }

  /** Face the fuse wall, or the desk. Looking around the office does not do this. */
  toggleRear(): void {
    this.facingBack = !this.facingBack;
  }

  /** Pointer position in stage pixels. */
  look(x: number, y: number): void {
    this.target.x = clamp((x / STAGE_W) * 2 - 1, -1, 1);
    this.target.y = clamp((y / STAGE_H) * 2 - 1, -1, 1);
  }

  bump(strength = 1): void {
    this.shake = Math.max(this.shake, strength);
  }

  /** The breach: lamps stutter out, and whatever is in the room gets closer each time they come back. */
  lightsOut(): void {
    this.lightsOutAt = this.time;
    this.facingBack = false;
  }

  update(dt: number, s: OfficeViewState): void {
    this.time += dt;
    this.flicker(dt);
    this.turn = clamp(this.turn + (dt / TURN_SECONDS) * (this.facingBack ? 1 : -1), 0, 1);
    this.lean += ((s.terminalOpen ? 1 : 0) - this.lean) * damp(9, dt);
    const k = damp(5, dt);
    this.look2.x += (this.target.x - this.look2.x) * k;
    this.look2.y += (this.target.y - this.look2.y) * k;
    this.shake = Math.max(0, this.shake - dt * 2.5);

    const turned = this.turn * this.turn * (3 - 2 * this.turn);
    const free = 1 - this.lean;
    const reach = 24 - turned * 15;
    const jolt = () => (Math.random() - 0.5) * 1.7 * this.shake;
    const yaw = DESK_YAW + turned * (180 - DESK_YAW) + this.look2.x * reach * free - this.lean * 14 + jolt();
    const pitch = DESK_PITCH * (1 - turned) - this.look2.y * (8 - turned * 3) * free - this.lean * 2 + jolt();
    const cam = this.camera;
    cam.position.set(EYE[0] - this.lean * 0.26, EYE[1] + Math.sin(this.time * 1.1) * 0.006 - this.lean * 0.18, EYE[2] - this.lean * 1);
    cam.rotation.set(THREE.MathUtils.degToRad(pitch), THREE.MathUtils.degToRad(-yaw), Math.sin(this.time * 0.6) * 0.002 + turned * (1 - turned) * 0.1, "YXZ");
    cam.updateMatrixWorld();

    this.facility.prepareOffice({ ...s, time: this.time, tube: this.tube, alert: s.alert }, dt, turned);
    this.placeHotspots(s);
  }

  private flicker(dt: number): void {
    if (this.lightsOutAt !== null) {
      const t = this.time - this.lightsOutAt;
      const lit = (t > 0.12 && t < 0.26) || (t > 0.52 && t < 0.66) || (t > 1.05 && t < 1.16);
      this.tube = lit ? 1 : 0.02;
      return;
    }
    this.flickerIn -= dt;
    if (this.flickerIn > 0) return;
    this.flickerIn = 0.05 + (Math.random() < 0.15 ? 0.05 : Math.random() * 4);
    this.tube = Math.random() < 0.22 ? 0.35 + Math.random() * 0.4 : 0.92 + Math.random() * 0.08;
  }

  private placeHotspots(s: OfficeViewState): void {
    const desk = this.turn < 0.35 && !s.terminalOpen;
    const wall = this.turn > 0.9;
    const { office } = this.facility;
    place(this.monitor, desk ? stageRect(office.monitor, this.camera) : null);
    place(this.phone, desk ? stageRect(office.phone, this.camera, 14) : null);
    place(this.fuseA, wall ? stageRect(office.fuseA, this.camera, 6) : null);
    place(this.fuseB, wall ? stageRect(office.fuseB, this.camera, 6) : null);
    this.root.classList.toggle("rear", wall);
    this.phone.classList.toggle("ringing", s.ringing);
    this.monitor.classList.toggle("alert", s.alert);
    for (const [which, button, read] of [["a", this.fuseA, this.readA], ["b", this.fuseB, this.readB]] as const) {
      const seated = s.fuses.seated === which;
      button.classList.toggle("seated", seated);
      const text = `${Math.round(s.fuses[which])}% · ${seated ? "SEATED" : "SPARE"}`;
      if (read.textContent !== text) read.textContent = text;
    }
  }
}

function place(node: HTMLElement, rect: { left: number; top: number; width: number; height: number } | null): void {
  node.style.display = rect ? "" : "none";
  if (!rect) return;
  node.style.left = `${rect.left.toFixed(1)}px`;
  node.style.top = `${rect.top.toFixed(1)}px`;
  node.style.width = `${rect.width.toFixed(1)}px`;
  node.style.height = `${rect.height.toFixed(1)}px`;
}
