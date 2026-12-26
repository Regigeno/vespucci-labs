import type { AgentId } from "../../sim/types";
import { hash1 } from "../palette2d";

/** Distinct camera room archetypes; each animatronic has a unique pose per zone. */
export type CameraZone = "cell" | "spine" | "airlock";

/** Full set of poses supported by every animatronic sprite. */
export type SpritePose = CameraZone | "jumpscare";

/**
 * FNAF-1-style rare camera-stare / unsettled pose variant.
 * Rolled per room visit or camera cut so revisiting a feed feels alive and uncanny.
 */
export type PoseVariant = "standard" | "alt";

export const ALL_CAMERA_ZONES: readonly CameraZone[] = ["cell", "spine", "airlock"];
export const ALL_SPRITE_POSES: readonly SpritePose[] = ["cell", "spine", "airlock", "jumpscare"];

/** Normalized camera-space anchor (x, y in canvas pixels) and scale for placing a sprite. */
export interface SpriteAnchor {
  /** Horizontal ground/origin coordinate in canvas pixels. */
  x: number;
  /** Vertical ground/origin coordinate (feet or center depending on pose) in canvas pixels. */
  y: number;
  /** Uniform scale multiplier relative to the sprite's canonical 1.0 design size (~260px tall). */
  scale: number;
  /** Optional horizontal flip (-1 or 1). */
  flip?: 1 | -1;
}

/** Per-frame animation state passed into every animatronic sprite renderer. */
export interface SpriteState {
  /** Monotonic seconds elapsed for smooth idle cycles and twitch bursts. */
  time: number;
  /** Active pose matching the room or jumpscare state. */
  pose: SpritePose;
  /** Standard or rare FNAF-1-style alternate camera pose. */
  variant: PoseVariant;
  /** 0–1 tension factor (rises when closer to the office or during active contact). */
  tension: number;
  /** 0–1 ambient light flicker level from the room. */
  flicker: number;
  /** Progress in [0, 1] during a jumpscare lunge; ignored for camera poses. */
  scareProgress?: number;
  /** Gemini's camera double: the fake has no visor light. */
  unlit?: boolean;
}

/** Renderer contract implemented by each of the 7 animatronic sprites. */
export interface AgentSprite {
  readonly id: AgentId;
  readonly poses: readonly SpritePose[];
  draw(ctx: CanvasRenderingContext2D, anchor: SpriteAnchor, state: SpriteState): void;
}

/**
 * Subtle organic breathing cycle in [-1, 1], with a slightly longer exhale pause
 * so animatronics feel eerie rather than metronomic.
 */
export function breathCycle(time: number, rate = 1.15, phase = 0): number {
  const s = Math.sin(time * rate + phase);
  return s * 0.75 + Math.sin(time * rate * 2 + phase) * 0.25;
}

/**
 * Mechanical FNAF-style periodic micro-twitch: mostly 0, snapping briefly to a
 * sharp signed impulse every few seconds.
 */
export function twitchImpulse(time: number, seed: number, interval = 4.5, chance = 0.45): number {
  const bucket = Math.floor(time / interval);
  const local = (time % interval) / interval;
  const r = hash1(bucket * 13.7 + seed * 31.3);
  if (r > chance) return 0;
  // Two rapid snap spikes inside a short 0.14s window
  const onset = 0.2 + hash1(bucket * 7.1 + seed) * 0.5;
  const dt = local - onset;
  if (dt < 0 || dt > 0.045) return 0;
  const dir = hash1(bucket * 29.3 + seed) > 0.5 ? 1 : -1;
  const env = Math.sin((dt / 0.045) * Math.PI);
  return dir * env * (0.65 + 0.35 * Math.sin(dt * 240));
}

/** Discrete stepped frame counter for intentionally choppy/hand-drawn animations (e.g. Grok's chalk smiley). */
export function steppedFrame(time: number, fps: number, count: number, seed = 0): number {
  const tick = Math.floor(time * fps + seed);
  return ((tick % count) + count) % count;
}

/** Deterministic pose variant roll (around 24% chance of rare `alt` FNAF-1 camera stare). */
export function rollPoseVariant(seed: number, altProbability = 0.24): PoseVariant {
  return hash1(seed * 19.37 + 5.13) < altProbability ? "alt" : "standard";
}
