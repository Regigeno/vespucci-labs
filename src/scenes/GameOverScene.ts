import type { Game, Scene } from "../game";
import { NoiseLayer } from "../fx/Noise";
import { smooth } from "../gfx/palette";
import type { AgentId } from "../sim/types";
import { atHome } from "../three/world/Facility";
import { el } from "../ui/dom";
import { agentName, type NightOutcome } from "./NightScene";

const AMOS_LINE = "Milo? ...Milo, can you hear me? Say something.";
const TAPE_LINE = "The recorder clicks. Nobody upstairs picks up.";

export class GameOverScene implements Scene {
  readonly root: HTMLElement;
  private readonly noise = new NoiseLayer(320, 180, "go-noise");
  private readonly amos: HTMLElement;
  private t = 0;
  private shown = 0;
  private leaving = false;
  private readonly agent: AgentId;
  private readonly line: string;
  private readonly speaker: "amos" | "tape";

  constructor(
    private readonly game: Game,
    outcome: NightOutcome,
  ) {
    this.agent = outcome.agent ?? "gpt";
    const firstNight = game.campaign.night <= 1;
    this.amos = el("span", "go-amos-text");
    this.line = firstNight ? AMOS_LINE : TAPE_LINE;
    this.speaker = firstNight ? "amos" : "tape";
    const retry = el("button", "title-btn primary", ["Retry night"]);
    retry.addEventListener("click", () => this.leave("retry"));
    const title = el("button", "title-btn", ["Title screen"]);
    title.addEventListener("click", () => this.leave("title"));

    this.root = el("div", "scene game-over", [
      this.noise.canvas,
      el("div", "go-content", [
        el("div", "go-title", ["SIGNAL LOST"], { "data-text": "SIGNAL LOST" }),
        el("p", "go-detail", [`${agentName(outcome.agent)} entered the office at ${outcome.clock}.`]),
        el("p", "go-amos", [el("span", "go-amos-name", [game.campaign.night <= 1 ? "AMOS · PHONE" : "STATION RECORDER"]), this.amos]),
        el("div", "go-actions", [retry, title]),
        el("p", "go-tip", [
          outcome.contactsMissed > 0
            ? "Every missed GPT call moves it one room closer. Shut the seal when it reaches the airlock."
            : "Watch the seal heat. A forced-open seal can't stop anything.",
        ]),
      ]),
    ]);
    this.onKey = this.onKey.bind(this);
  }

  enter(): void {
    this.game.audio.setHum(0);
    this.game.audio.setRain(0.3, true, 1);
    this.game.audio.staticBurst(1.6, 0.18);
    window.addEventListener("keydown", this.onKey);
  }

  update(dt: number): void {
    const real = dt / this.game.params.speed;
    this.t += real;
    this.noise.draw(real, Math.max(0.12, 1 - this.t * 0.4));
    this.office(real);
    if (this.t > 1.8 && this.shown < this.line.length) {
      if (this.shown === 0) this.game.audio.speak(this.speaker, 3.2);
      this.shown = Math.min(this.line.length, this.shown + real * 26);
      this.amos.textContent = this.line.slice(0, Math.floor(this.shown));
    }
    this.root.classList.toggle("ready", this.t > 1.2);
  }

  exit(): void {
    window.removeEventListener("keydown", this.onKey);
  }

  /** The station's own camera, still recording. */
  private office(dt: number): void {
    const { facility, view } = this.game;
    facility.place({ locations: atHome({ [this.agent]: "office" }) }, dt);
    const camera = facility.film(
      { pos: [3.05, 2.55, 4.75], look: [0.75 + Math.sin(this.t * 0.4) * 0.05, 0.85, 0.6], fov: 58 },
      { power: true, tube: Math.sin(this.t * 9) * Math.sin(this.t * 3.7) > 0.5 ? 0.25 : 0.6, hours: 3 },
      dt,
      { id: this.agent, pos: [-0.35, 0, 2.55], yaw: Math.PI - 0.5 + smooth(3, 6, this.t) * 1.55, pose: "airlock" },
    );
    view.render(facility.scene, camera, facility.lights.exposure * 0.85);
  }

  private onKey(e: KeyboardEvent): void {
    if (e.key === "Enter") this.leave("retry");
    if (e.key === "Escape") this.leave("title");
  }

  private leave(to: "retry" | "title"): void {
    if (this.leaving || this.t < 1.2) return;
    this.leaving = true;
    this.game.audio.click();
    if (to === "retry") this.game.goNight();
    else this.game.goTitle();
  }
}
