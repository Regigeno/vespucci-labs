import { describe, expect, it } from "vitest";
import { STATION_POWER, buildNight } from "../src/sim/nights";
import { NightSim } from "../src/sim/night";
import type { NightInput } from "../src/sim/types";

const idle: NightInput = { holdLink: false, sealCommand: null };

describe("fuses", () => {
  it("drains the seated fuse and recharges the spare", () => {
    const sim = new NightSim(buildNight({ night: 1 }));
    sim.tick(30, idle);
    expect(sim.state.power!.a).toBeLessThan(80);
    expect(sim.state.power!.b).toBeGreaterThan(100 - 0.01);
    expect(sim.state.power!.b).toBeLessThanOrEqual(100);
  });

  it("blacks out at empty and freezes seal heat until the spare is seated", () => {
    const sim = new NightSim(buildNight({ night: 1 }));
    sim.tick(0, { holdLink: false, sealCommand: "shut" });
    const seconds = 100 / (STATION_POWER.baseDrain + STATION_POWER.sealBonus) + 1;
    sim.tick(seconds, idle);
    expect(sim.state.power!.blackout).toBe(true);
    const frozen = sim.state.seal.heat;
    sim.tick(5, idle);
    expect(sim.state.seal.heat).toBeCloseTo(frozen, 1);
    sim.tick(0, { holdLink: false, sealCommand: null, facingBack: true, swapFuse: true });
    expect(sim.state.power!.seated).toBe("b");
    expect(sim.state.power!.blackout).toBe(false);
  });
});

describe("stacked agents", () => {
  it("sends Gemini back when the real figure is marked", () => {
    const sim = new NightSim(buildNight({ night: 2 }));
    sim.state.locations.gemini = "spine";
    sim.state.prompts.nextGemini = 0;
    sim.tick(0.1, idle);
    expect(sim.state.prompts.gemini).not.toBeNull();
    const realLeft = sim.state.prompts.gemini!.realLeft;
    sim.tick(0.1, { holdLink: false, sealCommand: null, geminiMark: realLeft ? "left" : "right" });
    expect(sim.state.locations.gemini).toBe("cell_gemini");
  });

  it("keeps Mercury in its cell on a normal Night 7", () => {
    const sim = new NightSim(buildNight({ night: 7 }));
    sim.tick(40, { holdLink: true, sealCommand: null });
    expect(sim.state.locations.mercury).toBe("cell_mercury");
  });
});
