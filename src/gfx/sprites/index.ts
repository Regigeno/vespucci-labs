import type { AgentId } from "../../sim/types";
import type { AgentSprite, CameraZone, SpriteAnchor, SpriteState } from "./types";
import { gptSprite } from "./agents/gpt";
import { geminiSprite } from "./agents/gemini";
import { claudeSprite } from "./agents/claude";
import { grokSprite } from "./agents/grok";
import { museSprite } from "./agents/muse";
import { nemotronSprite } from "./agents/nemotron";
import { inklingSprite } from "./agents/inkling";
import { mercurySprite } from "./agents/mercury";

export const AGENT_SPRITES: Record<AgentId, AgentSprite> = {
  gpt: gptSprite,
  gemini: geminiSprite,
  claude: claudeSprite,
  grok: grokSprite,
  muse: museSprite,
  nemotron: nemotronSprite,
  inkling: inklingSprite,
  mercury: mercurySprite,
};

export function getAgentSprite(agent: AgentId): AgentSprite {
  return AGENT_SPRITES[agent];
}

/**
 * Natural per-room ground anchor and scale inside the 960×540 camera canvas.
 * Multiple agents in the same room fan out cleanly so silhouettes never stack on one pixel.
 */
export function cameraAnchorFor(
  zone: CameraZone,
  agent: AgentId,
  slotIndex: number,
  slotCount: number,
  w: number,
  h: number,
): SpriteAnchor {
  const spreadOffset = slotCount > 1 ? (slotIndex - (slotCount - 1) * 0.5) * 145 : 0;

  if (zone === "cell") {
    // Each cell's home props sit at tailored coordinates so the agent aligns naturally with furniture
    switch (agent) {
      case "claude":
        return { x: w * 0.49 + spreadOffset, y: h * 0.85, scale: 1.24 };
      case "grok":
        return { x: w * 0.56 + spreadOffset, y: h * 0.72, scale: 1.15 };
      case "muse":
        return { x: w * 0.43 + spreadOffset, y: h * 0.84, scale: 1.24 };
      case "nemotron":
        return { x: w * 0.54 + spreadOffset, y: h * 0.88, scale: 1.38 };
      case "inkling":
        return { x: w * 0.48 + spreadOffset, y: h * 0.85, scale: 1.26 };
      default:
        return { x: w * 0.5 + spreadOffset, y: h * 0.83, scale: 1.25 };
    }
  }

  if (zone === "spine") {
    // Mid-corridor placement between numbered server rack rows
    const baseY = agent === "inkling" ? h * 0.84 : h * 0.82;
    const baseScale = agent === "nemotron" ? 1.26 : 1.18;
    return { x: w * 0.5 + spreadOffset * 0.75, y: baseY, scale: baseScale };
  }

  // Airlock: FNAF-1-style tight close-up framing right inside the steel chamber
  return {
    x: w * 0.5 + spreadOffset * 0.9,
    y: h * 0.94,
    scale: agent === "nemotron" ? 1.35 : 1.48,
  };
}

/** Convenience wrapper to draw any agent's sprite at an anchor. */
export function drawAgentSprite(
  ctx: CanvasRenderingContext2D,
  agent: AgentId,
  anchor: SpriteAnchor,
  state: SpriteState,
): void {
  AGENT_SPRITES[agent].draw(ctx, anchor, state);
}
