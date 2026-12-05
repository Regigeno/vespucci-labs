import type { Game, Scene } from "../game";
import type { VoiceHandle } from "../audio/AudioEngine";
import { drawGlow, drawSurfaceGrain, hash1 } from "../gfx/palette";
import { drawAgentSprite } from "../gfx/sprites";
import { NightSim } from "../sim/night";
import { buildNight } from "../sim/nights";
import { overtimeComplete } from "../sim/campaign";
import { AGENT_NAMES, type AgentId, type NodeId, type SimEvent } from "../sim/types";
import { AmosDirector, type DirectorContext } from "../script/amos";
import { GptScript } from "../script/gpt";
import { OfficeView } from "../night/OfficeView";
import { PAGES, Terminal, type TerminalPage } from "../night/Terminal";
import { Hud } from "../night/Hud";
import { el } from "../ui/dom";

export interface NightOutcome {
  result: "dawn" | "breach";
  clock: string;
  agent: AgentId | null;
  linksCompleted: number;
  contactsMissed: number;
  sealShuts: number;
  peakHeat: number;
}

type Ending = { kind: "breach" | "dawn"; t: number; fired: Set<string>; agent: AgentId };

export interface NightMode {
  night: number;
  diffusion?: boolean;
  extraHour?: boolean;
}

const GREET: Record<number, string> = {
  2: "Gemini is active tonight, and GPT has not gone back to sleep. If camera four shows two of them, mark the real one.",
  3: "Claude is talking now. Silence is an answer it does not like. The costly reply is the one that sends it back.",
  4: "Grok kills a feed and moves while it is dead. Open that camera before the outage ends.",
  5: "Muse walks when you are not looking at her camera. The piano is the tell. Hold the feed and she sits back down.",
  6: "Nemotron is out. The door heats faster, the fuses drain faster, and the glass fogs. Watch its camera to vent it.",
  7: "Inkling will put words on your terminal that I did not send. Ignore them. Obeying is how it gets closer.",
};

const FIRST_CONTACT_LATEST = 115;
const SCARE_W = 960;
const SCARE_H = 540;

export class NightScene implements Scene {
  readonly root: HTMLElement;
  private readonly mode: NightMode;
  private readonly sim: NightSim;
  private readonly director = new AmosDirector();
  private readonly gpt = new GptScript();
  private readonly office: OfficeView;
  private readonly terminal: Terminal;
  private readonly hud: Hud;
  private readonly jumpscare: HTMLElement;
  private readonly scareCanvas: HTMLCanvasElement;
  private readonly scareCtx: CanvasRenderingContext2D;
  private readonly dawnOverlay: HTMLElement;

  private holdKey = false;
  private holdPointer = false;
  private pendingSeal: "shut" | "open" | null = null;
  private pendingSwap = false;
  private pendingMark: "left" | "right" | null = null;
  private pendingClaude: "costly" | "selfish" | null = null;
  private pendingObey = false;
  private readonly prompts: HTMLElement;
  private readonly fireButton: HTMLButtonElement;
  private readonly turnButton: HTMLButtonElement;
  private promptKey = "";
  private voice: VoiceHandle | null = null;
  private voiceLineId: string | null = null;
  private callSeconds = 0;
  private pulseTimer = 0;
  private sashaAt: number | null = null;
  private ending: Ending | null = null;
  private readonly stats = { sealShuts: 0, peakHeat: 0 };

