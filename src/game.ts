import { AudioEngine } from "./audio/AudioEngine";
import { el } from "./ui/dom";
import { SplashScene } from "./scenes/SplashScene";
import { TitleScene } from "./scenes/TitleScene";
import { CutsceneScene } from "./scenes/CutsceneScene";
import { NightIntroScene } from "./scenes/NightIntroScene";
import { NightScene, type NightOutcome } from "./scenes/NightScene";
import { ShiftCompleteScene } from "./scenes/ShiftCompleteScene";
import { GameOverScene } from "./scenes/GameOverScene";
import { OvertimeScene } from "./scenes/OvertimeScene";
import { ChoiceScene } from "./scenes/ChoiceScene";
import { EndingScene, type EndingId } from "./scenes/EndingScene";
import { NIGHT_PAY, OT_PAY, clearCampaign, loadCampaign, newCampaign, saveCampaign, type Campaign } from "./sim/campaign";

import { STAGE_H, STAGE_W } from "./constants";
import { View3D } from "./three/View3D";
import { Exterior } from "./three/world/Exterior";
import { Facility } from "./three/world/Facility";

export interface Scene {
  readonly root: HTMLElement;
  enter(): void;
  update(dt: number): void;
  exit(): void;
}

export interface GameParams {
  /** Time multiplier for testing (e.g. ?speed=10). */
  speed: number;
  /** Jump straight to a scene: title, cutscene, night. */
  start: "splash" | "title" | "cutscene" | "night";
  debug: boolean;
  /** Open one overtime shift directly: ?ot=1 */
  ot: 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** Play the pre-night scene: ?intro=2 */
  intro: number | null;
  /** Fixed render resolution, 0.2 to 1. Normally it adapts to the frame rate. */
  quality: number | null;
}

const COMPLETE_KEY = "vespucci.night1.complete";

export class Game {
  readonly stage: HTMLElement;
  readonly audio = new AudioEngine();
  readonly params: GameParams;
  readonly view: View3D;
  campaign: Campaign;
  private facilityWorld: Facility | null = null;
  private exteriorWorld: Exterior | null = null;
  private readonly fade: HTMLElement;
  private scene: Scene | null = null;
  private last = performance.now();
  private transitioning = false;

  constructor(container: HTMLElement) {
    this.params = readParams();
    this.campaign = loadCampaign() ?? newCampaign();
    this.stage = el("div", "stage");
    this.fade = el("div", "stage-fade");
    this.view = new View3D(this.params.quality);
    this.stage.append(this.view.canvas, this.fade);
    if (!this.view.supported) {
      this.stage.append(el("div", "no-webgl", ["Vespucci Labs needs WebGL 2. Turn on hardware acceleration, or try another browser."]));
    }
    container.append(this.stage);
    this.resize();
    window.addEventListener("resize", () => this.resize());
    // Space and Enter are game keys; a button left focused by a click would also activate on them.
    document.addEventListener(
      "keydown",
      (e) => {
        if (!(document.activeElement instanceof HTMLButtonElement)) return;
        if (e.key === " " || e.key === "Enter") e.preventDefault();
        document.activeElement.blur();
      },
      true,
    );
    requestAnimationFrame((t) => this.loop(t));
    if (this.params.debug) (window as unknown as { __game: Game }).__game = this;
  }

  start(): void {
    if (this.params.ot) {
      this.audio.unlock();
      this.goOvertime(this.params.ot);
      return;
    }
    if (this.params.intro) {
      this.audio.unlock();
      this.campaign.night = this.params.intro;
      this.goPrelude();
      return;
    }
    switch (this.params.start) {
      case "title":
        this.audio.unlock();
        this.goTitle(true);
        break;
      case "cutscene":
        this.audio.unlock();
        this.goCutscene(true);
        break;
      case "night":
        this.audio.unlock();
        this.goNight(true);
        break;
      default:
        this.setScene(new SplashScene(this));
    }
  }

  /** Sector B2. Built on first use and kept, so later nights start at once. */
  get facility(): Facility {
    this.facilityWorld ??= new Facility(this.view.lowPower ? 512 : 1024);
    return this.facilityWorld;
  }

  /** The lot and the building, for the title and the story scenes. */
  get exterior(): Exterior {
    this.exteriorWorld ??= new Exterior(this.view.lowPower ? 512 : 1024);
    return this.exteriorWorld;
  }

  get nightOneComplete(): boolean {
    try {
      return localStorage.getItem(COMPLETE_KEY) === "1";
    } catch {
      return false;
    }
  }

  goTitle(instant = false): void {
    this.transition(() => new TitleScene(this), instant ? 0 : 1.2);
  }

  goCutscene(instant = false): void {
    this.transition(() => new CutsceneScene(this), instant ? 0 : 1.6);
  }

  beginCampaign(): void {
    this.campaign = newCampaign();
    clearCampaign();
    this.goCutscene();
  }

  goNight(instant = false): void {
    this.transition(() => new NightScene(this, { night: this.campaign.night }), instant ? 0 : 0.8);
  }

