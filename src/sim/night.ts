import type { NightConfig, PromptSchedule } from "./config";
import { createRng, rangeFrom } from "./rng";
import {
  AGENT_NAMES,
  ROSTER,
  homeCell,
  type AgentId,
  type NightInput,
  type NightState,
  type NodeId,
  type SimEvent,
} from "./types";

const STEP = 0.05;
const EPS = 1e-6;

const NODE_LABELS: Record<NodeId, string> = {
  office: "Office",
  airlock: "Airlock",
  spine: "Spine",
  cell_gpt: "Cell GPT",
  cell_gemini: "Cell Gemini",
  cell_claude: "Cell Claude",
  cell_grok: "Cell Grok",
  cell_muse: "Cell Muse",
  cell_nemotron: "Cell Nemotron",
  cell_inkling: "Cell Inkling",
  cell_mercury: "Cell Mercury",
};

export function nodeLabel(node: NodeId): string {
  return NODE_LABELS[node];
}

/** "12:00 AM" … "6:00 AM", from elapsed seconds. `offsetHours` shifts the displayed hour. */
export function clockLabel(elapsed: number, secondsPerHour: number, offsetHours = 0): string {
  const totalMinutes = Math.floor((elapsed / secondsPerHour) * 60) + offsetHours * 60;
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute.toString().padStart(2, "0")} AM`;
}

export function towardOffice(node: NodeId, agent: AgentId): NodeId {
  if (node === homeCell(agent)) return "spine";
  if (node === "spine") return "airlock";
  if (node === "airlock") return "office";
  return node;
}

export function awayFromOffice(node: NodeId, agent: AgentId): NodeId {
  if (node === "airlock") return "spine";
  if (node === "spine") return homeCell(agent);
  return node;
}

export class NightSim {
  readonly config: NightConfig;
  readonly state: NightState;
  private readonly rng: () => number;
  private heatWarned = false;
  private linkWasHeld = false;

  constructor(config: NightConfig) {
    this.config = config;
    this.rng = createRng(config.seed);
    const locations = Object.fromEntries(
      ROSTER.map((agent) => [agent, homeCell(agent)]),
    ) as Record<AgentId, NodeId>;
    this.state = {
      phase: "active",
      elapsed: 0,
      hour: 0,
      seal: { shut: false, heat: 0, forcedOpen: false },
      locations,
      gpt: {
        nextContactAt: config.gpt.firstContactAt,
        contact: null,
        linkProgress: 0,
        contactsOpened: 0,
        linksCompleted: 0,
        contactsMissed: 0,
      },
      power: config.power ? { a: 100, b: 100, seated: "a", blackout: false } : null,
      prompts: {
        gemini: null,
        nextGemini: config.gemini?.firstAt ?? Number.POSITIVE_INFINITY,
        claude: null,
        nextClaude: config.claude?.firstAt ?? Number.POSITIVE_INFINITY,
        grok: null,
        nextGrok: config.grok?.firstAt ?? Number.POSITIVE_INFINITY,
        inkling: null,
        nextInkling: config.inkling?.firstAt ?? Number.POSITIVE_INFINITY,
        museAway: 0,
        museWatch: 0,
        nemoAway: 0,
        nemoWatch: 0,
        nextMercury: config.mercury ? 25 : Number.POSITIVE_INFINITY,
      },
      breachedBy: null,
      log: [{ at: 0, text: config.openingLog ?? "Night 1 begins. All eight agents contained." }],
    };
  }

  get nightLength(): number {
    return this.config.secondsPerHour * this.config.hours;
  }

  get clock(): string {
    return clockLabel(this.state.elapsed, this.config.secondsPerHour, this.config.clockOffsetHours ?? 0);
  }

  private get active(): readonly AgentId[] {
    return this.config.active ?? ["gpt"];
  }

  private isActive(agent: AgentId): boolean {
    return this.active.includes(agent);
  }

  get linkActive(): boolean {
    return this.state.gpt.linkProgress > 0;
  }

  /** Push the next GPT contact back, e.g. so Amos can finish the walkthrough before the first call. */
  deferNextContact(seconds: number): void {
    if (!this.state.gpt.contact) this.state.gpt.nextContactAt += seconds;
  }

  /** Advance the night. Large deltas are split into fixed steps so a fast-forward never skips a rule. */
  tick(dt: number, input: NightInput): SimEvent[] {
    const events: SimEvent[] = [];
    let remaining = Math.max(0, dt);
    let sealCommand = input.sealCommand;
    let swapFuse = input.swapFuse ?? false;
    let geminiMark = input.geminiMark ?? null;
    let claudeChoice = input.claudeChoice ?? null;
    let obeyFake = input.obeyFake ?? false;
    while (remaining > 1e-9 && this.state.phase === "active") {
      const step = Math.min(STEP, remaining);
      remaining -= step;
      this.step(step, { ...input, sealCommand, swapFuse, geminiMark, claudeChoice, obeyFake }, events);
      sealCommand = null;
      swapFuse = false;
      geminiMark = null;
      claudeChoice = null;
      obeyFake = false;
    }
    if (dt === 0 && this.state.phase === "active") {
      if (sealCommand) this.applySealCommand(sealCommand, events);
      if (swapFuse) this.swapFuse(events);
    }
    return events;
  }

  private step(dt: number, input: NightInput, events: SimEvent[]): void {
    const s = this.state;

    // 1. Input
    if (input.sealCommand) this.applySealCommand(input.sealCommand, events);

    // 2. Night cycle
    s.elapsed += dt;
    const hour = Math.min(this.config.hours, Math.floor((s.elapsed + EPS) / this.config.secondsPerHour));
    if (hour !== s.hour) {
      s.hour = hour;
      if (hour < this.config.hours) {
        events.push({ type: "hour", hour });
        this.log(`${this.clock}.`);
      }
    }
    if (s.elapsed >= this.nightLength - EPS) {
      s.phase = "dawn";
      s.gpt.contact = null;
      s.gpt.linkProgress = 0;
      this.clearPrompts();
      this.log(this.config.dawnLog ?? "6:00 AM. Shift complete.");
      events.push({ type: "dawn" });
      return;
    }

    // 3. Power, then seal heat. A blackout freezes the door where it is.
    this.stepPower(dt, input, events);
    if (!s.power?.blackout) this.stepSeal(dt, events);

    // 4. Agents
    const blind = Boolean(s.power?.blackout || input.facingBack);
    this.stepGpt(dt, input.holdLink && !blind, events);
    this.stepOthers(dt, input, blind, events);

    // 5. Breach
    for (const agent of ROSTER) {
      if (s.locations[agent] === "office") {
        s.phase = "breached";
        s.breachedBy = agent;
        s.gpt.contact = null;
        s.gpt.linkProgress = 0;
        this.log(`BREACH. ${AGENT_NAMES[agent]} entered the office.`);
        events.push({ type: "breach", agent });
        return;
      }
    }
  }

  private applySealCommand(command: "shut" | "open", events: SimEvent[]): void {
    const seal = this.state.seal;
    if (this.state.power?.blackout) {
      events.push({ type: "sealRejected", reason: "blackout" });
      return;
    }
    if (this.linkActive) {
      events.push({ type: "sealRejected", reason: "linkActive" });
      return;
    }
    if (command === "shut") {
      if (seal.shut) return;
      if (seal.forcedOpen) {
        events.push({ type: "sealRejected", reason: "forcedOpen" });
        return;
      }
      seal.shut = true;
      this.log("Seal shut.");
      events.push({ type: "sealShut" });
    } else {
      if (!seal.shut) return;
      seal.shut = false;
      this.log("Seal open.");
      events.push({ type: "sealOpened" });
    }
  }

  private stepSeal(dt: number, events: SimEvent[]): void {
    const seal = this.state.seal;
    const cfg = this.config.seal;
    const nemoHot =
      this.isActive("nemotron") && this.state.locations.nemotron !== "cell_nemotron"
        ? (this.config.nemotron?.heatMultiplier ?? 1)
        : 1;
    if (seal.shut) {
      seal.heat = Math.min(cfg.forceOpenAt, seal.heat + cfg.heatGainShut * nemoHot * dt);
      if (!this.heatWarned && seal.heat >= cfg.warnAt) {
        this.heatWarned = true;
        events.push({ type: "heatWarning" });
      }
      if (seal.heat >= cfg.forceOpenAt) {
        seal.shut = false;
        seal.forcedOpen = true;
        this.log("Seal forced open: thermal limit.");
        events.push({ type: "sealForcedOpen" });
      }
    } else {
      seal.heat = Math.max(0, seal.heat - cfg.coolOpen * dt);
      if (seal.heat < cfg.warnAt - 10) this.heatWarned = false;
      if (seal.forcedOpen && seal.heat < cfg.relockBelow) {
        seal.forcedOpen = false;
        this.log("Seal cooled. Lock available.");
        events.push({ type: "sealRelockable" });
      }
    }
  }

  private stepGpt(dt: number, holdLink: boolean, events: SimEvent[]): void {
    const s = this.state;
    const gpt = s.gpt;
    const cfg = this.config.gpt;

    if (!gpt.contact) {
      gpt.linkProgress = 0;
      this.linkWasHeld = false;
      if (s.elapsed >= gpt.nextContactAt - EPS) {
        const window = cfg.windowByHour[Math.min(s.hour, cfg.windowByHour.length - 1)];
        gpt.contact = {
          openedAt: s.elapsed,
          deadline: s.elapsed + window,
          index: gpt.contactsOpened,
        };
        gpt.contactsOpened += 1;
        this.log("GPT contact opened.");
        events.push({ type: "contactOpened", index: gpt.contact.index, deadline: gpt.contact.deadline });
      }
      return;
    }

    // A completed hold resolves before the deadline on the same tick.
    if (holdLink) {
      if (!this.linkWasHeld) events.push({ type: "linkStarted" });
      this.linkWasHeld = true;
      gpt.linkProgress += dt;
      if (gpt.linkProgress >= cfg.linkHold - EPS) {
        const from = s.locations.gpt;
        const to = awayFromOffice(from, "gpt");
        s.locations.gpt = to;
        gpt.linksCompleted += 1;
        gpt.contact = null;
        gpt.linkProgress = 0;
        this.linkWasHeld = false;
        this.log(from === to ? "Link maintained. GPT remained in its cell." : `Link maintained. GPT moved: ${nodeLabel(from)} → ${nodeLabel(to)}.`);
        events.push({ type: "linkCompleted", from, to });
        if (from !== to) events.push({ type: "agentMoved", agent: "gpt", from, to });
        this.scheduleNextContact();
        return;
      }
    } else if (this.linkWasHeld) {
      this.linkWasHeld = false;
      gpt.linkProgress = 0;
      events.push({ type: "linkBroken" });
    }

    if (s.elapsed >= gpt.contact.deadline - EPS) {
      const from = s.locations.gpt;
      gpt.contact = null;
      gpt.linkProgress = 0;
      this.linkWasHeld = false;
      gpt.contactsMissed += 1;
      this.log("GPT contact missed.");
      events.push({ type: "contactMissed", from });
      const to = towardOffice(from, "gpt");
      if (to === "office" && s.seal.shut) {
        this.log("Airlock seal blocked GPT.");
        events.push({ type: "entryBlocked", agent: "gpt" });
      } else if (to !== from) {
        s.locations.gpt = to;
        if (to !== "office") this.log(`GPT moved: ${nodeLabel(from)} → ${nodeLabel(to)}.`);
        events.push({ type: "agentMoved", agent: "gpt", from, to });
      }
      this.scheduleNextContact();
    }
  }

  private stepPower(dt: number, input: NightInput, events: SimEvent[]): void {
    const power = this.state.power;
    const cfg = this.config.power;
    if (!power || !cfg) return;
    if (input.swapFuse && input.facingBack) this.swapFuse(events);
    const spare = power.seated === "a" ? "b" : "a";
    power[spare] = Math.min(100, power[spare] + cfg.recharge * dt);
    if (power.blackout) return;
    let drain = cfg.baseDrain;
    if (input.terminalUp) drain += cfg.terminalBonus;
    if (this.state.seal.shut) drain += cfg.sealBonus;
    if (this.isActive("nemotron") && this.state.locations.nemotron !== "cell_nemotron") drain += cfg.nemotronBonus;
    power[power.seated] = Math.max(0, power[power.seated] - drain * dt);
    if (power[power.seated] <= EPS) {
      power[power.seated] = 0;
      power.blackout = true;
      this.state.gpt.linkProgress = 0;
      this.linkWasHeld = false;
      this.log("Power lost. Station blackout.");
      events.push({ type: "blackout" });
    }
  }

  private swapFuse(events: SimEvent[]): void {
    const power = this.state.power;
    if (!power) return;
    power.seated = power.seated === "a" ? "b" : "a";
    const restored = power.blackout && power[power.seated] > 1;
    power.blackout = power[power.seated] <= 1;
    this.log(`Fuse ${power.seated.toUpperCase()} seated.`);
    events.push({ type: "fuseSwapped", seated: power.seated });
    if (restored) {
      this.log("Power restored.");
      events.push({ type: "powerRestored" });
    }
  }

  private stepOthers(dt: number, input: NightInput, blind: boolean, events: SimEvent[]): void {
    this.stepGemini(dt, input, blind, events);
    this.stepClaude(dt, input, blind, events);
    this.stepGrok(dt, input, blind, events);
    this.stepWatcher("muse", dt, input, blind, events);
    this.stepWatcher("nemotron", dt, input, blind, events);
    this.stepInkling(dt, input, blind, events);
    this.stepMercury(events);
  }

  private stepGemini(dt: number, input: NightInput, blind: boolean, events: SimEvent[]): void {
    const schedule = this.config.gemini;
    if (!schedule || !this.isActive("gemini")) return;
    const prompts = this.state.prompts;
    if (!prompts.gemini) {
      if (this.state.elapsed >= prompts.nextGemini - EPS) this.openGemini(schedule, events);
      return;
    }
    if (!blind && input.geminiMark) {
      const correct = (input.geminiMark === "left") === prompts.gemini.realLeft;
      prompts.gemini = null;
      this.log(correct ? "Gemini marked. It steps back." : "Wrong figure marked.");
      events.push({ type: "geminiResolved", correct });
      if (correct) this.retreat("gemini", events);
      else this.advance("gemini", events);
      prompts.nextGemini = this.state.elapsed + this.rollGap(schedule);
      return;
    }
    if (this.state.elapsed >= prompts.gemini.deadline - EPS) {
      prompts.gemini = null;
      this.log("Gemini window missed.");
      events.push({ type: "geminiResolved", correct: false });
      this.advance("gemini", events);
      prompts.nextGemini = this.state.elapsed + this.rollGap(schedule);
    }
    void dt;
  }

  private openGemini(schedule: PromptSchedule, events: SimEvent[]): void {
    const window = schedule.windowByHour[Math.min(this.state.hour, schedule.windowByHour.length - 1)];
    const realLeft = this.rng() < 0.5;
    this.state.prompts.gemini = { deadline: this.state.elapsed + window, realLeft };
    this.log("Gemini doubled on CAM 04.");
    events.push({ type: "geminiPrompt", realLeft, deadline: this.state.elapsed + window });
  }

  private stepClaude(dt: number, input: NightInput, blind: boolean, events: SimEvent[]): void {
    const schedule = this.config.claude;
    if (!schedule || !this.isActive("claude")) return;
    const prompts = this.state.prompts;
    if (this.state.gpt.contact) {
      if (!prompts.claude) prompts.nextClaude = Math.max(prompts.nextClaude, this.state.elapsed + 1);
      return;
    }
    if (!prompts.claude) {
      if (this.state.elapsed >= prompts.nextClaude - EPS) {
        const window = schedule.windowByHour[Math.min(this.state.hour, schedule.windowByHour.length - 1)];
        prompts.claude = { deadline: this.state.elapsed + window };
        this.log("Claude is on Comms.");
        events.push({ type: "claudePrompt", deadline: prompts.claude.deadline });
      }
      return;
    }
    if (!blind && input.claudeChoice) {
      const costly = input.claudeChoice === "costly";
      prompts.claude = null;
      this.log(costly ? "Claude accepted the costly answer." : "Claude rejected the answer.");
      events.push({ type: "claudeResolved", costly });
      if (costly) this.retreat("claude", events);
      else this.advance("claude", events);
      prompts.nextClaude = this.state.elapsed + this.rollGap(schedule);
      return;
    }
    if (this.state.elapsed >= prompts.claude.deadline - EPS) {
      prompts.claude = null;
      this.log("Claude got silence.");
      events.push({ type: "claudeResolved", costly: false });
      this.advance("claude", events);
      prompts.nextClaude = this.state.elapsed + this.rollGap(schedule);
    }
    void dt;
  }

  private grokHeld = 0;

  private stepGrok(dt: number, input: NightInput, blind: boolean, events: SimEvent[]): void {
    const schedule = this.config.grok;
    if (!schedule || !this.isActive("grok")) return;
    const prompts = this.state.prompts;
    const cams: NodeId[] = ["cell_gpt", "cell_gemini", "cell_claude", "spine", "airlock", "cell_muse"];
    if (!prompts.grok) {
      if (this.state.elapsed >= prompts.nextGrok - EPS) {
        const window = schedule.windowByHour[Math.min(this.state.hour, schedule.windowByHour.length - 1)];
        const camera = cams[Math.floor(this.rng() * cams.length)] ?? "spine";
        prompts.grok = { deadline: this.state.elapsed + window, camera };
        this.log(`Grok blacked out ${nodeLabel(camera)}.`);
        events.push({ type: "grokBlackout", camera, deadline: prompts.grok.deadline });
      }
      return;
    }
    if (!blind && input.watched === prompts.grok.camera) {
      this.grokHeld += dt;
      if (this.grokHeld >= 0.8) {
        prompts.grok = null;
        this.grokHeld = 0;
        this.log("Grok caught on the dead feed.");
        events.push({ type: "grokResolved", caught: true });
        this.retreat("grok", events);
        prompts.nextGrok = this.state.elapsed + this.rollGap(schedule);
        return;
      }
    } else {
      this.grokHeld = 0;
    }
    if (this.state.elapsed >= prompts.grok.deadline - EPS) {
      prompts.grok = null;
      this.log("Grok moved during the outage.");
      events.push({ type: "grokResolved", caught: false });
      this.advance("grok", events);
      prompts.nextGrok = this.state.elapsed + this.rollGap(schedule);
    }
  }

  private stepWatcher(agent: "muse" | "nemotron", dt: number, input: NightInput, blind: boolean, events: SimEvent[]): void {
    const schedule = agent === "muse" ? this.config.muse : this.config.nemotron;
    if (!schedule || !this.isActive(agent)) return;
    const prompts = this.state.prompts;
    const awayKey = agent === "muse" ? "museAway" : "nemoAway";
    const watchKey = agent === "muse" ? "museWatch" : "nemoWatch";
    const camera = homeCell(agent);
    const watching = !blind && input.watched === camera;
    if (watching) {
      prompts[awayKey] = 0;
      prompts[watchKey] += dt;
      if (prompts[watchKey] >= schedule.hold - EPS) {
        prompts[watchKey] = 0;
        this.log(`${AGENT_NAMES[agent]} held on camera. It steps back.`);
        this.retreat(agent, events);
      }
    } else {
      prompts[watchKey] = 0;
      prompts[awayKey] += dt;
      if (prompts[awayKey] >= schedule.step - EPS) {
        prompts[awayKey] = 0;
        this.log(`${AGENT_NAMES[agent]} moved while unwatched.`);
        this.advance(agent, events);
      }
    }
  }

  private stepInkling(dt: number, input: NightInput, blind: boolean, events: SimEvent[]): void {
    const schedule = this.config.inkling;
    if (!schedule || !this.isActive("inkling")) return;
    const prompts = this.state.prompts;
    if (!prompts.inkling) {
      if (this.state.elapsed >= prompts.nextInkling - EPS) {
        const window = schedule.windowByHour[Math.min(this.state.hour, schedule.windowByHour.length - 1)];
        prompts.inkling = { deadline: this.state.elapsed + window };
        this.log("Inkling forged a terminal prompt.");
        events.push({ type: "inklingPrompt", deadline: prompts.inkling.deadline });
      }
      return;
    }
    if (!blind && input.obeyFake) {
      prompts.inkling = null;
      this.log("Forged prompt obeyed.");
      events.push({ type: "inklingResolved", obeyed: true });
      this.advance("inkling", events);
      prompts.nextInkling = this.state.elapsed + this.rollGap(schedule);
      return;
    }
    if (this.state.elapsed >= prompts.inkling.deadline - EPS) {
      prompts.inkling = null;
      this.log("Forged prompt ignored.");
      events.push({ type: "inklingResolved", obeyed: false });
      this.retreat("inkling", events);
      prompts.nextInkling = this.state.elapsed + this.rollGap(schedule);
    }
    void dt;
  }

  private stepMercury(events: SimEvent[]): void {
    if (!this.config.mercury) return;
    if (this.state.elapsed < this.state.prompts.nextMercury - EPS) return;
    this.state.prompts.nextMercury = this.state.elapsed + this.config.mercury.step;
    this.log("Footsteps. Mercury is closer.");
    this.advance("mercury", events);
  }

  private advance(agent: AgentId, events: SimEvent[]): void {
    const from = this.state.locations[agent];
    const to = towardOffice(from, agent);
    if (to === "office" && this.state.seal.shut) {
      this.log(`Airlock seal blocked ${AGENT_NAMES[agent]}.`);
      events.push({ type: "entryBlocked", agent });
      return;
    }
    if (to === from) return;
    this.state.locations[agent] = to;
    if (to !== "office") this.log(`${AGENT_NAMES[agent]} moved: ${nodeLabel(from)} → ${nodeLabel(to)}.`);
    events.push({ type: "agentMoved", agent, from, to });
  }

  private retreat(agent: AgentId, events: SimEvent[]): void {
    const from = this.state.locations[agent];
    const to = awayFromOffice(from, agent);
    if (to === from) return;
    this.state.locations[agent] = to;
    this.log(`${AGENT_NAMES[agent]} moved: ${nodeLabel(from)} → ${nodeLabel(to)}.`);
    events.push({ type: "agentMoved", agent, from, to });
  }

  private rollGap(schedule: PromptSchedule): number {
    const gaps = schedule.gapByHour;
    const [min, max] = gaps[Math.min(this.state.hour, gaps.length - 1)];
    return rangeFrom(this.rng, min, max);
  }

  private clearPrompts(): void {
    const prompts = this.state.prompts;
    prompts.gemini = null;
    prompts.claude = null;
    prompts.grok = null;
    prompts.inkling = null;
  }

  private scheduleNextContact(): void {
    const s = this.state;
    const gaps = this.config.gpt.gapByHour;
    const [min, max] = gaps[Math.min(s.hour, gaps.length - 1)];
    s.gpt.nextContactAt = s.elapsed + rangeFrom(this.rng, min, max);
  }

  private log(text: string): void {
    this.state.log.push({ at: this.state.elapsed, text });
  }
}
