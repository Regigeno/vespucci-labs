import type { Game, Scene } from "../game";
import { OT_CLUE } from "../script/between";
import { el } from "../ui/dom";

/**
 * OT1–OT5. OT6 is an extra hour inside NightScene.
 * Dying retries this shift. Clearing it does not break the streak.
 */
export class OvertimeScene implements Scene {
  readonly root: HTMLElement;
  private readonly status: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly clue: HTMLElement;
  private dead = false;
  private won = false;
  private threat = 0;
  private progress = 0;
  private lookingUp = false;
  private dusting = false;
  private round = 0;
  private readonly noiseRounds = [true, false, true];
  private found = 0;
  private reflex = 0;
  private marker = 0;
  private flashes = 3;
  private approach = 0;
  private phase = 0;
  private phaseT = 0;
  private readonly feint = 1;

  constructor(
    private readonly game: Game,
    private readonly id: 1 | 2 | 3 | 4 | 5,
  ) {
    this.status = el("p", "ot-status");
    this.stage = el("div", "ot-stage");
    this.clue = el("p", "ot-clue");
    const quit = el("button", "title-btn", ["Abandon overtime"]);
    quit.addEventListener("click", () => this.game.skipOvertime());
    this.root = el("div", "scene overtime", [
      el("div", "ot-kicker", [`OVERTIME ${id}`]),
      el("h1", "ot-title", [TITLES[id]]),
      this.status,
      this.stage,
      this.clue,
      el("div", "ot-actions", [quit]),
    ]);
    this.layout();
  }

  enter(): void {
    this.game.audio.setHum(0.4, 1);
    this.game.audio.setRain(0.2, true, 1);
  }

  exit(): void {
    this.game.audio.setHum(0, 1);
  }

  update(dt: number): void {
    if (this.dead || this.won) return;
    if (this.id === 1) this.tickDisposer(dt);
    if (this.id === 2) this.tickPiano(dt);
    if (this.id === 5) this.tickGame(dt);
  }

  private layout(): void {
    this.clue.textContent = "";
    if (this.id === 1) {
      this.status.textContent = "Confirm the empty bay. Look up when GPT gets close.";
      const clip = el("button", "prompt-btn", ["Check the clipboard"]);
      const eyes = el("button", "prompt-btn", ["Look up"]);
      clip.addEventListener("pointerdown", () => (this.lookingUp = false));
      eyes.addEventListener("pointerdown", () => (this.lookingUp = true));
      eyes.addEventListener("pointerup", () => (this.lookingUp = false));
      this.stage.replaceChildren(clip, eyes);
    } else if (this.id === 2) {
      this.status.textContent = "Dust the lid, the keys, and the bench. Glance at Muse while you work.";
      const dust = el("button", "prompt-btn", ["Dust"]);
      const glance = el("button", "prompt-btn", ["Glance at Muse"]);
      dust.addEventListener("pointerdown", () => (this.dusting = true));
      dust.addEventListener("pointerup", () => (this.dusting = false));
      glance.addEventListener("pointerdown", () => {
        this.threat = Math.max(0, this.threat - 28);
        this.dusting = false;
      });
      this.stage.replaceChildren(dust, glance);
    } else if (this.id === 3) {
      this.round = 0;
      this.askSound();
    } else if (this.id === 4) {
      this.found = 0;
      this.askAnomaly();
    } else {
      this.status.textContent = "Play the game. Flash the doorway only when Inkling is watching. One approach is a feint.";
      const hit = el("button", "prompt-btn", ["Hit the marker"]);
      const flash = el("button", "prompt-btn", ["Flash"]);
      hit.addEventListener("click", () => {
        if (this.marker > 0.72 && this.marker < 0.9) this.reflex += 1;
        else this.threat += 12;
        if (this.reflex >= 8) this.win();
      });
      flash.addEventListener("click", () => this.flashDoor());
      this.stage.replaceChildren(hit, flash);
    }
  }

  private tickDisposer(dt: number): void {
    this.threat += dt * (this.lookingUp ? -18 : 14);
    this.threat = Math.max(0, this.threat);
    if (!this.lookingUp) this.progress += dt * 8;
    this.status.textContent = `Checklist ${Math.min(100, Math.floor(this.progress))}% · GPT ${Math.floor(this.threat)}`;
    if (this.threat >= 100) this.die();
    else if (this.progress >= 100) this.win();
  }

