import type { Game, Scene } from "../game";
import { overtimeComplete } from "../sim/campaign";
import { atHome } from "../three/world/Facility";
import { el } from "../ui/dom";

/** Night 7, 6:00 AM. Diffusion is offered only after every overtime. */
export class ChoiceScene implements Scene {
  readonly root: HTMLElement;
  private t = 0;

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

  update(dt: number): void {
    this.t += dt;
    const { facility, view } = this.game;
    facility.place({ locations: atHome() }, dt);
    const drift = Math.sin(this.t * 0.16);
    const camera = facility.film(
      { pos: [-0.1 + drift * 0.12, 1.5, 3.7], look: [0.3 + drift * 0.18, 1.32, 0], fov: 52 },
      { hours: 6, tube: 0.7 + 0.12 * Math.sin(this.t * 2.1) * Math.sin(this.t * 5.3) },
      dt,
    );
    view.render(facility.scene, camera, facility.lights.exposure * 0.8);
  }

  exit(): void {}
}
