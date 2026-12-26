import type { Game, Scene } from "../game";
import { el } from "../ui/dom";

/** Waits for the first click, which browsers need before they allow sound. The building idles behind it. */
export class SplashScene implements Scene {
  readonly root: HTMLElement;
  private time = 0;

  constructor(private readonly game: Game) {
    this.root = el("div", "scene splash", [
      el("div", "splash-mark", ["VESPUCCI LABS"]),
      el("div", "splash-note", ["Headphones recommended. This game contains flashing lights and jumpscares."]),
      el("div", "splash-prompt ready", ["Click anywhere to begin"]),
    ]);
    this.root.addEventListener("pointerdown", () => this.begin());
    this.onKey = this.onKey.bind(this);
  }

  enter(): void {
    window.addEventListener("keydown", this.onKey);
    this.game.exterior.set("storm");
  }

  update(dt: number): void {
    this.time += dt;
    const { exterior, view } = this.game;
    exterior.eye.fov = 40;
    exterior.eye.position.set(-0.6, 1.4, 21 - Math.min(5, this.time * 0.12));
    exterior.eye.lookAt(1.2, 3.8, -21);
    exterior.eye.updateProjectionMatrix();
    exterior.update(dt);
    view.render(exterior.scene, exterior.eye, 0.5 * Math.min(1, this.time * 0.7));
  }

  exit(): void {
    window.removeEventListener("keydown", this.onKey);
  }

  private onKey(e: KeyboardEvent): void {
    if (e.key === "Enter" || e.key === " ") this.begin();
  }

  private begin(): void {
    this.game.audio.unlock();
    this.game.goTitle();
  }
}
