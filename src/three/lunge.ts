import * as THREE from "three";
import { clamp } from "../gfx/palette";
import type { AgentId } from "../sim/types";
import { placeFace, type AgentModel } from "./agents";
import type { LightRig } from "./lights";

/** How far from the lens each face stops, in metres. The big ones need room. */
const REACH: Partial<Record<AgentId, number>> = { nemotron: 0.72, grok: 0.62 };

/** The jumpscare. `t` runs from the first frame of the attack, in seconds. */
export function lunge(model: AgentModel, lights: LightRig, camera: THREE.PerspectiveCamera, t: number, dt: number, clock: number): void {
  if (t <= dt * 1.5) model.setPose("jumpscare", "standard", true);
  camera.getWorldDirection(DIR);
  model.root.rotation.y = Math.atan2(-DIR.x, -DIR.z);
  const rush = clamp(t / 0.16, 0, 1);
  const reach = REACH[model.id] ?? 0.5;
  AT.copy(camera.position).addScaledVector(DIR, 2.4 + (reach - 2.4) * rush * rush - Math.min(0.1, t * 0.05));
  AT.y -= 0.02;
  model.update(dt, { time: clock, tension: 1, lookAt: camera.position });
  placeFace(model, AT);
  const strobe = Math.sin(t * 52) > 0 ? 1 : 0.4;
  const [a, b, c] = lights.points;
  lights.dim(0.02, 0, 0.35);
  lights.key.position.copy(camera.position).add(OFF.set(0.5, 0.8, 0.3));
  lights.key.target.position.copy(AT);
  lights.key.color.set("#ffe2cf");
  lights.key.intensity = 7 * strobe;
  a.position.copy(AT).add(OFF.set(-1.1, 0.2, -0.2));
  b.position.copy(AT).add(OFF.set(1.1, 0.5, -0.3));
  c.position.copy(camera.position).add(OFF.set(0, -0.5, 0));
  for (const light of [a, b, c]) light.color.set("#ff2614");
  a.intensity = 6 * strobe;
  b.intensity = 6 * strobe;
  c.intensity = 0.5 * strobe;
}

const AT = new THREE.Vector3();
const OFF = new THREE.Vector3();
const DIR = new THREE.Vector3();
