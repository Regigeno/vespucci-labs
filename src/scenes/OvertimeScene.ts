import type { Game, Scene } from "../game";
import { STAGE_H, STAGE_W } from "../constants";
import { drawAgentSprite } from "../gfx/sprites";
import { OT_CLUE } from "../script/between";
import { el } from "../ui/dom";

/**
 * OT1–OT5 are rooms, not menus.
 * OT1 and OT3 are salvage: a figure on a cradle, a checklist or an audio check, and a grab if you misread it.
 * OT6 is an extra hour inside NightScene.
 * Dying retries this shift. Clearing it does not break the streak.
 */
export class OvertimeScene implements Scene {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly status: HTMLElement;
  private readonly actions: HTMLElement;
  private readonly clue: HTMLElement;
  private dead = false;
  private won = false;
  private time = 0;
  private pointer = { x: 800, y: 450, down: false };

  // OT1 salvage
  private threat = 0.2;
  private linesDone = 0;
  private lineFill = 0;
  private twitch: { age: number } | null = null;
  private twitchIn = 3.4;

  // OT2
  private readonly dust = [
    { x: 430, y: 390, r: 46, left: 1 },
    { x: 540, y: 360, r: 40, left: 1 },
    { x: 650, y: 400, r: 48, left: 1 },
    { x: 500, y: 470, r: 36, left: 1 },
    { x: 610, y: 500, r: 42, left: 1 },
    { x: 720, y: 450, r: 34, left: 1 },
  ];
  private stare = 0;

  // OT3 salvage audio
  private readonly noises = [false, true, false, true, true];
  private round = 0;
  private listen = 0;
  private answered = false;
  private pause = 0;
  private knocked = false;
  private strikes = 0;
  private shockBtn: HTMLButtonElement | null = null;
  private logBtn: HTMLButtonElement | null = null;

  // OT4
  private found = 0;
  private odd = 0;
  private readonly panels = [
    { x: 180, y: 220, w: 280, h: 180 },
    { x: 500, y: 220, w: 280, h: 180 },
    { x: 820, y: 220, w: 280, h: 180 },
    { x: 1140, y: 220, w: 280, h: 180 },
  ];
  private misses = 0;
  private readonly wrongs = ["bay", "piano", "wave", "game", "cam10"] as const;

  // OT5
  private marker = 0;
  private reflex = 0;
  private flashes = 3;
  private approach = 0;
  private phase = 0;
  private phaseT = 0;
  private readonly feint = 1;
  private flashBtn: HTMLButtonElement | null = null;

  constructor(
    private readonly game: Game,
    private readonly id: 1 | 2 | 3 | 4 | 5,
  ) {
    this.canvas = el("canvas", "ot-canvas") as HTMLCanvasElement;
    this.canvas.width = STAGE_W;
    this.canvas.height = STAGE_H;
    this.ctx = this.canvas.getContext("2d")!;
    this.status = el("p", "ot-status", [BLURB[id]]);
    this.actions = el("div", "ot-actions");
    this.clue = el("p", "ot-clue");
    const quit = el("button", "title-btn ot-quit", ["Abandon"]);
    quit.addEventListener("click", () => this.game.skipOvertime());
    this.root = el("div", "scene overtime", [
      this.canvas,
      el("div", "ot-hud", [el("div", "ot-kicker", [`OVERTIME ${id}`]), el("h1", "ot-title", [TITLES[id]]), this.status, this.clue]),
      this.actions,
      quit,
    ]);
    this.bindPointer();
    this.layoutControls();
    if (this.id === 4) this.rollFrames();
  }

  enter(): void {
    this.game.audio.setHum(0.45, 0.6);
    this.game.audio.setRain(0.15, true, 0.8);
  }

  exit(): void {
    this.game.audio.setHum(0, 0.4);
  }

