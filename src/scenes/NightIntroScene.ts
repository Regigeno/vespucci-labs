import type { Game, Scene } from "../game";
import { RainLayer } from "../fx/Rain";
import { STAGE_H, STAGE_W } from "../constants";
import { diffusionIntro, introFor, overtimeNote, type IntroScript } from "../script/intros";
import { SPEAKER_NAMES, lineDuration } from "../script/dialogue";
import { el } from "../ui/dom";

export type IntroRequest = { kind: "night"; night: number } | { kind: "diffusion" } | { kind: "ot6" };

/**
 * A short scene before the desk. After Night 1 this replaces Amos's phone call:
 * either Sasha on the handset, or a tape from the operator who didn't clock out.
 */
export class NightIntroScene implements Scene {
  readonly root: HTMLElement;
  private readonly script: IntroScript;
  private readonly rain: RainLayer | null;
  private readonly subtitle: HTMLElement;
  private readonly subtitleName: HTMLElement;
  private readonly subtitleText: HTMLElement;
  private readonly callPanel: HTMLElement;
  private readonly card: HTMLElement;
  private readonly skipRing: HTMLElement;
  private readonly blackout: HTMLElement;
  private t = 0;
  private nextLine = 0;
  private lineEndsAt = 0;
  private skipHeld = 0;
  private skipKey = false;
  private finished = false;
  private voiceStop: (() => void) | null = null;

  constructor(
    private readonly game: Game,
    private readonly request: IntroRequest,
  ) {
    this.script = request.kind === "diffusion" ? diffusionIntro() : request.kind === "ot6" ? overtimeNote() : introFor(request.night);
    this.subtitleName = el("span", "sub-name");
    this.subtitleText = el("span", "sub-text");
    this.subtitle = el("div", "subtitle cs-subtitle", [this.subtitleName, this.subtitleText]);
    this.callPanel = el("div", "call-panel", [
      el("div", "call-avatar", [this.script.kind === "tape" ? "REC" : this.script.kind === "note" ? "—" : "S"]),
      el("div", "call-meta", [
        el("span", "call-name", [this.script.kind === "tape" ? "Prior operator" : this.script.kind === "note" ? "Desk" : "Sasha"]),
        el("span", "call-time", [this.script.kicker]),
      ]),
      el("div", "call-wave", [el("i"), el("i"), el("i"), el("i"), el("i")]),
    ]);
    if (this.script.kind !== "call") this.callPanel.classList.add("ended");
    this.card = el("div", "cs-card show", [
      el("div", "cs-card-time", [this.script.kicker]),
      el("div", "cs-card-night", [this.script.title]),
      el("div", "cs-card-place", [this.script.place]),
    ]);
    this.skipRing = el("div", "skip-hint", [el("span", "skip-fill"), "Hold Space to skip"]);
    this.blackout = el("div", "cs-blackout");
    this.rain = this.script.kind === "call" ? new RainLayer({ width: STAGE_W, height: STAGE_H, density: 420, wind: 0.08, lens: true, horizon: 0.7 }) : null;
    const backdrop = el("div", "intro-backdrop", [el("div", `intro-mark ${this.script.kind}`)]);
    this.root = el("div", `scene cutscene intro intro-${this.script.kind}`, [
      backdrop,
      this.rain?.canvas ?? false,
      el("div", "cs-grade"),
      el("div", "letterbox top"),
      el("div", "letterbox bottom"),
      this.callPanel,
      this.subtitle,
      this.skipRing,
      this.blackout,
      this.card,
    ]);
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
  }

  enter(): void {
    if (this.script.kind === "call") this.game.audio.setRain(0.85, false, 1.5);
    else this.game.audio.setRain(0, true, 0.4);
    this.game.audio.setHum(this.script.kind === "tape" ? 0.35 : 0.1, 1);
    if (this.script.kind === "tape") this.game.audio.staticBurst(0.4, 0.08);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  exit(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.voiceStop?.();
  }

  update(dt: number): void {
    if (this.finished) return;
    this.t += dt;
    this.updateSkip(dt);
    this.updateDialogue();
    this.rain?.update(dt);
    this.rain?.draw();
    if (this.t >= this.script.end) this.finish();
  }

  private updateDialogue(): void {
    const line = this.script.lines[this.nextLine];
    if (line && this.t >= line.at) {
      this.nextLine += 1;
      const duration = lineDuration(line.text);
      this.lineEndsAt = this.t + duration;
      this.subtitleName.textContent = line.speaker === "milo" ? "" : SPEAKER_NAMES[line.speaker];
      this.subtitleText.textContent = line.text;
      this.subtitle.dataset.speaker = line.speaker;
      this.subtitle.classList.add("show");
      this.callPanel.classList.toggle("talking", line.speaker === "sasha" || line.speaker === "tape");
      this.voiceStop?.();
      this.voiceStop = this.game.audio.speak(line.speaker, duration).stop;
    }
    if (this.t >= this.lineEndsAt && this.subtitle.classList.contains("show")) {
      this.subtitle.classList.remove("show");
      this.callPanel.classList.remove("talking");
    }
  }

  private updateSkip(dt: number): void {
    if (this.skipKey) {
      this.skipHeld += dt / this.game.params.speed;
      if (this.skipHeld >= 0.7) this.finish();
    } else {
      this.skipHeld = Math.max(0, this.skipHeld - dt * 2);
    }
    this.skipRing.style.setProperty("--fill", String(Math.min(1, this.skipHeld / 0.7)));
    this.skipRing.classList.toggle("active", this.skipHeld > 0);
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.voiceStop?.();
    if (this.request.kind === "diffusion") this.game.beginDiffusion();
    else if (this.request.kind === "ot6") this.game.beginExtraHour();
    else this.game.goNight();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key === " " || e.key === "Escape") {
      e.preventDefault();
      this.skipKey = true;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key === " " || e.key === "Escape") this.skipKey = false;
  }
}