  constructor(
    private readonly game: Game,
    mode: NightMode = { night: 1 },
  ) {
    this.mode = mode;
    this.sim = new NightSim(buildNight(mode));
    this.office = new OfficeView(
      () => this.setTerminal(true),
      () => this.answerPhone(),
      (which) => {
        if (this.sim.state.power?.seated !== which) this.pendingSwap = true;
      },
    );
    this.terminal = new Terminal({
      onPage: (page) => this.setPage(page),
      onCamera: (node) => this.setCamera(node),
      onSealToggle: () => this.toggleSeal(),
      onHold: (active) => (this.holdPointer = active),
      onLower: () => this.setTerminal(false),
    });
    this.hud = new Hud(
      () => this.answerPhone(),
      (id) => this.director.choose(id),
    );
    this.scareCanvas = el("canvas", "jumpscare-canvas") as HTMLCanvasElement;
    this.scareCanvas.width = SCARE_W;
    this.scareCanvas.height = SCARE_H;
    this.scareCtx = this.scareCanvas.getContext("2d")!;
    this.jumpscare = el("div", "jumpscare", [this.scareCanvas]);

    this.dawnOverlay = el("div", "dawn-overlay", [
      el("div", "dawn-time", [mode.extraHour ? "7:00 AM" : "6:00 AM"]),
      el("div", "dawn-sub", [mode.extraHour ? "Extra hour complete" : "Shift complete"]),
    ]);
    this.prompts = el("div", "night-prompts");
    this.fireButton = el("button", "fire-button", ["Set the fire"]);
    this.fireButton.addEventListener("click", () => this.game.goEnding("arsonist"));
    this.turnButton = el("button", "turn-button", [el("span", "turn-label", ["Turn around"]), el("span", "turn-key", ["Q"])], {
      "aria-label": "Turn around to the fuses",
    });
    this.turnButton.addEventListener("click", () => this.toggleFacing());

    this.root = el("div", "scene night", [
      this.office.root,
      this.terminal.root,
      this.hud.root,
      this.prompts,
      this.fireButton,
      this.turnButton,
      this.dawnOverlay,
      this.jumpscare,
    ]);
    this.hud.setNight(mode.extraHour ? "OVERTIME" : mode.diffusion ? "NIGHT 7" : `NIGHT ${mode.night}`);
    if (mode.night > 1 || mode.extraHour || mode.diffusion) {
      const line = mode.diffusion
        ? "You wanted the truth about Cell 10. Mercury is awake. I can't see it either. Listen."
        : mode.extraHour
          ? "One more hour. Stay at the desk. Be very sure."
          : (GREET[mode.night] ?? "Same rules. New company.");
      this.director.greet(mode.extraHour ? "ot6" : mode.diffusion ? "diff" : `n${mode.night}`, line);
    }

    this.root.addEventListener("pointermove", (e) => {
      const p = this.game.toStage(e.clientX, e.clientY);
      this.office.look(p.x, p.y);
    });
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
    this.onBlur = this.onBlur.bind(this);

    if (game.params.debug) (window as unknown as { __night: NightScene }).__night = this;
  }