  update(dt: number): void {
    this.time += dt;
    if (!this.dead && !this.won) {
      if (this.id === 1) this.tickSalvage(dt);
      if (this.id === 2) this.tickPiano(dt);
      if (this.id === 3) this.tickSound(dt);
      if (this.id === 5) this.tickGame(dt);
    }
    this.draw();
  }

  private bindPointer(): void {
    const move = (e: PointerEvent) => {
      const p = this.game.toStage(e.clientX, e.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
    };
    this.canvas.addEventListener("pointermove", move);
    this.canvas.addEventListener("pointerdown", (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      move(e);
      this.pointer.down = true;
      if (this.id === 4) this.pickFrame();
      if (this.id === 5) this.hitMarker();
    });
    this.canvas.addEventListener("pointerup", () => {
      this.pointer.down = false;
    });
    this.canvas.addEventListener("pointerleave", () => {
      this.pointer.down = false;
    });
  }

  private layoutControls(): void {
    if (this.id === 3) {
      this.shockBtn = el("button", "prompt-btn ot-shock", ["Shock"]);
      this.logBtn = el("button", "prompt-btn", ["Log it — quiet"]);
      this.shockBtn.addEventListener("click", () => this.answerSound(true));
      this.logBtn.addEventListener("click", () => this.answerSound(false));
      this.actions.append(this.shockBtn, this.logBtn);
    }
    if (this.id === 5) {
      this.flashBtn = el("button", "prompt-btn ot-shock", ["Flash the doorway"]);
      this.flashBtn.addEventListener("click", () => this.flashDoor());
      this.actions.append(this.flashBtn);
    }
  }

  // ---------------------------------------------------------------- OT1

  private onClipboard(): boolean {
    return this.pointer.down && this.pointer.x > 80 && this.pointer.x < 700 && this.pointer.y > 500;
  }

  private tickSalvage(dt: number): void {
    const reading = this.onClipboard();
    if (!this.twitch) {
      this.twitchIn -= dt;
      if (this.twitchIn <= 0) {
        this.twitch = { age: 0 };
        this.game.audio.salvageKnock();
      }
    } else {
      this.twitch.age += dt;
      const hot = this.twitch.age > 0.25 && this.twitch.age < 1.35;
      if (hot && reading) this.threat += dt * 0.55;
      if (hot && !reading) this.threat = Math.max(0.12, this.threat - dt * 0.34);
      if (this.twitch.age >= 1.55) {
        this.twitch = null;
        this.twitchIn = 3.6 + Math.random() * 1.4;
      }
    }
    if (reading && !this.twitch) {
      this.lineFill += dt / 1.7;
      if (this.lineFill >= 1) {
        this.linesDone += 1;
        this.lineFill = 0;
        this.game.audio.click();
        if (this.linesDone >= 4) this.win();
      }
    }
    this.threat = Math.min(1, this.threat);
    if (this.threat >= 1) this.die();
    const moving = this.twitch && this.twitch.age > 0.2 && this.twitch.age < 1.4;
    this.status.textContent = moving
      ? "GPT moved. Let go of the clipboard."
      : `Checklist ${this.linesDone} of 4. Hold the paper. Let go when it moves.`;
  }

  // ---------------------------------------------------------------- OT2

  private tickPiano(dt: number): void {
    const dusting = this.pointer.down && this.dust.some((spot) => spot.left > 0.05 && Math.hypot(this.pointer.x - spot.x, this.pointer.y - spot.y) < spot.r + 8);
    const lookingAtMuse = this.pointer.down && this.pointer.x > 1080;
    if (lookingAtMuse) this.stare = Math.max(0, this.stare - dt * 1.4);
    else if (dusting) this.stare += dt * 0.34;
    else this.stare = Math.max(0, this.stare - dt * 0.08);
    if (dusting) {
      for (const spot of this.dust) {
        if (Math.hypot(this.pointer.x - spot.x, this.pointer.y - spot.y) < spot.r) spot.left = Math.max(0, spot.left - dt * 0.55);
      }
    }
    if (this.stare >= 1) this.die();
    if (this.dust.every((spot) => spot.left <= 0.05)) this.win();
    const left = this.dust.filter((spot) => spot.left > 0.05).length;
    this.status.textContent = this.stare > 0.55
      ? "Muse is turning toward you. Look at her."
      : `Dust left on ${left} spots. Drag the cloth. Look at Muse when she turns.`;
  }

  // ---------------------------------------------------------------- OT3

  private tickSound(dt: number): void {
    if (this.round >= this.noises.length) return;
    if (this.pause > 0) {
      this.pause -= dt;
      if (this.pause <= 0) this.advanceSound();
      return;
    }
    this.listen += dt;
    const noise = this.noises[this.round];
    if (noise && !this.knocked && this.listen > 0.4) {
      this.knocked = true;
      this.game.audio.salvageKnock();
    }
    if (this.listen >= 2.8) this.answerSound(false);
    this.status.textContent = noise && this.knocked && !this.answered
      ? "You heard it move. Shock the cradle."
      : `Sound check ${this.round + 1} of ${this.noises.length}. Shock only if it moves.`;
  }

  private answerSound(shock: boolean): void {
    if (this.dead || this.won || this.answered || this.pause > 0 || this.listen < 0.35) return;
    const noise = this.noises[this.round];
    this.answered = true;
    if (shock !== noise) {
      this.strikes += 1;
      this.game.audio.screech();
      if (this.strikes >= 3) {
        this.die();
        return;
      }
    } else {
      this.game.audio.click();
    }
    this.pause = 0.45;
  }

  private advanceSound(): void {
    this.round += 1;
    this.listen = 0;
    this.answered = false;
    this.knocked = false;
    if (this.round >= this.noises.length) this.win();
  }

  // ---------------------------------------------------------------- OT4

  private rollFrames(): void {
    this.odd = Math.floor(Math.random() * 4);
  }

  private pickFrame(): void {
    if (this.dead || this.won) return;
    const hit = this.panels.findIndex((panel) =>
      this.pointer.x >= panel.x && this.pointer.x <= panel.x + panel.w && this.pointer.y >= panel.y && this.pointer.y <= panel.y + panel.h,
    );
    if (hit < 0) return;
    if (hit === this.odd) {
      this.found += 1;
      this.game.audio.click();
      if (this.found >= 5) this.win();
      else this.rollFrames();
    } else {
      this.misses += 1;
      this.game.audio.sealRejected();
      this.status.textContent = "That frame is the office. Inkling is closer.";
      if (this.misses >= 3) this.die();
    }
  }

  // ---------------------------------------------------------------- OT5

  private tickGame(dt: number): void {
    this.marker = (this.marker + dt * 0.42) % 1;
    if (this.approach < 4) {
      this.phaseT += dt;
      if (this.phaseT >= 1.7) {
        this.phaseT = 0;
        if (this.approach === this.feint && this.phase === 1) {
          this.phase = 0;
          this.approach += 1;
        } else {
          this.phase += 1;
          if (this.phase >= 4) this.die();
        }
      }
    }
    const names = ["The doorway is empty.", "Something is peeking.", "It is watching. Flash now.", "It is inside."];
    this.status.textContent = `${names[Math.min(3, this.phase)]} Flashes ${this.flashes}. Hits ${this.reflex} of 6.`;
    if (this.approach >= 4 && this.reflex >= 6 && this.phase === 0) this.win();
  }

  private hitMarker(): void {
    if (this.pointer.x > 980) return;
    if (this.marker > 0.62 && this.marker < 0.84) {
      this.reflex += 1;
      this.game.audio.click();
      if (this.approach >= 4 && this.reflex >= 6) this.win();
    } else {
      this.game.audio.sealRejected();
    }
  }

  private flashDoor(): void {
    if (this.flashes <= 0 || this.dead || this.won) return;
    this.flashes -= 1;
    this.game.audio.staticBurst(0.12, 0.2);
    if (this.phase === 2) {
      this.phase = 0;
      this.phaseT = 0;
      this.approach += 1;
      if (this.approach >= 4 && this.reflex >= 6) this.win();
    }
    if (this.flashBtn) this.flashBtn.textContent = `Flash the doorway (${this.flashes})`;
  }

  // ---------------------------------------------------------------- draw

  private draw(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    const g = ctx.createLinearGradient(0, 0, 0, STAGE_H);
    g.addColorStop(0, "#14110e");
    g.addColorStop(1, "#050403");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    if (this.id === 1) this.drawSalvage();
    if (this.id === 2) this.drawPiano();
    if (this.id === 3) this.drawSound();
    if (this.id === 4) this.drawAnomalies();
    if (this.id === 5) this.drawGame();
  }

  private drawSalvage(): void {
    const ctx = this.ctx;
    const reading = this.onClipboard();
    ctx.fillStyle = "#2a241c";
    ctx.fillRect(280, 430, 1040, 28);
    const scale = 0.7 + this.threat * 1.35;
    const y = 560 + this.threat * 80;
    if (!reading) {
      drawAgentSprite(ctx, "gpt", { x: 800, y, scale }, {
        time: this.time,
        pose: this.threat > 0.82 ? "jumpscare" : "airlock",
        variant: "standard",
        tension: this.threat,
        flicker: 1,
        scareProgress: this.threat,
      });
    }
    if (this.twitch && !reading) {
      ctx.fillStyle = "rgba(255, 60, 40, 0.18)";
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
    this.paper(ctx, reading);
  }

  private paper(ctx: CanvasRenderingContext2D, reading: boolean): void {
    ctx.save();
    ctx.translate(120, reading ? 160 : 500);
    ctx.rotate(reading ? -0.03 : 0.02);
    ctx.fillStyle = "#e6d7b8";
    ctx.fillRect(0, 0, 520, reading ? 620 : 360);
    ctx.fillStyle = "#2a241c";
    ctx.font = "28px sans-serif";
    ctx.fillText("DISPOSAL BAY", 28, 44);
    const labels = ["Bay clear of chassis", "Wipe stamp", "Lock count", "Margin note"];
    labels.forEach((label, i) => {
      const y = 84 + i * 62;
      ctx.strokeStyle = "#2a241c";
      ctx.strokeRect(28, y, 28, 28);
      if (i < this.linesDone) {
        ctx.fillRect(32, y + 4, 20, 20);
      }
      ctx.font = "24px sans-serif";
      ctx.fillText(label, 72, y + 22);
      if (i === this.linesDone && reading) {
        ctx.fillStyle = "rgba(42, 36, 28, 0.25)";
        ctx.fillRect(72, y + 28, 360 * this.lineFill, 8);
        ctx.fillStyle = "#2a241c";
      }
    });
    ctx.restore();
    if (!reading) {
      ctx.fillStyle = "rgba(230, 215, 184, 0.85)";
      ctx.font = "22px sans-serif";
      ctx.fillText("Hold here to read", 150, 840);
    }
  }

  private drawPiano(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#3a2a1c";
    ctx.fillRect(340, 300, 520, 280);
    ctx.fillStyle = "#1a120c";
    ctx.fillRect(380, 340, 440, 90);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#f4efe4" : "#111";
      ctx.fillRect(390 + i * 24, 350, 18, 70);
    }
    ctx.fillStyle = "#5a4632";
    ctx.fillRect(400, 520, 400, 36);
    for (const spot of this.dust) {
      if (spot.left <= 0.04) continue;
      ctx.fillStyle = `rgba(214, 206, 190, ${0.25 + spot.left * 0.55})`;
      ctx.beginPath();
      ctx.ellipse(spot.x, spot.y, spot.r, spot.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const turned = this.stare > 0.45;
    drawAgentSprite(ctx, "muse", { x: 1180, y: 760, scale: 1.15 + this.stare * 0.35 }, {
      time: this.time,
      pose: this.stare > 0.85 ? "jumpscare" : "cell",
      variant: turned ? "alt" : "standard",
      tension: this.stare,
      flicker: 1,
      scareProgress: this.stare,
    });
    ctx.fillStyle = "#e9e4d8";
    ctx.font = "22px sans-serif";
    ctx.fillText("Muse", 1120, 180);
  }

  private drawSound(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#1a1612";
    ctx.fillRect(360, 470, 880, 40);
    const upright = 0.85 + this.strikes * 0.28;
    const noise = Boolean(this.noises[this.round] && this.listen > 0.4 && this.listen < 2.5 && !this.answered);
    drawAgentSprite(ctx, "nemotron", { x: 800, y: 640, scale: upright }, {
      time: this.time,
      pose: this.strikes >= 2 ? "jumpscare" : "cell",
      variant: noise ? "alt" : "standard",
      tension: this.strikes / 3,
      flicker: noise ? 0.4 : 1,
      scareProgress: this.strikes / 3,
    });
    if (noise) {
      ctx.strokeStyle = "rgba(240, 220, 140, 0.7)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(800, 280, 40 + Math.sin(this.time * 30) * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < this.strikes ? "#ff4b3e" : "#2a2420";
      ctx.fillRect(80 + i * 36, 160, 24, 24);
    }
    ctx.fillStyle = "#e9e4d8";
    ctx.font = "20px sans-serif";
    for (let i = 0; i < this.noises.length; i++) {
      ctx.fillText(i < this.round ? "logged" : i === this.round ? "listening" : "—", 80, 240 + i * 32);
    }
  }

  private drawAnomalies(): void {
    const ctx = this.ctx;
    const kind = this.wrongs[this.found] ?? "cam10";
    this.panels.forEach((panel, index) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(panel.x, panel.y, panel.w, panel.h);
      ctx.clip();
      this.drawFrame(ctx, panel.x, panel.y, panel.w, panel.h, index === this.odd ? kind : "office");
      ctx.restore();
      ctx.strokeStyle = "#d7c27a";
      ctx.strokeRect(panel.x, panel.y, panel.w, panel.h);
    });
    if (this.misses > 0) {
      drawAgentSprite(ctx, "inkling", { x: 1460 - this.misses * 80, y: 820, scale: 0.7 + this.misses * 0.25 }, {
        time: this.time,
        pose: "cell",
        variant: "alt",
        tension: this.misses / 3,
        flicker: 1,
      });
    }
    ctx.fillStyle = "#e9e4d8";
    ctx.font = "22px sans-serif";
    ctx.fillText(`Odd frames found ${this.found} of 5`, 180, 160);
  }

  private drawFrame(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, kind: string): void {
    ctx.fillStyle = kind === "cam10" ? "#07090c" : "#1b242c";
    ctx.fillRect(x, y, w, h);
    if (kind === "office" || kind === "game") {
      ctx.fillStyle = "#303840";
      ctx.fillRect(x + 40, y + 70, 140, 80);
      ctx.fillStyle = "#8fd0c0";
      ctx.fillRect(x + 55, y + 84, 110, 48);
      ctx.fillStyle = "#c8b8a4";
      ctx.fillRect(x + 70, y + 150, 36, 22);
    }
    if (kind === "bay") {
      ctx.strokeStyle = "#d7c27a";
      ctx.strokeRect(x + 50, y + 40, w - 100, h - 80);
      ctx.fillStyle = "#d7c27a";
      ctx.font = "18px sans-serif";
      ctx.fillText("EMPTY", x + 90, y + 100);
    }
    if (kind === "piano") {
      ctx.fillStyle = "#3a2a1c";
      ctx.fillRect(x + 30, y + 50, w - 60, 90);
      ctx.fillStyle = "#111";
      ctx.fillRect(x + 40, y + 60, w - 80, 40);
    }
    if (kind === "wave") {
      ctx.strokeStyle = "#7be3ff";
      ctx.beginPath();
      for (let i = 0; i < w; i += 8) {
        const yy = y + h / 2 + Math.sin(i * 0.08 + this.time * 4) * 30;
        if (i === 0) ctx.moveTo(x + i, yy);
        else ctx.lineTo(x + i, yy);
      }
      ctx.stroke();
    }
    if (kind === "game") {
      ctx.fillStyle = "#ffb44a";
      ctx.fillRect(x + 40, y + 40, 40, h - 80);
    }
    if (kind === "cam10") {
      ctx.fillStyle = "#9bb";
      ctx.font = "20px sans-serif";
      ctx.fillText("NO SIGNAL", x + 70, y + 100);
    }
  }

  private drawGame(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#0e1418";
    ctx.fillRect(80, 200, 820, 460);
    ctx.strokeStyle = "#7be3ff";
    ctx.strokeRect(120, 360, 740, 36);
    ctx.fillStyle = "rgba(215, 194, 122, 0.35)";
    ctx.fillRect(120 + 740 * 0.62, 360, 740 * 0.22, 36);
    ctx.fillStyle = "#e9e4d8";
    const mx = 120 + 740 * this.marker;
    ctx.fillRect(mx, 348, 8, 60);
    ctx.font = "22px sans-serif";
    ctx.fillText("Click the monitor while the mark is in the gold band.", 120, 280);
    ctx.fillStyle = "#090a0c";
    ctx.fillRect(1080, 180, 360, 620);
    ctx.strokeStyle = "#3a342c";
    ctx.strokeRect(1080, 180, 360, 620);
    if (this.phase > 0) {
      const scale = this.phase === 1 ? 0.55 : this.phase === 2 ? 0.9 : 1.35;
      drawAgentSprite(ctx, "inkling", { x: 1260, y: this.phase >= 3 ? 640 : 760, scale }, {
        time: this.time,
        pose: this.phase >= 3 ? "jumpscare" : "airlock",
        variant: this.phase >= 2 ? "alt" : "standard",
        tension: this.phase / 3,
        flicker: 0.7,
        scareProgress: this.phase >= 3 ? 0.8 : 0,
      });
    }
  }

  private win(): void {
    if (this.won || this.dead) return;
    this.won = true;
    this.pointer.down = false;
    this.game.audio.linkComplete();
    this.status.textContent = "Overtime cleared.";
    this.clue.textContent = OT_CLUE[this.id] ?? "";
    this.actions.replaceChildren();
    const next = el("button", "title-btn primary", ["Back to the week"]);
    next.addEventListener("click", () => this.game.finishOvertime(this.id));
    this.actions.append(next);
  }

  private die(): void {
    if (this.dead || this.won) return;
    this.dead = true;
    this.pointer.down = false;
    this.game.audio.screech();
    this.status.textContent = "It reached you. This overtime can be retried.";
    this.actions.replaceChildren();
    const retry = el("button", "title-btn primary", ["Retry overtime"]);
    retry.addEventListener("click", () => this.game.goOvertime(this.id));
    this.actions.append(retry);
  }
}

const TITLES: Record<number, string> = {
  1: "Temporary disposer",
  2: "Dust the piano",
  3: "Nemotron sound test",
  4: "Five anomalies",
  5: "Grok's game",
};

const BLURB: Record<number, string> = {
  1: "Hold the clipboard. Let go when GPT moves.",
  2: "Drag the dust off the piano. Look at Muse when she turns.",
  3: "Shock the cradle only when you hear it move. Otherwise log the quiet.",
  4: "Click the frame that is not the office.",
  5: "Play the mark. Flash the doorway only when Inkling is watching. One approach is a feint.",
};
