import { describe, expect, it } from "vitest";
import { AGENT_SPRITES, cameraAnchorFor, drawAgentSprite } from "../src/gfx/sprites";
import {
  ALL_CAMERA_ZONES,
  ALL_SPRITE_POSES,
  rollPoseVariant,
  type SpritePose,
} from "../src/gfx/sprites/types";
import { CAMERAS, agentsAtNode, cameraZone } from "../src/night/cameras";
import { ROSTER, homeCell, type AgentId, type NodeId } from "../src/sim/types";

/** Lightweight Canvas 2D mock capturing draw calls so every sprite pose can be exercised in Node/Vitest. */
function mockCanvasContext(): { ctx: CanvasRenderingContext2D; calls: number } {
  let calls = 0;
  const noop = () => {
    calls += 1;
  };
  const grad = { addColorStop: () => {} };
  const target: Record<string, unknown> = {
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createPattern: () => null,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    fillText: noop,
  };
  return {
    ctx: new Proxy(target, {
      get(obj, prop) {
        if (prop in obj) return obj[prop as string];
        return noop;
      },
      set(obj, prop, val) {
        obj[prop as string] = val;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D,
    get calls() {
      return calls;
    },
  };
}

describe("animatronic multi-camera sprite library", () => {
  it("registers a sprite with all four poses (cell, spine, airlock, jumpscare) for every roster agent", () => {
    for (const agent of ROSTER) {
      const sprite = AGENT_SPRITES[agent];
      expect(sprite).toBeDefined();
      expect(sprite.id).toBe(agent);
      expect(sprite.poses).toEqual(ALL_SPRITE_POSES);
    }
  });

  it("renders every agent across every camera pose and both standard/alt variants without throwing", () => {
    for (const agent of ROSTER) {
      for (const pose of ALL_SPRITE_POSES as readonly SpritePose[]) {
        for (const variant of ["standard", "alt"] as const) {
          const mock = mockCanvasContext();
          const anchor =
            pose === "jumpscare"
              ? { x: 480, y: 360, scale: 1.4 }
              : cameraAnchorFor(pose, agent, 0, 1, 960, 540);
          drawAgentSprite(mock.ctx, agent, anchor, {
            time: 12.4,
            pose,
            variant,
            tension: 0.7,
            flicker: 0.9,
            scareProgress: 0.5,
          });
          expect(mock.calls).toBeGreaterThan(10);
        }
      }
    }
  });

  it("maps every camera node to its expected FNAF pose zone and marks CAM 10 Mercury as NO SIGNAL", () => {
    expect(ROSTER).toHaveLength(8);
    expect(CAMERAS).toHaveLength(10);
    for (const cam of CAMERAS) {
      const zone = cameraZone(cam.node);
      expect(ALL_CAMERA_ZONES).toContain(zone);
      if (cam.node === "airlock") expect(zone).toBe("airlock");
      else if (cam.node === "spine") expect(zone).toBe("spine");
      else expect(zone).toBe("cell");
    }
    const mercuryCam = CAMERAS.find((c) => c.node === "cell_mercury");
    expect(mercuryCam).toMatchObject({ code: "10", label: "Mercury", noSignal: true });
  });

  it("reports present agents per node and fans out anchors when multiple agents share a room", () => {
    const locations = Object.fromEntries(
      ROSTER.map((a) => [a, homeCell(a)]),
    ) as Record<AgentId, NodeId>;
    locations.gpt = "spine";
    locations.gemini = "spine";

    const inSpine = agentsAtNode("spine", locations);
    expect(inSpine).toEqual(["gpt", "gemini"]);
    expect(agentsAtNode("cell_gpt", locations)).toEqual([]);

    const a0 = cameraAnchorFor("spine", "gpt", 0, 2, 960, 540);
    const a1 = cameraAnchorFor("spine", "gemini", 1, 2, 960, 540);
    expect(a0.x).not.toBe(a1.x);
  });

  it("rolls both standard and rare alt pose variants deterministically", () => {
    const variants = new Set(Array.from({ length: 40 }, (_, i) => rollPoseVariant(i + 1)));
    expect(variants.has("standard")).toBe(true);
    expect(variants.has("alt")).toBe(true);
  });
});