  private tickPiano(dt: number): void {
    if (this.dusting) {
      this.progress += dt * 10;
      this.threat += dt * 16;
    } else {
      this.threat = Math.max(0, this.threat - dt * 6);
    }
    this.status.textContent = `Dust ${Math.min(100, Math.floor(this.progress))}% · Muse ${Math.floor(this.threat)}`;
    if (this.threat >= 100) this.die();
    else if (this.progress >= 100) this.win();
  }

  private askSound(): void {
    const noise = this.noiseRounds[this.round];
    this.status.textContent = `Segment ${this.round + 1} of 3. The cradle is ${noise ? "rattling" : "quiet"}.`;
    const shock = el("button", "prompt-btn", ["Shock — stop"]);
    const go = el("button", "prompt-btn", ["Continue the test"]);
    shock.addEventListener("click", () => this.answerSound(true));
    go.addEventListener("click", () => this.answerSound(false));
    this.stage.replaceChildren(shock, go);
  }

  private answerSound(shock: boolean): void {
    const noise = this.noiseRounds[this.round];
    if (shock !== noise) {
      this.die();
      return;
    }
    this.round += 1;
    if (this.round >= 3) this.win();
    else this.askSound();
  }

  private askAnomaly(): void {
    this.status.textContent = `Frame ${this.found + 1} of 5. Tag the image that is not the office.`;
    const odd = Math.floor(Math.random() * 4);
    const labels = ["Office desk", "Office desk", "Office desk", "Office desk"];
    const wrong = ["Empty disposal bay", "Piano slip", "Waveform", "Game window", "CAM 10 cutting"][this.found] ?? "CAM 10 cutting";
    labels[odd] = wrong;
    this.stage.replaceChildren(
      ...labels.map((label, index) => {
        const button = el("button", "prompt-btn", [label]);
        button.addEventListener("click", () => {
          if (index === odd) {
            this.found += 1;
            if (this.found >= 5) this.win();
            else this.askAnomaly();
          } else {
            this.threat += 34;
            this.status.textContent = `Wrong frame. Inkling ${Math.floor(this.threat)}`;
            if (this.threat >= 100) this.die();
          }
        });
        return button;
      }),
    );
  }

  private tickGame(dt: number): void {
    this.marker = (this.marker + dt * 0.55) % 1;
    this.phaseT += dt;
    if (this.phaseT >= 1.6) {
      this.phaseT = 0;
      this.phase += 1;
      if (this.approach === this.feint && this.phase === 2) {
        this.phase = 0;
        this.approach += 1;
      }
      if (this.phase >= 4) this.die();
    }
    const names = ["Absent", "Peeking", "Watching", "Inside"];
    this.status.textContent = `Marker ${Math.floor(this.marker * 100)} · hit between 72 and 90 · Door ${names[this.phase]} · flashes ${this.flashes} · approach ${this.approach + 1}/4 · score ${this.reflex}/8`;
    if (this.threat >= 100) this.die();
  }

  private flashDoor(): void {
    if (this.flashes <= 0) return;
    this.flashes -= 1;
    if (this.phase === 2) {
      this.phase = 0;
      this.phaseT = 0;
      this.approach += 1;
      if (this.approach >= 4 && this.reflex >= 8) this.win();
    }
  }

  private win(): void {
    if (this.won || this.dead) return;
    this.won = true;
    this.game.audio.linkComplete();
    this.status.textContent = "Overtime cleared.";
    this.clue.textContent = OT_CLUE[this.id] ?? "";
    this.stage.replaceChildren();
    const next = el("button", "title-btn primary", ["Back to the week"]);
    next.addEventListener("click", () => this.game.finishOvertime(this.id));
    this.stage.append(next);
  }

  private die(): void {
    if (this.dead || this.won) return;
    this.dead = true;
    this.game.audio.screech();
    this.status.textContent = "You didn't make it. Overtime can be retried.";
    this.stage.replaceChildren();
    const retry = el("button", "title-btn primary", ["Retry overtime"]);
    retry.addEventListener("click", () => this.game.goOvertime(this.id));
    this.stage.append(retry);
  }
}

const TITLES: Record<number, string> = {
  1: "Temporary disposer",
  2: "Dust the piano",
  3: "Nemotron sound test",
  4: "Five anomalies",
  5: "Grok's game",
};
