import type * as THREE from "three";
import { hash1 } from "../../gfx/palette";
import type { AgentId } from "../../sim/types";

/** Camera room archetypes. */
export type CameraZone = "cell" | "spine" | "airlock";

/** Everything a resident can be doing. The last four are used up close, in overtime and at the doorway. */
export type AgentPose = CameraZone | "jumpscare" | "slumped" | "upright" | "lean" | "peek";

/** Rare second take on a pose, so revisiting a feed is never quite the same. */
export type PoseVariant = "standard" | "alt";

export const ALL_CAMERA_ZONES: readonly CameraZone[] = ["cell", "spine", "airlock"];
export const ALL_POSES: readonly AgentPose[] = ["cell", "spine", "airlock", "jumpscare", "slumped", "upright", "lean", "peek"];

export interface AgentState {
  time: number;
  /** 0–1, rises as things go wrong. */
  tension?: number;
  /** World point the head turns toward. */
  lookAt?: THREE.Vector3 | null;
  /** Gemini's double has no light in its visor. */
  unlit?: boolean;
}

/** A resident's body. Feet at the origin, facing +Z, in metres. */
export interface AgentModel {
  readonly id: AgentId;
  readonly root: THREE.Group;
  /** What a jumpscare puts in front of the lens. */
  readonly face: THREE.Object3D;
  setPose(pose: AgentPose, variant?: PoseVariant, snap?: boolean): void;
  update(dt: number, state: AgentState): void;
}

/** Breathing in [-1, 1] with a longer exhale. */
export function breathCycle(time: number, rate = 1.15, phase = 0): number {
  return Math.sin(time * rate + phase) * 0.75 + Math.sin(time * rate * 2 + phase) * 0.25;
}

/** Mostly 0, snapping to a sharp impulse every few seconds. */
export function twitchImpulse(time: number, seed: number, interval = 4.5, chance = 0.45): number {
  const bucket = Math.floor(time / interval);
  const local = (time % interval) / interval;
  if (hash1(bucket * 13.7 + seed * 31.3) > chance) return 0;
  const onset = 0.2 + hash1(bucket * 7.1 + seed) * 0.5;
  const dt = local - onset;
  if (dt < 0 || dt > 0.045) return 0;
  const dir = hash1(bucket * 29.3 + seed) > 0.5 ? 1 : -1;
  return dir * Math.sin((dt / 0.045) * Math.PI) * (0.65 + 0.35 * Math.sin(dt * 240));
}

export function rollPoseVariant(seed: number, altProbability = 0.24): PoseVariant {
  return hash1(seed * 19.37 + 5.13) < altProbability ? "alt" : "standard";
}
