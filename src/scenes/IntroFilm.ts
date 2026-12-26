import type { Game } from "../game";
import { lerp, smooth } from "../gfx/palette";
import type { V3 } from "../three/kit";
import { atHome, type Occupancy, type Shot } from "../three/world/Facility";
import type { NodeId } from "../sim/types";

/** Shown over a security-camera shot. */
export interface FeedStamp {
  label: string;
  noise: number;
}

interface Move {
  from: Shot;
  to: Shot;
}

/** A camera cut: either a move through the office, or a live look at one of the feeds. */
type Cut = { at: number } & ({ move: Move } | { feed: Exclude<NodeId, "office">; label: string; who?: Partial<Occupancy> });

const RECORDER: Move = {
  from: { pos: [0.62, 1.24, 2.2], look: [0.04, 0.8, 1.64], fov: 34 },
  to: { pos: [0.4, 1.12, 2.06], look: [0.04, 0.8, 1.65], fov: 30 },
};
const RECORDER_LOW: Move = {
  from: { pos: [-0.36, 0.95, 2.05], look: [0.1, 0.82, 1.62], fov: 30 },
  to: { pos: [-0.2, 0.93, 2.0], look: [0.12, 0.83, 1.6], fov: 26 },
};
const RECORDER_DOOR: Move = {
  from: { pos: [-0.2, 1.06, 2.5], look: [0.5, 0.98, 1], fov: 44 },
  to: { pos: [-0.05, 1.03, 2.35], look: [0.65, 1.0, 0.9], fov: 38 },
};
const PHONE: Move = {
  from: { pos: [0.18, 1.06, 2.0], look: [-0.24, 0.82, 1.4], fov: 32 },
  to: { pos: [0.08, 1.0, 1.9], look: [-0.24, 0.83, 1.4], fov: 28 },
};
const NOTE: Move = {
  from: { pos: [-0.2, 1.42, 2.6], look: [0.06, 0.78, 1.64], fov: 38 },
  to: { pos: [0.04, 1.28, 2.0], look: [0.04, 0.77, 1.69], fov: 30 },
};

const TAPES: Record<string, Cut[]> = {
  3: [
    { at: 0, move: RECORDER },
    { at: 8.4, feed: "cell_gemini", label: "CAM 04", who: { gemini: { realLeft: false } } },
    { at: 14, move: RECORDER_DOOR },
  ],
  5: [
    { at: 0, move: RECORDER_LOW },
    { at: 3.6, feed: "spine", label: "CAM 02", who: { locations: atHome({ grok: "spine" }) } },
    { at: 7.7, feed: "cell_muse", label: "CAM 07" },
    { at: 13, move: RECORDER },
  ],
  7: [
    { at: 0, move: RECORDER },
    { at: 2.6, feed: "cell_mercury", label: "CAM 10 · LAST FRAME" },
    { at: 6.5, move: PHONE },
    { at: 12.3, move: RECORDER_DOOR },
  ],
  diffusion: [
    { at: 0, move: RECORDER_LOW },
    { at: 3.4, feed: "spine", label: "CAM 02" },
    { at: 6.9, move: { from: { pos: [0.3, 1.36, 3.1], look: [1.4, 1.2, 0], fov: 46 }, to: { pos: [0.75, 1.36, 2.3], look: [1.5, 1.25, 0], fov: 42 } } },
  ],
  ot6: [{ at: 0, move: NOTE }],
};

/** The pictures behind a pre-night scene. The words and timing live in `script/intros`. */
export class IntroFilm {
  private readonly cuts: Cut[] | null;
  private struck = false;
  private steps = 0;

  constructor(
    private readonly game: Game,
    private readonly id: number | "diffusion" | "ot6",
  ) {
    this.cuts = TAPES[id] ?? null;
  }

  start(): void {
    if (!this.cuts) this.game.exterior.set("storm");
  }