  enter(): void {
    this.game.audio.setRain(0.7, true, 2);
    this.game.audio.setHum(1, 2);
    this.terminal.setCamera("cell_gpt");
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  exit(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.voice?.stop();
    this.game.audio.setRinging(false);
  }

  /** Read-only snapshot for automated tests and debugging. */
  get debugState() {
    return {
      sim: this.sim.state,
      terminalOpen: this.terminal.open,
      page: this.terminal.page,
      camera: this.terminal.camera,
      call: this.director.call,
      line: this.director.speaking?.line.id ?? null,
      choice: this.director.pendingChoice?.line.id ?? null,
    };
  }

  /** Debug helper (?debug) to move any of the 7 agents to any room and inspect its pose live. */
  setLocation(agent: AgentId, node: NodeId): void {
    const prev = this.sim.state.locations[agent];
    this.sim.state.locations[agent] = node;
    this.terminal.flagMovement([prev, node]);
  }

  /** Debug helper (?debug) to preview any agent's animated jumpscare sequence. */
  triggerScare(agent: AgentId = "gpt"): void {
    this.sim.state.breachedBy = agent;
    this.startEnding("breach", agent);
  }

  update(dt: number): void {
    const s = this.sim.state;

    if (!this.ending) {
      if (
        this.mode.night === 1 &&
        !this.mode.extraHour &&
        !this.director.tutorialComplete &&
        s.gpt.contactsOpened === 0 &&
        s.elapsed < FIRST_CONTACT_LATEST &&
        s.gpt.nextContactAt - s.elapsed < 2
      ) {
        this.sim.deferNextContact(dt);
      }

      const blind = Boolean(s.power?.blackout || this.office.rear);
      const holdLink =
        (this.holdKey || this.holdPointer) &&
        !blind &&
        this.terminal.open &&
        this.terminal.page === "comms" &&
        s.gpt.contact !== null;
      const watched = !blind && this.terminal.open && this.terminal.page === "cameras" ? this.terminal.camera : null;
      const events = this.sim.tick(dt, {
        holdLink,
        sealCommand: this.pendingSeal,
        terminalUp: this.terminal.open,
        facingBack: this.office.rear,
        swapFuse: this.pendingSwap,
        watched,
        geminiMark: this.pendingMark,
        claudeChoice: this.pendingClaude,
        obeyFake: this.pendingObey,
      });
      this.pendingSeal = null;
      this.pendingSwap = false;
      this.pendingMark = null;
      this.pendingClaude = null;
      this.pendingObey = false;
      for (const event of events) this.handle(event);

      if (this.sashaAt !== null && s.elapsed >= this.sashaAt) {
        this.sashaAt = null;
        this.director.notify({ type: "gptMentionedSasha" }, this.ctx());
      }
    }

    this.stats.peakHeat = Math.max(this.stats.peakHeat, s.seal.heat);
    this.director.update(dt, this.ctx());
    this.syncPhone(dt);

    if (s.gpt.linkProgress > 0) {
      this.pulseTimer -= dt;
      if (this.pulseTimer <= 0) {
        this.pulseTimer = 0.5;
        this.game.audio.linkPulse(s.gpt.linkProgress / this.sim.config.gpt.linkHold);
      }
    } else {
      this.pulseTimer = 0;
    }

    const contact = s.gpt.contact;
    this.terminal.render(dt, {
      elapsed: s.elapsed,
      secondsPerHour: this.sim.config.secondsPerHour,
      clock: this.sim.clock,
      locations: s.locations,
      seal: s.seal,
      relockBelow: this.sim.config.seal.relockBelow,
      heatGainShut: this.sim.config.seal.heatGainShut,
      coolOpen: this.sim.config.seal.coolOpen,
      contact: contact ? { remaining: Math.max(0, contact.deadline - s.elapsed), total: contact.deadline - contact.openedAt } : null,
      linkProgress: s.gpt.linkProgress,
      linkHold: this.sim.config.gpt.linkHold,
      linkLine: this.gpt.duringLink(s.gpt.linkProgress, this.sim.config.gpt.linkHold),
      log: s.log,
    });

    const seatedCharge = s.power ? (s.power.seated === "a" ? s.power.a : s.power.b) : 100;
    this.turnButton.classList.toggle("low", !this.ending && !this.office.rear && seatedCharge <= 25);

    this.office.update(dt, {
      elapsed: s.elapsed,
      secondsPerHour: this.sim.config.secondsPerHour,
      sealShut: s.seal.shut,
      forcedOpen: s.seal.forcedOpen,
      heat: s.seal.heat,
      gptInAirlock: s.locations.gpt === "airlock" || s.locations.mercury === "airlock",
      ringing: this.director.ringing,
      onCall: this.director.call === "connected",
      contactOpen: contact !== null,
      terminalOpen: this.terminal.open,
      blackout: Boolean(s.power?.blackout),
      fuseA: s.power?.a ?? 100,
      fuseB: s.power?.b ?? 100,
      seated: s.power?.seated ?? "a",
    });
    this.renderPrompts();
    const canBurn =
      this.mode.night === 7 &&
      !this.mode.diffusion &&
      !this.mode.extraHour &&
      !this.ending &&
      overtimeComplete(this.game.campaign) &&
      s.hour >= 4 &&
      s.phase === "active";
    this.fireButton.classList.toggle("show", canBurn);

    this.hud.update(dt, {
      clock: this.ending?.kind === "dawn" ? "6:00 AM" : this.sim.clock,
      sealShut: s.seal.shut,
      forcedOpen: s.seal.forcedOpen,
      heat: s.seal.heat,
      ringing: this.director.ringing,
      onCall: this.director.call === "connected",
      callSeconds: this.callSeconds,
      amosTalking: this.director.speaking !== null,
      contactRemaining: contact ? Math.max(0, contact.deadline - s.elapsed) : null,
      commsVisible: this.terminal.open && this.terminal.page === "comms",
    });

    if (this.ending) this.updateEnding(dt);
  }

  // ------------------------------------------------------------------ events

  private handle(event: SimEvent): void {
    const audio = this.game.audio;
    const s = this.sim.state;
    switch (event.type) {
      case "contactOpened": {
        audio.chime();
        const line = this.gpt.opener(s.locations.gpt);
        this.terminal.addTranscript("gpt", line.text, s.elapsed);
        if (line.mentionsSasha) this.sashaAt = s.elapsed + 3;
        break;
      }
      case "linkBroken":
        audio.linkBroken();
        this.terminal.addTranscript("sys", "Link dropped. Progress lost.", s.elapsed);
        break;
      case "linkCompleted":
        audio.linkComplete();
        this.terminal.addTranscript("sys", "Link maintained. Contact closed.", s.elapsed);
        this.terminal.addTranscript("gpt", this.gpt.afterLink(event.from !== event.to), s.elapsed);
        break;
      case "contactMissed":
        audio.staticBurst(0.45, 0.08);
        this.terminal.addTranscript("sys", "No response. Contact closed.", s.elapsed);
        this.terminal.addTranscript("gpt", this.gpt.missed(), s.elapsed);
        break;
      case "agentMoved":
        this.terminal.flagMovement([event.from, event.to]);
        if (event.to !== "office") {
          audio.distantStep();
          this.office.bump(0.15);
        }
        break;
      case "entryBlocked":
        audio.bang();
        this.office.bump(1.1);
        this.hud.showToast("IMPACT ON SEAL · ENTRY BLOCKED", 2.5);
        break;
      case "sealShut":
        this.stats.sealShuts += 1;
        audio.sealClank(true);
        this.office.bump(0.35);
        break;
      case "sealOpened":
        audio.sealClank(false);
        break;
      case "sealRejected":
        audio.sealRejected();
        this.hud.showToast(
          event.reason === "forcedOpen"
            ? "SEAL LOCKED OUT · COOLING BELOW 40%"
            : event.reason === "blackout"
              ? "NO POWER · SEAL IS DEAD"
              : "SEAL CONTROLS LOCKED DURING LINK",
        );
        break;
      case "blackout":
        audio.terminalOff();
        this.setTerminal(false);
        this.hud.showToast("BLACKOUT · TURN AROUND AND SEAT THE SPARE", 3);
        break;
      case "powerRestored":
        audio.terminalOn();
        this.hud.showToast("POWER RESTORED");
        break;
      case "geminiPrompt":
        audio.chime();
        this.hud.showToast("CAM 04 · TWO FIGURES");
        break;
      case "claudePrompt":
        audio.chime();
        this.terminal.addTranscript("sys", "Claude is on the line.", s.elapsed);
        break;
      case "grokBlackout":
        audio.staticBurst(0.4, 0.1);
        this.hud.showToast(`SIGNAL LOST · ${event.camera.replace("cell_", "").toUpperCase()}`);
        break;
      case "inklingPrompt":
        audio.chime();
        break;
      case "sealForcedOpen":
        audio.alarm();
        audio.sealClank(false);
        this.office.bump(0.5);
        this.hud.showToast("THERMAL LIMIT · SEAL FORCED OPEN", 3);
        break;
      case "sealRelockable":
        audio.keycard(true);
        this.hud.showToast("SEAL COOLED · LOCK AVAILABLE");
        break;
      case "heatWarning":
        audio.sealRejected();
        this.hud.showToast("SEAL HEAT CRITICAL");
        break;
      case "breach":
        this.startEnding("breach", event.agent);
        break;
      case "dawn":
        if (this.mode.extraHour) this.game.finishOvertime(6);
        else if (this.mode.diffusion) this.game.goEnding("diffusion");
        else if (this.mode.night >= 7) this.game.goChoice();
        else this.startEnding("dawn", "gpt");
        break;
      default:
        break;
    }
    this.director.notify(event, this.ctx());
  }

  private ctx(): DirectorContext {
    const s = this.sim.state;
    return { gptLocation: s.locations.gpt, sealShut: s.seal.shut, heat: s.seal.heat };
  }

  private syncPhone(dt: number): void {
    const audio = this.game.audio;
    audio.setRinging(this.director.ringing && !this.ending);
    if (this.director.call === "connected") this.callSeconds += dt;

    const speaking = this.director.speaking;
    const id = speaking?.line.id ?? null;
    if (id !== this.voiceLineId) {
      this.voice?.stop();
      this.voice = speaking ? audio.speak(speaking.line.speaker, speaking.remaining / this.game.params.speed) : null;
      this.voiceLineId = id;
    }
    this.hud.setLine(this.ending?.kind === "breach" ? null : (speaking?.line ?? null));
    const pending = this.director.pendingChoice;
    this.hud.setChoices(pending?.line.id ?? null, pending?.choices ?? null);
  }

  // ------------------------------------------------------------------ input

  private renderPrompts(): void {
    if (this.ending) {
      this.prompts.classList.remove("show");
      this.promptKey = "";
      return;
    }
    const prompts = this.sim.state.prompts;
    const key = [
      prompts.gemini ? `g${prompts.gemini.deadline}` : "",
      prompts.claude ? `c${prompts.claude.deadline}` : "",
      prompts.inkling ? `i${prompts.inkling.deadline}` : "",
      prompts.grok?.camera ? `k${prompts.grok.camera}${prompts.grok.deadline}` : "",
    ].join("|");
    if (key === this.promptKey) return;
    this.promptKey = key;
    const nodes: HTMLElement[] = [];
    if (prompts.gemini) {
      nodes.push(el("p", "prompt-copy", ["CAM 04 is showing two. Mark the real Gemini."]));
      nodes.push(el("div", "prompt-row", [
        this.promptButton("Left figure", () => (this.pendingMark = "left")),
        this.promptButton("Right figure", () => (this.pendingMark = "right")),
      ]));
    }
    if (prompts.claude) {
      nodes.push(el("p", "prompt-copy", ["Claude wants an answer. The truth costs you the rest of this call."]));
      nodes.push(el("div", "prompt-row", [
        this.promptButton("Tell it the truth", () => (this.pendingClaude = "costly")),
        this.promptButton("Brush it off", () => (this.pendingClaude = "selfish")),
      ]));
    }
    if (prompts.inkling) {
      nodes.push(el("p", "prompt-copy", ["TERMINAL NOTICE — not from Amos. Confirm the vent on Cell 09."]));
      nodes.push(el("div", "prompt-row", [this.promptButton("Confirm vent", () => (this.pendingObey = true))]));
    }
    if (prompts.grok?.camera) {
      const name = prompts.grok.camera.replace(/_/g, " ");
      nodes.push(el("p", "prompt-copy", [`Signal lost on ${name}. Open that camera.`]));
    }
    this.prompts.classList.toggle("show", nodes.length > 0);
    this.prompts.replaceChildren(...nodes);
  }

  private promptButton(label: string, run: () => void): HTMLButtonElement {
    const button = el("button", "prompt-btn", [label]);
    button.addEventListener("click", () => {
      this.game.audio.click();
      run();
    });
    return button;
  }

  private answerPhone(): void {
    if (!this.director.ringing || this.ending) return;
    this.game.audio.phonePickup();
    this.director.notify({ type: "phoneAnswered" }, this.ctx());
  }

  private toggleFacing(): void {
    if (this.ending) return;
    if (this.terminal.open) this.setTerminal(false, true);
    this.office.toggleRear();
    const rear = this.office.rear;
    const label = this.turnButton.querySelector(".turn-label");
    if (label) label.textContent = rear ? "Turn back" : "Turn around";
    this.turnButton.setAttribute("aria-label", rear ? "Turn back to the desk" : "Turn around to the fuses");
    this.turnButton.classList.toggle("rear", rear);
    this.game.audio.click();
  }

  private setTerminal(open: boolean, force = false): void {
    if (this.ending || open === this.terminal.open) return;
    if (!force && open && (this.sim.state.power?.blackout || this.office.rear)) return;
    if (!force && !open && this.sim.linkActive && !this.sim.state.power?.blackout) return;
    if (open) {
      this.office.root.style.transformOrigin = this.office.monitorOrigin();
      this.game.audio.terminalOn();
      this.director.notify({ type: "terminalOpened" }, this.ctx());
      if (this.terminal.page === "cameras") this.viewCamera(this.terminal.camera);
    } else {
      this.game.audio.terminalOff();
      this.holdPointer = false;
    }
    this.terminal.setOpen(open);
    this.office.root.classList.toggle("zoomed", open);
  }

  private setPage(page: TerminalPage): void {
    if (!this.terminal.open || this.ending) return;
    if (this.sim.linkActive && page !== "comms") {
      this.game.audio.sealRejected();
      return;
    }
    if (page === this.terminal.page) return;
    this.game.audio.click();
    this.terminal.setPage(page);
    if (page === "cameras") this.viewCamera(this.terminal.camera);
  }

  private setCamera(node: NodeId): void {
    if (this.ending) return;
    this.game.audio.staticBurst(0.14, 0.05);
    this.terminal.setCamera(node);
    this.terminal.cut();
    this.viewCamera(node);
  }

  private viewCamera(node: NodeId): void {
    this.director.notify({ type: "cameraViewed", node }, this.ctx());
  }

  private toggleSeal(): void {
    if (!this.terminal.open || this.ending) return;
    this.pendingSeal = this.sim.state.seal.shut ? "open" : "shut";
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.repeat && e.key !== "f" && e.key !== "F") return;
    const key = e.key.toLowerCase();
    if (key === " ") {
      e.preventDefault();
      this.setTerminal(!this.terminal.open);
    } else if (key === "escape") {
      this.setTerminal(false);
    } else if (key >= "1" && key <= "4") {
      if (!this.terminal.open) this.setTerminal(true);
      this.setPage(PAGES[Number(key) - 1]);
    } else if (key === "s") {
      this.toggleSeal();
    } else if (key === "f") {
      this.holdKey = true;
    } else if (key === "e") {
      this.answerPhone();
    } else if (key === "q") {
      this.toggleFacing();
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key.toLowerCase() === "f") this.holdKey = false;
  }