  /** Cutscene before the current campaign night. Night 1 is the walk to the door. */
  goPrelude(): void {
    if (this.campaign.night <= 1) this.goCutscene();
    else this.transition(() => new NightIntroScene(this, { kind: "night", night: this.campaign.night }), 0.6);
  }

  goDiffusion(): void {
    this.transition(() => new NightIntroScene(this, { kind: "diffusion" }), 0.6);
  }

  beginDiffusion(): void {
    this.transition(() => new NightScene(this, { night: 7, diffusion: true }), 0.7);
  }

  goOvertime(id: 1 | 2 | 3 | 4 | 5 | 6): void {
    if (id === 6) this.transition(() => new NightIntroScene(this, { kind: "ot6" }), 0.45);
    else this.transition(() => new OvertimeScene(this, id), 0.45);
  }

  beginExtraHour(): void {
    this.transition(() => new NightScene(this, { night: 6, extraHour: true }), 0.6);
  }

  advanceNight(): void {
    this.campaign.night = Math.min(7, this.campaign.night + 1);
    this.persist();
    this.goPrelude();
  }

  skipOvertime(): void {
    this.campaign.streak = false;
    this.campaign.night = Math.min(7, this.campaign.night + 1);
    this.persist();
    this.goPrelude();
  }

  finishOvertime(id: number): void {
    if (!this.campaign.cleared.includes(id)) {
      this.campaign.cleared.push(id);
      this.campaign.money += OT_PAY;
    }
    this.campaign.night = Math.min(7, id + 1);
    this.persist();
    this.goPrelude();
  }

  goShiftComplete(outcome: NightOutcome): void {
    this.campaign.money += NIGHT_PAY;
    if (this.campaign.night === 1) {
      try {
        localStorage.setItem(COMPLETE_KEY, "1");
      } catch {
        // storage unavailable; the badge is cosmetic
      }
    }
    this.persist();
    this.transition(() => new ShiftCompleteScene(this, outcome), 2);
  }

  goChoice(): void {
    this.campaign.money += NIGHT_PAY;
    this.persist();
    this.transition(() => new ChoiceScene(this), 1.2);
  }

  goEnding(kind: EndingId): void {
    if (kind === "arsonist") this.campaign.money += NIGHT_PAY;
    const shown = this.campaign.money;
    clearCampaign();
    this.campaign = newCampaign();
    this.transition(() => new EndingScene(this, kind, shown), 1.2);
  }

  goGameOver(outcome: NightOutcome): void {
    this.transition(() => new GameOverScene(this, outcome), 0);
  }

  /** Convert a pointer position to stage pixels. */
  toStage(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.stage.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * STAGE_W,
      y: ((clientY - rect.top) / rect.height) * STAGE_H,
    };
  }

  private persist(): void {
    saveCampaign(this.campaign);
  }

  private transition(make: () => Scene, seconds: number): void {
    if (this.transitioning) return;
    if (seconds <= 0 || !this.scene) {
      this.setScene(make());
      return;
    }
    this.transitioning = true;
    this.fade.style.transitionDuration = `${seconds / 2}s`;
    this.fade.classList.add("on");
    window.setTimeout(() => {
      this.setScene(make());
      this.fade.classList.remove("on");
      this.transitioning = false;
    }, (seconds / 2) * 1000);
  }

  private setScene(next: Scene): void {
    if (this.scene) {
      this.scene.exit();
      this.scene.root.remove();
    }
    this.scene = next;
    this.stage.insertBefore(next.root, this.fade);
    next.enter();
  }

  private loop(now: number): void {
    const frame = (now - this.last) / 1000;
    const real = Math.min(0.1, frame);
    this.view.tune(frame);
    this.last = now;
    const dt = real * this.params.speed;
    this.audio.update(real);
    this.scene?.update(dt);
    requestAnimationFrame((t) => this.loop(t));
  }

  private resize(): void {
    const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
    this.stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    this.view.setStageScale(scale);
  }
}

function readParams(): GameParams {
  const q = new URLSearchParams(window.location.search);
  const speed = Number(q.get("speed") ?? "1");
  const start = q.get("start");
  return {
    speed: Number.isFinite(speed) && speed > 0 ? Math.min(speed, 60) : 1,
    start: start === "title" || start === "cutscene" || start === "night" ? start : "splash",
    debug: q.has("debug"),
    ot: otParam(q.get("ot")),
    intro: introParam(q.get("intro")),
    quality: qualityParam(q.get("quality")),
  };
}

function otParam(raw: string | null): 1 | 2 | 3 | 4 | 5 | 6 | null {
  const n = Number(raw);
  return n === 1 || n === 2 || n === 3 || n === 4 || n === 5 || n === 6 ? n : null;
}

function qualityParam(raw: string | null): number | null {
  const n = Number(raw);
  return raw !== null && n > 0 ? Math.min(1, Math.max(0.2, n)) : null;
}

function introParam(raw: string | null): number | null {
  const n = Number(raw);
  return n >= 2 && n <= 7 ? n : null;
}