  /** Draws the frame. Returns the overlay to show when the frame is a camera feed. */
  update(t: number, dt: number, talking: boolean): FeedStamp | null {
    if (!this.cuts) {
      this.lot(t, dt);
      return null;
    }
    const { facility, view } = this.game;
    let index = 0;
    while (index + 1 < this.cuts.length && t >= this.cuts[index + 1].at) index++;
    const cut = this.cuts[index];
    const since = t - cut.at;
    const until = (this.cuts[index + 1]?.at ?? cut.at + 7) - cut.at;
    if ("feed" in cut) {
      facility.place({ locations: atHome(), ...cut.who }, dt);
      view.render(facility.scene, facility.aimCctv(cut.feed, Math.sin(t * 0.5)), facility.lights.exposure);
      return { label: cut.label, noise: cut.feed === "cell_mercury" ? 0.22 + since * 0.14 : since < 0.22 ? 0.85 : 0.07 };
    }
    facility.office.playing = talking && this.id !== "ot6" ? 1 : 0;
    facility.place({ locations: atHome() }, dt);
    const k = smooth(0, 1, since / until) * 0.75 + (since / until) * 0.25;
    const flicker = Math.sin(t * 3.1) * Math.sin(t * 7.7) > 0.86 ? 0.55 : 0.9;
    const camera = facility.film({ ...between(cut.move, k), desk: this.id === "ot6" ? "note" : "recorder" }, { tube: flicker, hours: 0 }, dt);
    view.render(facility.scene, camera, facility.lights.exposure * 0.9);
    return null;
  }

  /** Sasha's calls: three different places to stand in the rain. */
  private lot(t: number, dt: number): void {
    const { exterior, view, audio } = this.game;
    const eye = exterior.eye;
    let shot: Shot;
    if (this.id === 4) {
      // Close to the building. The door lets go by itself while he is still talking.
      if (t > 13.4 && exterior.door === 0) {
        exterior.granted = true;
        exterior.door = 0.32;
        audio.doorOpen();
      }
      const k = smooth(0, 21, t);
      shot = between({ from: { pos: [2.9, 1.66, -17.2], look: [0.5, 1.7, -21], fov: 44 }, to: { pos: [1.5, 1.62, -18.5], look: [0, 1.45, -21.4], fov: 38 } }, k);
    } else if (this.id === 6) {
      if (t > 10 && !this.struck) {
        this.struck = true;
        exterior.lightning();
        window.setTimeout(() => audio.thunder(), 700);
      }
      const k = smooth(0, 21, t);
      shot = between({ from: { pos: [-9.6, 1.5, -2.4], look: [-3.4, 1.5, -10.5], fov: 44 }, to: { pos: [-8.6, 1.62, -1.2], look: [-2.2, 3.4, -21], fov: 40 } }, k);
    } else {
      // Night 2: walking the last of the lot, slower than the first time.
      const k = smooth(0, 23, t);
      const step = Math.floor(t * 1.25);
      if (step !== this.steps && t < 21) audio.footstep();
      this.steps = step;
      shot = between({ from: { pos: [-5, 1.66, 0.6], look: [6, 4.6, -21], fov: 48 }, to: { pos: [-1.2, 1.66, -11.5], look: [0.2, 1.9, -21], fov: 42 } }, k);
      shot.pos[1] += Math.abs(Math.sin(t * 1.25 * Math.PI)) * 0.03;
    }
    eye.fov = shot.fov ?? 45;
    eye.position.set(...shot.pos);
    eye.lookAt(...shot.look);
    eye.updateProjectionMatrix();
    exterior.update(dt);
    view.render(exterior.scene, eye, exterior.lights.exposure);
  }
}

function between(move: Move, k: number): Shot {
  const mix = (a: V3, b: V3): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  return { pos: mix(move.from.pos, move.to.pos), look: mix(move.from.look, move.to.look), fov: lerp(move.from.fov ?? 45, move.to.fov ?? 45, k) };
}
