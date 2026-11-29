import { ROSTER, type AgentId, type NodeId } from "../sim/types";
import type { CameraZone } from "../gfx/sprites/types";

export interface CameraDef {
  node: Exclude<NodeId, "office">;
  code: string;
  label: string;
  /** Map placement inside the 380×488 schematic. */
  map: { x: number; y: number; w: number; h: number };
  /** If true, the camera feed is permanently offline and renders a NO SIGNAL static screen. */
  noSignal?: boolean;
}

export const CAMERAS: CameraDef[] = [
  { node: "airlock", code: "01", label: "Airlock", map: { x: 146, y: 382, w: 88, h: 50 } },
  { node: "spine", code: "02", label: "Spine", map: { x: 160, y: 30, w: 60, h: 340 } },
  { node: "cell_gpt", code: "03", label: "GPT", map: { x: 24, y: 34, w: 124, h: 72 } },
  { node: "cell_gemini", code: "04", label: "Gemini", map: { x: 24, y: 120, w: 124, h: 72 } },
  { node: "cell_claude", code: "05", label: "Claude", map: { x: 24, y: 206, w: 124, h: 72 } },
  { node: "cell_grok", code: "06", label: "Grok", map: { x: 24, y: 292, w: 124, h: 72 } },
  { node: "cell_muse", code: "07", label: "Muse", map: { x: 232, y: 34, w: 124, h: 72 } },
  { node: "cell_nemotron", code: "08", label: "Nemotron", map: { x: 232, y: 120, w: 124, h: 72 } },
  { node: "cell_inkling", code: "09", label: "Inkling", map: { x: 232, y: 206, w: 124, h: 72 } },
  { node: "cell_mercury", code: "10", label: "Mercury", map: { x: 232, y: 292, w: 124, h: 72 }, noSignal: true },
];

export function cameraFor(node: NodeId): CameraDef | undefined {
  return CAMERAS.find((c) => c.node === node);
}

/** Maps any camera node to the FNAF-style pose zone rendered by agent sprites. */
export function cameraZone(node: Exclude<NodeId, "office">): CameraZone {
  if (node === "airlock") return "airlock";
  if (node === "spine") return "spine";
  return "cell";
}

/** Deterministic list of agents currently occupying a camera node. */
export function agentsAtNode(node: NodeId, locations: Record<AgentId, NodeId>): AgentId[] {
  return ROSTER.filter((agent) => locations[agent] === node);
}
