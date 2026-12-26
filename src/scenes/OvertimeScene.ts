import type { Game, Scene } from "../game";
import { OT_CLUE } from "../script/between";
import type { OvertimeEvent } from "../sim/overtime";
import { buildOvertime, type Hotspot, type OvertimeInput, type OvertimeRoom } from "../three/sets/overtime";
import { stageRect } from "../three/View3D";
import { el } from "../ui/dom";

/**
 * OT1–OT5: a room, a resident in it, and one job to finish.
 * The rules live in `sim/overtime`, the rooms in `three/sets/overtime`.
 * OT6 is an extra hour inside NightScene.
 * Dying retries this shift. Clearing it does not break the streak.
 */
export class OvertimeScene implements Scene {
  readonly root: HTMLElement;
  private readonly room: OvertimeRoom;
  private readonly status: HTMLElement;
  private readonly clue: HTMLElement;
  private readonly actions: HTMLElement;
  private readonly spots: Array<{ spot: Hotspot; button: HTMLButtonElement }>;
  private readonly input: OvertimeInput = { x: 640, y: 450, down: false, hold: false };
  private over = false;
  private overFor = 0;

  constructor(
    private readonly game: Game,
    private readonly id: 1 | 2 | 3 | 4 | 5,
  ) {
    this.room = buildOvertime(id, () => game.facility, game.view.lowPower ? 512 : 1024);
    this.status = el("p", "ot-status", [BLURB[id]]);
    this.clue = el("p", "ot-clue");
    this.actions = el("div", "ot-actions");
    const quit = el("button", "title-btn ot-quit", ["Abandon"]);
    quit.addEventListener("click", () => this.game.skipOvertime());
    this.spots = this.room.hotspots.map((spot) => {
      const button = el("button", `hotspot ot-spot ot-spot-${spot.id}`, [el("span", "", [spot.label])], { "aria-label": spot.label });
      button.addEventListener("click", () => this.use(spot));
      return { spot, button };
    });
    this.root = el("div", "scene overtime", [
      el("div", "ot-shade"),
      ...this.spots.map((s) => s.button),
      el("div", "ot-hud", [el("div", "ot-kicker", [`OVERTIME ${id}`]), el("h1", "ot-title", [TITLES[id]]), this.status, this.clue, this.actions]),
      quit,
    ]);
    this.root.addEventListener("pointermove", (e) => this.point(e));
    this.root.addEventListener("pointerdown", (e) => {
      this.point(e);
      this.input.down = true;
    });
    this.release = this.release.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onKeyUp = this.onKeyUp.bind(this);
  }

  enter(): void {
    this.game.audio.setHum(0.45, 0.6);
    this.game.audio.setRain(0.15, true, 0.8);
    window.addEventListener("pointerup", this.release);
    window.addEventListener("blur", this.release);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
  }

  exit(): void {
    this.game.audio.setHum(0, 0.4);
    window.removeEventListener("pointerup", this.release);
    window.removeEventListener("blur", this.release);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    this.room.dispose();
  }

  update(dt: number): void {
    const { room } = this;
    this.hear(room.tick(dt, this.input));
    if (this.over) this.overFor += dt;
    else if (this.status.textContent !== room.status()) this.status.textContent = room.status();
    for (const { spot, button } of this.spots) {
      const rect = this.over ? null : stageRect(spot.object, room.camera, 4);
      button.style.display = rect ? "" : "none";
      if (!rect) continue;
      button.style.left = `${rect.left.toFixed(1)}px`;
      button.style.top = `${rect.top.toFixed(1)}px`;
      button.style.width = `${rect.width.toFixed(1)}px`;
      button.style.height = `${rect.height.toFixed(1)}px`;
    }
    if (room.shift.result === "dead" && this.overFor > 1.4) this.root.classList.add("lost");
    room.screens(this.game.view, dt);
    this.game.view.render(room.scene, room.camera, room.lights.exposure);
  }

  private use(spot: Hotspot): void {
    if (!this.over) this.hear(this.room.act(spot.id));
  }

  private hear(events: OvertimeEvent[]): void {
    const { audio } = this.game;
    for (const event of events) {
      if (event === "twitch") {
        audio.salvageKnock();
        this.room.bump(0.5);
      } else if (event === "progress") audio.click();
      else if (event === "logged") audio.click();
      else if (event === "shock") {
        audio.staticBurst(0.45, 0.2);
        this.room.bump(0.8);
      } else if (event === "wrong") audio.sealRejected();
      else if (event === "closer" || event === "approach") audio.distantStep();
      else if (event === "spent") audio.staticBurst(0.12, 0.2);
      else if (event === "won") this.win();
      else if (event === "dead") this.die();
    }
  }

  private win(): void {
    this.over = true;
    this.root.classList.add("cleared");
    this.game.audio.linkComplete();
    this.status.textContent = "Overtime cleared.";
    this.clue.textContent = OT_CLUE[this.id] ?? "";
    this.offer("Back to the week", () => this.game.finishOvertime(this.id));
  }

  private die(): void {
    this.over = true;
    this.game.audio.screech();
    this.room.bump(1);
    this.status.textContent = "It reached you. This overtime can be retried.";
    this.offer("Retry overtime", () => this.game.goOvertime(this.id));
  }

  private offer(text: string, run: () => void): void {
    const button = el("button", "title-btn primary", [text]);
    button.addEventListener("click", run);
    this.actions.replaceChildren(button);
  }

  private point(e: PointerEvent): void {
    const p = this.game.toStage(e.clientX, e.clientY);
    this.input.x = p.x;
    this.input.y = p.y;
  }

  private release(): void {
    this.input.down = this.input.hold = false;
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key === " ") {
      e.preventDefault();
      this.input.hold = true;
    }
    if (e.repeat) return;
    const hit = this.spots.find(({ spot }) => spot.key === e.key.toLowerCase());
    if (hit) this.use(hit.spot);
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.key === " ") this.input.hold = false;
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
  1: "Hold the clipboard to read it. Let go when GPT moves.",
  2: "Rub the dust off the piano. Look at Muse when she gets up.",
  3: "Shock the cradle only when it moves. Otherwise log the quiet.",
  4: "Pick the monitor that is not showing the office.",
  5: "Hit the mark in the gold band. Flash the doorway only when Inkling is standing in it. One approach is a feint.",
};