  private onBlur(): void {
    this.holdKey = false;
    this.holdPointer = false;
  }

  // ------------------------------------------------------------------ endings

  private startEnding(kind: "breach" | "dawn", agent: AgentId): void {
    this.ending = { kind, t: 0, fired: new Set(), agent };
    this.holdKey = false;
    this.holdPointer = false;
    this.terminal.setOpen(false);
    this.office.root.classList.remove("zoomed");
    this.root.classList.add(`ending-${kind}`);
    const audio = this.game.audio;
    if (kind === "breach") {
      this.voice?.stop();
      audio.setHum(0, 0.2);
      audio.bang();
      this.office.bump(1.4);
    } else {
      audio.dawnBells();
      this.dawnOverlay.classList.add("show");
    }
  }

  private updateEnding(dt: number): void {
    const ending = this.ending!;
    ending.t += dt / this.game.params.speed;
    const at = (id: string, time: number, run: () => void) => {
      if (ending.t >= time && !ending.fired.has(id)) {
        ending.fired.add(id);
        run();
      }
    };
    if (ending.kind === "breach") {
      at("scare", 1.6, () => {
        this.jumpscare.classList.add("show");
        this.game.audio.screech();
      });
      if (ending.t >= 1.6) {
        this.drawJumpscare(ending.agent, ending.t - 1.6);
      }
      at("out", 3.7, () => this.game.goGameOver(this.outcome("breach")));
    } else {
      at("out", 10, () => this.game.goShiftComplete(this.outcome("dawn")));
    }
  }

