import { describe, expect, it } from "vitest";
import { ANOMALIES, AnomalyShift, ArcadeShift, DisposalShift, PianoShift, SoundShift, type OvertimeEvent } from "../src/sim/overtime";

const DT = 1 / 30;

function run(seconds: number, step: () => OvertimeEvent[], stop: () => boolean): OvertimeEvent[] {
  const events: OvertimeEvent[] = [];
  for (let t = 0; t < seconds && !stop(); t += DT) events.push(...step());
  return events;
}

describe("OT1 disposal", () => {
  it("is won by reading only while GPT is still", () => {
    const s = new DisposalShift(() => 0.5);
    run(60, () => s.tick(DT, s.twitch === null), () => s.result !== "playing");
    expect(s.result).toBe("won");
    expect(s.lines).toBe(4);
  });

  it("is survivable with a half-second reaction", () => {
    const s = new DisposalShift(() => 0.5);
    run(60, () => s.tick(DT, s.twitch === null || s.twitch < 0.5), () => s.result !== "playing");
    expect(s.result).toBe("won");
  });

  it.each([0, 1])("kills someone who reads straight through, but not on the first movement (roll %d)", (roll) => {
    const s = new DisposalShift(() => roll);
    const events = run(60, () => s.tick(DT, true), () => s.result !== "playing");
    expect(s.result).toBe("dead");
    expect(events.filter((e) => e === "twitch").length).toBeGreaterThanOrEqual(2);
  });
});

describe("OT2 piano", () => {
  it("is won by looking at Muse when she stands", () => {
    const s = new PianoShift();
    let watching = false;
    run(90, () => {
      if (s.stare > 0.6) watching = true;
      if (s.stare < 0.05) watching = false;
      const spot = s.dust.findIndex((d) => d > 0.05);
      return s.tick(DT, { spot: spot < 0 ? null : spot, watching });
    }, () => s.result !== "playing");
    expect(s.result).toBe("won");
  });

  it("kills someone who never looks up", () => {
    const s = new PianoShift();
    run(90, () => s.tick(DT, { spot: Math.max(0, s.dust.findIndex((d) => d > 0.05)), watching: false }), () => s.result !== "playing");
    expect(s.result).toBe("dead");
    expect(s.left).toBeGreaterThan(0);
  });
});

describe("OT3 sound test", () => {
  it("is won by shocking only after a knock", () => {
    const s = new SoundShift();
    run(60, () => [...s.tick(DT), ...(s.moving && s.listen > 0.9 ? s.answer(true) : [])], () => s.result !== "playing");
    expect(s.result).toBe("won");
    expect(s.strikes).toBe(0);
  });

  it("logs quiet by itself, so ignoring three knocks is a death", () => {
    const s = new SoundShift();
    run(60, () => s.tick(DT), () => s.result !== "playing");
    expect(s.result).toBe("dead");
    expect(s.strikes).toBe(3);
  });

  it("ignores a second answer to the same check", () => {
    const s = new SoundShift();
    run(0.5, () => s.tick(DT), () => false);
    expect(s.answer(true)).toContain("wrong");
    expect(s.answer(true)).toEqual([]);
    expect(s.strikes).toBe(1);
  });
});

describe("OT4 anomalies", () => {
  it("is won by five correct tags", () => {
    const s = new AnomalyShift(() => 0.4);
    const seen: string[] = [];
    run(60, () => {
      const events = s.tick(DT);
      if (s.settling > 0) return events;
      seen.push(s.kind);
      return [...events, ...s.pick(s.odd)];
    }, () => s.result !== "playing");
    expect(s.result).toBe("won");
    expect(seen).toEqual([...ANOMALIES]);
  });

  it("dies on the third miss", () => {
    const s = new AnomalyShift(() => 0);
    s.pick(1);
    s.pick(2);
    expect(s.result).toBe("playing");
    s.pick(3);
    expect(s.result).toBe("dead");
  });

  it("dies if nobody tags anything, but gives plenty of time", () => {
    const s = new AnomalyShift(() => 0);
    run(60, () => s.tick(DT), () => false);
    expect(s.result).toBe("playing");
    run(60, () => s.tick(DT), () => s.result !== "playing");
    expect(s.result).toBe("dead");
  });
});

describe("OT5 Grok's game", () => {
  const play = (s: ArcadeShift, flash: (s: ArcadeShift) => boolean) =>
    run(120, () => {
      const events = s.tick(DT);
      if (s.marker > 0.7 && s.marker < 0.8) events.push(...s.hit());
      if (flash(s)) events.push(...s.flash());
      return events;
    }, () => s.result !== "playing");

  it("is won by flashing only when Inkling is watching", () => {
    const s = new ArcadeShift();
    play(s, (g) => g.phase === 2);
    expect(s.result).toBe("won");
    expect(s.flashes).toBe(0);
  });

  it("is lost by spending a flash on the feint", () => {
    const s = new ArcadeShift();
    play(s, (g) => g.phase === 2 || (g.approach === 1 && g.phase === 1));
    expect(s.result).toBe("dead");
  });

  it("counts one hit per sweep of the marker", () => {
    const s = new ArcadeShift();
    s.marker = 0.7;
    s.hit();
    s.hit();
    expect(s.hits).toBe(1);
  });
});
