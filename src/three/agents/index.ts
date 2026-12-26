import * as THREE from "three";
import type { AgentId } from "../../sim/types";
import { createClaude } from "./claude";
import { createGemini } from "./gemini";
import { createGpt } from "./gpt";
import { createGrok } from "./grok";
import { createInkling } from "./inkling";
import { createMercury } from "./mercury";
import { createMuse } from "./muse";
import { createNemotron } from "./nemotron";
import type { AgentModel } from "./types";

const MAKERS: Record<AgentId, () => AgentModel> = {
  gpt: createGpt,
  gemini: createGemini,
  claude: createClaude,
  grok: createGrok,
  muse: createMuse,
  nemotron: createNemotron,
  inkling: createInkling,
  mercury: createMercury,
};

export function createAgent(id: AgentId): AgentModel {
  return MAKERS[id]();
}

const FACE = new THREE.Vector3();

/** Slide a posed model so its face sits exactly at a world point. */
export function placeFace(model: AgentModel, target: THREE.Vector3): void {
  model.root.updateWorldMatrix(true, true);
  model.face.getWorldPosition(FACE);
  model.root.position.add(target).sub(FACE);
}

export * from "./types";
