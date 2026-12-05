import type { Game, Scene } from "../game";
import { overtimeComplete } from "../sim/campaign";
import { el } from "../ui/dom";

/** Night 7, 6:00 AM. Diffusion is offered only after every overtime. */
export class ChoiceScene implements Scene {
  readonly root: HTMLElement;

  constructor(private readonly game: Game) {
    const pay = el("button", "title-btn", ["Take the payout"]);
    const leak = el("button", "title-btn", ["Leak the logs"]);
    pay.addEventListener("click", () => this.game.goEnding("mediocre"));
    leak.addEventListener("click", () => this.game.goEnding("prisoner"));
    const actions = [pay, leak];
    if (overtimeComplete(game.campaign)) {
      const confront = el("button", "title-btn primary", ["Confront Amos"]);
      confront.addEventListener("click", () => this.game.goDiffusion());
      actions.unshift(confront);
    }
    this.root = el("div", "scene choice-scene", [
      el("div", "ot-kicker", ["6:00 AM · NIGHT 7"]),
      el("h1", "ot-title", ["The shift is over"]),
      el("p", "ot-status", [
        overtimeComplete(game.campaign)
          ? "You have the Cell 10 record. You can walk out, leak what the ordinary nights showed you, or make Amos say it."
          : "You can take the money, or leak what you saw on the ordinary nights. The rest of the record is gone.",
      ]),
      el("div", "ot-actions", actions),
    ]);
  }

  enter(): void {
    this.game.audio.setRain(0.3, false, 2);
    this.game.audio.setHum(0.2, 1);
  }

  update(): void {}

  exit(): void {}
}