  private drawJumpscare(agent: AgentId, scareTime: number): void {
    const ctx = this.scareCtx;
    const progress = Math.min(1, scareTime / 2.1);
    const strobe = Math.sin(scareTime * 52) > 0 ? 1 : 0.35;

    // Dark office-breach crimson flash backdrop
    ctx.fillStyle = "#090406";
    ctx.fillRect(0, 0, SCARE_W, SCARE_H);
    drawGlow(ctx, SCARE_W * 0.5, SCARE_H * 0.48, SCARE_W * 0.6, `rgba(175, 22, 18, ${0.65 * strobe})`, "rgba(10, 4, 6, 0)");

    // Kinetic speed sparks & debris streaks
    ctx.save();
    ctx.strokeStyle = `rgba(255, 196, 165, ${0.42 * strobe})`;
    ctx.lineWidth = 2;
    const tick = Math.floor(scareTime * 24);
    for (let i = 0; i < 18; i++) {
      const a = hash1(tick * 7 + i * 13) * Math.PI * 2;
      const r0 = 95 + hash1(tick * 11 + i * 19) * 140;
      const r1 = r0 + 70 + hash1(i * 23) * 120;
      ctx.beginPath();
      ctx.moveTo(SCARE_W * 0.5 + Math.cos(a) * r0, SCARE_H * 0.48 + Math.sin(a) * r0);
      ctx.lineTo(SCARE_W * 0.5 + Math.cos(a) * r1, SCARE_H * 0.48 + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // Animated breaching animatronic sprite
    drawAgentSprite(
      ctx,
      agent,
      { x: SCARE_W * 0.52, y: SCARE_H * 0.68, scale: 1.42 },
      {
        time: scareTime,
        pose: "jumpscare",
        variant: "alt",
        tension: 1,
        flicker: strobe,
        scareProgress: progress,
      },
    );

    drawGlow(ctx, SCARE_W * 0.5, SCARE_H * 0.5, SCARE_W * 0.58, "rgba(0,0,0,0)", "rgba(0,0,0,0.75)");
    drawSurfaceGrain(ctx, SCARE_W, SCARE_H, 0.32);
  }

  private outcome(result: "dawn" | "breach"): NightOutcome {
    const s = this.sim.state;
    return {
      result,
      clock: this.sim.clock,
      agent: s.breachedBy,
      linksCompleted: s.gpt.linksCompleted,
      contactsMissed: s.gpt.contactsMissed,
      sealShuts: this.stats.sealShuts,
      peakHeat: Math.round(this.stats.peakHeat),
    };
  }
}

export function agentName(agent: AgentId | null): string {
  return agent ? AGENT_NAMES[agent] : "Something";
}
