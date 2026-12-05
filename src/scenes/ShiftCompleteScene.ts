import type { Game, Scene } from "../game";
import { drawFacilityExterior } from "../gfx/rooms/exteriorScenes";
import { SASHA_AFTER } from "../script/between";
import { el } from "../ui/dom";
import type { NightOutcome } from "./NightScene";
const BG_W = 1280;
const BG_H = 720;

export class ShiftCompleteScene implements Scene {
  readonly root: HTMLElement;
  private t = 0;
  private readonly bgCtx: CanvasRenderingContext2D;

  constructor(
    private readonly game: Game,
    outcome: NightOutcome,
  ) {
    const stat = (value: string, label: string) => el("div", "sc-stat", [el("strong", "", [value]), el("span", "", [label])]);
    const night = this.game.campaign.night;
    const offer = night < 7 && this.game.campaign.streak;
    const primary = el("button", "title-btn primary", [offer ? "Work overtime" : "Next night"]);
    primary.addEventListener("click", () => {
      this.game.audio.click();
      if (offer) this.game.goOvertime(night as 1 | 2 | 3 | 4 | 5 | 6);
      else this.game.advanceNight();
    });
    const skip = offer ? el("button", "title-btn", ["Clock out"]) : null;
    skip?.addEventListener("click", () => {
      this.game.audio.click();
      this.game.skipOvertime();
    });

    const bg = el("canvas", "sc-canvas") as HTMLCanvasElement;
    bg.width = BG_W;
    bg.height = BG_H;
    this.bgCtx = bg.getContext("2d")!;
    drawFacilityExterior(this.bgCtx, BG_W, BG_H, 0, 1);

    this.root = el("div", "scene shift-complete", [
      el("div", "sc-bg", [bg]),
      el("div", "sc-shade"),
      el("div", "sc-card", [
        el("div", "sc-kicker", [`Night ${night} · 12:00 AM – 6:00 AM`]),
        el("h1", "sc-title", ["Shift complete"]),
        el("p", "sc-quote", [SASHA_AFTER[night] ?? "Same time tomorrow.", el("cite", "", ["Sasha Berkely"])]),
        el("div", "sc-stats", [
          stat(String(outcome.linksCompleted), "GPT links maintained"),
          stat(String(outcome.contactsMissed), "Calls missed"),
          stat(String(outcome.sealShuts), "Seal closures"),
          stat(`${outcome.peakHeat}%`, "Peak seal heat"),
        ]),
        el("p", "sc-thanks", [
          offer
            ? `Ledger $${this.game.campaign.money}. Overtime pays extra. Skipping it ends the streak.`
            : `Ledger $${this.game.campaign.money}. ${7 - night} night${7 - night === 1 ? "" : "s"} remain.`,
        ]),
        el("div", "sc-actions", skip ? [primary, skip] : [primary]),
      ]),
    ]);
  }

  enter(): void {
    this.game.audio.setRain(0.25, false, 4);
    this.game.audio.setHum(0, 2);
  }

  update(dt: number): void {
    this.t += dt / this.game.params.speed;
    drawFacilityExterior(this.bgCtx, BG_W, BG_H, this.t, 1);
  }

  exit(): void {}
}
