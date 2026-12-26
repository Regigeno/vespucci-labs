import * as THREE from "three";
import { STAGE_H, STAGE_W } from "../../../constants";
import { damp } from "../../../gfx/palette";
import type { OvertimeEvent, OvertimeResult } from "../../../sim/overtime";
import type { AgentId } from "../../../sim/types";
import { createAgent, type AgentModel } from "../../agents";
import type { V3 } from "../../kit";
import type { LightPreset } from "../../lights";
import { lunge } from "../../lunge";
import type { View3D } from "../../View3D";
import { RoomSet } from "../RoomSet";

export interface OvertimeInput {
  /** Pointer in stage pixels. */
  x: number;
  y: number;
  down: boolean;
  /** Space held. */
  hold: boolean;
}

/** A 3D prop the player can click. The scene lays a labelled button over it. */
export interface Hotspot {
  id: string;
  label: string;
  /** Lower-case `KeyboardEvent.key`. */
  key: string;
  object: THREE.Object3D;
}

export interface Gaze {
  pos: V3;
  look: V3;
  fov: number;
}

/** One overtime shift: the room, the resident in it, and how the rules look from the chair. */
export abstract class OvertimeRoom extends RoomSet {
  readonly agent: AgentModel;
  readonly hotspots: Hotspot[] = [];
  protected time = 0;
  /** Lamp level, dipped by flickers. */
  protected lamp = 1;
  private jolt = 0;
  private deadFor = 0;
  private readonly from = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly sway = { x: 0, y: 0 };

  abstract readonly shift: { result: OvertimeResult };

  constructor(id: AgentId, private readonly preset: LightPreset, start: Gaze, shadowSize: number) {
    super(preset, start.fov, start.pos, start.look, shadowSize);
    this.agent = createAgent(id);
    this.scene.add(this.agent.root);
    this.from.set(...start.pos);
    this.at.set(...start.look);
  }

  /** What the player should do right now. */
  abstract status(): string;
  /** Advance the rules. */
  protected abstract play(dt: number, input: OvertimeInput): OvertimeEvent[];
  /** Pose everything for this frame, and say where the player is looking. */
  protected abstract stage(dt: number, input: OvertimeInput): Gaze;
  /** A hotspot was used. */
  act(_id: string): OvertimeEvent[] {
    return [];
  }
  /** Screens inside the room draw here, before the room itself. */
  screens(_view: View3D, _dt: number): void {}

  tick(dt: number, input: OvertimeInput): OvertimeEvent[] {
    this.time += dt;
    const events = this.play(dt, input);
    this.lights.apply(this.preset);
    if (this.shift.result === "dead") {
      this.deadFor += dt;
      if (this.deadFor < 1.5) lunge(this.agent, this.lights, this.camera, this.deadFor, dt, this.time);
      else {
        this.agent.root.visible = false;
        this.lights.dim(0.06, 0.04, 0.12);
      }
      return events;
    }
    const gaze = this.stage(dt, input);
    const k = damp(6, dt);
    this.from.lerp(V.set(...gaze.pos), k);
    this.at.lerp(V.set(...gaze.look), k);
    this.sway.x += (input.x / STAGE_W - 0.5 - this.sway.x) * k;
    this.sway.y += (input.y / STAGE_H - 0.5 - this.sway.y) * k;
    this.jolt = Math.max(0, this.jolt - dt * 3);
    const shake = this.jolt * 0.03;
    this.frame(
      [this.from.x, this.from.y + Math.sin(this.time * 1.1) * 0.005, this.from.z],
      [this.at.x + this.sway.x * 0.22 + (Math.random() - 0.5) * shake, this.at.y - this.sway.y * 0.12 + (Math.random() - 0.5) * shake, this.at.z],
      this.camera.fov + (gaze.fov - this.camera.fov) * k,
    );
    return events;
  }

  bump(strength: number): void {
    this.jolt = Math.max(this.jolt, strength);
  }

  /** Is the pointer over this object? */
  protected over(object: THREE.Object3D, input: OvertimeInput): THREE.Intersection | null {
    RAY.setFromCamera(P.set((input.x / STAGE_W) * 2 - 1, 1 - (input.y / STAGE_H) * 2), this.camera);
    return RAY.intersectObject(object, true)[0] ?? null;
  }
}

const V = new THREE.Vector3();
const P = new THREE.Vector2();
const RAY = new THREE.Raycaster();

/** An invisible box that only exists to be clicked. */
export function clickBox(w: number, h: number, d: number, pos: V3): THREE.Mesh {
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
  box.position.set(...pos);
  return box;
}
