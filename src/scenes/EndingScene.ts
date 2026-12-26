import type { Game, Scene } from "../game";
import { smooth } from "../gfx/palette";
import type { RoomSet } from "../three/sets/RoomSet";
import { buildPrison } from "../three/sets/prison";
import { atHome } from "../three/world/Facility";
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
  private readonly prison: RoomSet | null;
  private t = 0;
  private ringing = false;

  constructor(
    private readonly game: Game,
    private readonly id: EndingId,
    money: number,
  ) {
    const copy = COPY[id];
    const again = el("button", "title-btn primary", ["Title screen"]);
    again.addEventListener("click", () => this.game.goTitle());
    this.prison = id === "prisoner" ? buildPrison(game.view.lowPower ? 512 : 1024) : null;
    this.root = el("div", "scene ending-scene", [
      el("div", "ot-kicker", ["Vespucci Labs"]),
      el("h1", "ot-title", [copy.title]),
      el("p", "ot-status", [copy.body]),
      el("p", "ot-clue", [id === "prisoner" || id === "arsonist" ? `Payout uncollectable. Ledger showed $${money}.` : `Payout $${money}.`]),
      el("div", "ot-actions", [again]),
    ]);
  }

  enter(): void {
    const { audio, exterior } = this.game;
    audio.setRain(this.id === "mediocre" ? 0.12 : 0.45, this.id === "prisoner" || this.id === "diffusion", 2);
    audio.setHum(0, 2);
    if (this.id === "mediocre") exterior.set("dawn");
    if (this.id === "arsonist") exterior.set("fire");
  }

  update(dt: number): void {
    this.t += dt;
    if (this.id === "prisoner") this.cell();
    else if (this.id === "diffusion") this.office(dt);
    else this.outside(dt);
  }

  exit(): void {
    this.game.audio.setRinging(false);
    this.prison?.dispose();
  }

  private outside(dt: number): void {
    const { exterior, view } = this.game;
    const k = smooth(0, 30, this.t);
    const eye = exterior.eye;
    if (this.id === "arsonist") {
      eye.fov = 50;
      eye.position.set(-4.5 - k * 1.5, 1.7, 0.5 + k * 5);
      eye.lookAt(-2.6, 5.6, -21);
    } else {
      // The car, the lot, and the building still standing behind it.
      eye.fov = 42;
      eye.position.set(-12.6 + k * 1.6, 1.35, 0.6 + k * 1.4);
      eye.lookAt(-7.6, 2.4, -15);
    }
    eye.updateProjectionMatrix();
    exterior.update(dt);
    view.render(exterior.scene, eye, exterior.lights.exposure);
  }

  private cell(): void {
    const set = this.prison!;
    const k = smooth(0, 24, this.t);
    set.frame([-0.7 + k * 0.35, 1.5, 4.2 - k * 0.7], [-0.75 + k * 0.2, 1.3, -1.6]);
    this.game.view.render(set.scene, set.camera, set.lights.exposure);
  }

  /** Lights out, the phone going, and Mercury standing where the seal should be. */
  private office(dt: number): void {
    const { facility, view, audio } = this.game;
    if (this.t > 2 && !this.ringing) {
      this.ringing = true;
      audio.setRinging(true);
    }
    facility.place({ locations: atHome() }, dt);
    const k = smooth(0, 26, this.t);
    const awake = smooth(3, 9, this.t);
    const camera = facility.film(
      { pos: [-0.55 + k * 0.1, 1.36, 3.5 - k * 0.5], look: [-0.1, 1.2, 0], fov: 50 },
      { power: false, ringing: this.ringing, hours: 6 },
      dt,
      { id: "mercury", pos: [1.45, 0, -0.75 + awake * 0.4], yaw: -0.45, pose: "upright" },
    );
    const [desk, , beyond] = facility.lights.points;
    desk.position.set(-0.2, 1.15, 1.75);
    desk.intensity = 0.7 + (this.t % 2.4 < 1.5 && this.ringing ? 0.5 : 0);
    beyond.position.set(1.5, 2.3, -2.4);
    beyond.color.set("#9fc3d2");
    beyond.intensity = 3 + awake * 5;
    view.render(facility.scene, camera, facility.lights.exposure * 1.1);
  }
}
