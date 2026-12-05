import type { Game, Scene } from "../game";
import { el } from "../ui/dom";

export type EndingId = "mediocre" | "prisoner" | "diffusion" | "arsonist";

const COPY: Record<EndingId, { title: string; body: string }> = {
  mediocre: {
    title: "Mediocre ending",
    body: "Milo honors the waiver, takes the payout, and moves in with Sasha Berkely. Sector B2 keeps its next contractor. He knows he left it running.",
  },
  prisoner: {
    title: "Prisoner ending",
    body: "Milo leaks the logs. The waiver freezes the payout and the case lands on him. Vespucci's program is public. The Cell 10 record stays his, if he ever found it.",
  },
  diffusion: {
    title: "Diffusion ending",
    body: "Amos has nothing left to hide. Mercury was awake for the last hour. The phone rings. Sasha Berkely is in the hospital ER.",
  },
  arsonist: {
    title: "Arsonist ending",
    body: "The fire starts at 4:00 AM. The building comes down on Milo and Amos. Sasha is left with that, and the payout is uncollectable.",
  },
};

export class EndingScene implements Scene {
  readonly root: HTMLElement;

  constructor(
    private readonly game: Game,
    id: EndingId,
    money: number,
  ) {
    const copy = COPY[id];
    const again = el("button", "title-btn primary", ["Title screen"]);
    again.addEventListener("click", () => this.game.goTitle());
    this.root = el("div", "scene ending-scene", [
      el("div", "ot-kicker", ["Vespucci Labs"]),
      el("h1", "ot-title", [copy.title]),
      el("p", "ot-status", [copy.body]),
      el("p", "ot-clue", [id === "prisoner" || id === "arsonist" ? `Payout uncollectable. Ledger showed $${money}.` : `Payout $${money}.`]),
      el("div", "ot-actions", [again]),
    ]);
  }

  enter(): void {
    this.game.audio.setRain(0.45, false, 2);
    this.game.audio.setHum(0, 2);
  }

  update(): void {}

  exit(): void {}
}
