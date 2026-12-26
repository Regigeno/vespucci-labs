import * as THREE from "three";
import type { Game, Scene } from "../game";
import { lerp, smooth } from "../gfx/palette";
import type { VoiceHandle } from "../audio/AudioEngine";
import { CUTSCENE_TIMING as T, SASHA_CALL } from "../script/cutscene";
import { SPEAKER_NAMES, lineDuration } from "../script/dialogue";
import { el } from "../ui/dom";

/** Steps per second while walking. */
const CADENCE = 1.75;

export class CutsceneScene implements Scene {
  readonly root: HTMLElement;
  private readonly subtitle: HTMLElement;
  private readonly subtitleName: HTMLElement;
  private readonly subtitleText: HTMLElement;
  private readonly callTimer: HTMLElement;
  private readonly callPanel: HTMLElement;
  private readonly card: HTMLElement;
  private readonly blackout: HTMLElement;
  private readonly skipRing: HTMLElement;

  private t = 0;
  private phase = 0;
  private nextLine = 0;
  private lineEndsAt = 0;
  private voice: VoiceHandle | null = null;
  private fired = new Set<string>();
  private skipHeld = 0;
  private skipping = false;
  private finished = false;

  constructor(private readonly game: Game) {
    this.subtitleName = el("span", "sub-name");
    this.subtitleText = el("span", "sub-text");
    this.subtitle = el("div", "subtitle cs-subtitle", [this.subtitleName, this.subtitleText]);

    this.callTimer = el("span", "call-time", ["0:00"]);
    this.callPanel = el("div", "call-panel", [
      el("div", "call-avatar", ["S"]),
      el("div", "call-meta", [el("span", "call-name", ["Sasha"]), this.callTimer]),
      el("div", "call-wave", [el("i"), el("i"), el("i"), el("i"), el("i")]),
    ]);

    this.card = el("div", "cs-card", [
      el("div", "cs-card-time", ["12:00 AM"]),
      el("div", "cs-card-night", ["Night 1"]),
      el("div", "cs-card-place", ["Vespucci Labs · Monitoring Station 4"]),
    ]);
    this.blackout = el("div", "cs-blackout");
    this.skipRing = el("div", "skip-hint", [el("span", "skip-fill"), "Hold Space to skip"]);

    this.root = el("div", "scene cutscene", [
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

  private skipKey = false;

  enter(): void {
    this.game.audio.setRain(1, false, 3);
    this.game.audio.setHum(0);
    this.game.exterior.set("storm");
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  exit(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.voice?.stop();
  }

  update(dt: number): void {
    if (this.finished) return;
    this.t += dt;
    const t = this.t;

    this.updateSkip(dt);
    this.updateCamera(dt, t);
    this.updateDialogue(t);
    this.updateEvents(t);

    const seconds = Math.max(0, Math.floor(t + 214));
    this.callTimer.textContent = `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, "0")}`;
  }

  /** One unbroken walk: through the gate, across the lot, up to the card reader, in. */
  private updateCamera(dt: number, t: number): void {
    const { exterior, view } = this.game;
    const walking = 1 - smooth(T.stopWalking - 2.5, T.stopWalking, t);
    const before = this.phase;
    this.phase += dt * Math.PI * CADENCE * walking;
    if (Math.floor(before / Math.PI) !== Math.floor(this.phase / Math.PI)) this.game.audio.footstep();

    const walked = Math.min(1, t / T.stopWalking);
    const inside = smooth(T.doorOpen + 0.3, T.fadeOut + 1.4, t);
    const z = lerp(lerp(23, -18.7, 1 - (1 - walked) ** 1.12), -21.6, inside);
    const x = lerp(lerp(1.5, 0.45, smooth(0.1, 0.9, walked)), 0.05, inside);
    const eye = exterior.eye;
    eye.fov = 50 - 6 * smooth(T.shotSwapStart, T.stopWalking, t);
    eye.position.set(x + Math.sin(this.phase) * 0.028 * walking, 1.66 + Math.abs(Math.cos(this.phase)) * 0.038 * walking, z);

    // He looks the place over, checks the mast on the thunder, then finds the reader.
    const near = smooth(T.shotSwapStart - 4, T.shotSwapEnd + 3, t);
    const glance = smooth(8, 10.5, t) * (1 - smooth(14, 17, t));
    const swipe = smooth(T.hangUp - 0.2, T.keycard - 0.3, t) * (1 - smooth(T.keycard + 0.4, T.doorOpen + 0.2, t));
    LOOK.set(
      lerp(3.2 + Math.sin(t * 0.21) * 1.6 - glance * 6.5, 0.15, near) + swipe * 0.62,
      lerp(4.6 + glance * 4.5, 1.6, near) - swipe * 0.2,
      z < -20 ? -26 : -21,
    );
    eye.lookAt(LOOK);
    eye.rotation.z += Math.sin(this.phase) * 0.005 * walking;
    eye.updateProjectionMatrix();

    exterior.rainfall = 1 - inside;
    exterior.update(dt);
    view.render(exterior.scene, eye, exterior.lights.exposure);
  }

  private updateDialogue(t: number): void {
    const line = SASHA_CALL[this.nextLine];
    if (line && t >= line.at) {
      this.nextLine += 1;
      const following = SASHA_CALL[this.nextLine];
      const duration = following ? Math.min(lineDuration(line.text), following.at - line.at - 0.15) : lineDuration(line.text);
      this.lineEndsAt = t + duration;
      this.subtitleName.textContent = line.speaker === "milo" ? "" : SPEAKER_NAMES[line.speaker];
      this.subtitleText.textContent = line.text;
      this.subtitle.dataset.speaker = line.speaker;
      this.subtitle.classList.add("show");
      this.callPanel.classList.toggle("talking", line.speaker === "sasha");
      this.voice?.stop();
      this.voice = this.game.audio.speak(line.speaker, duration);
    }
    if (t >= this.lineEndsAt && this.subtitle.classList.contains("show")) {
      this.subtitle.classList.remove("show");
      this.callPanel.classList.remove("talking");
    }
  }

  private updateEvents(t: number): void {
    this.once("thunder", t >= 9, () => {
      this.game.exterior.lightning();
      window.setTimeout(() => this.game.audio.thunder(), 900);
    });
    this.once("thunder2", t >= 38.5, () => {
      this.game.exterior.lightning();
      window.setTimeout(() => this.game.audio.thunder(), 1400);
    });
    this.once("hangup", t >= T.hangUp, () => {
      this.game.audio.phoneHangup();
      this.callPanel.classList.add("ended");
    });
    this.once("keycard", t >= T.keycard, () => {
      this.game.audio.keycard(true);
      this.game.exterior.granted = true;
    });
    this.once("door", t >= T.doorOpen, () => {
      this.game.audio.doorOpen();
      this.game.exterior.door = 1;
    });
    this.once("fade", t >= T.fadeOut, () => {
      this.blackout.classList.add("on");
      this.game.audio.setRain(0.6, true, 2.5);
    });
    this.once("card", t >= T.titleCard, () => this.card.classList.add("show"));
    this.once("end", t >= T.end, () => this.finish());
  }

  private updateSkip(dt: number): void {
    if (this.skipKey && !this.skipping) {
      this.skipHeld += dt / this.game.params.speed;
      if (this.skipHeld >= 0.9) {
        this.skipping = true;
        this.finish();
      }
    } else if (!this.skipKey) {
      this.skipHeld = Math.max(0, this.skipHeld - dt * 2);
    }
    this.skipRing.style.setProperty("--fill", String(Math.min(1, this.skipHeld / 0.9)));
    this.skipRing.classList.toggle("active", this.skipHeld > 0);
  }

  private once(id: string, condition: boolean, run: () => void): void {
    if (condition && !this.fired.has(id)) {
      this.fired.add(id);
      run();
    }
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.voice?.stop();
    this.game.goNight(false);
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

const LOOK = new THREE.Vector3();
