import { NoiseLayer } from "../fx/Noise";
import { clockLabel } from "../sim/night";
import type { View3D } from "../three/View3D";
import type { Facility } from "../three/world/Facility";
import { el } from "../ui/dom";
import type { CameraDef } from "./cameras";

const FEED_W = 960;
const FEED_H = 540;
/** Security cameras do not run at full rate, and neither does the renderer behind them. */
const FEED_FPS = 24;

/** One CCTV monitor: a live 3D view from the camera in that room, with grain, a rolling band, a timestamp, and static on cuts. */
export class CameraFeed {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly noise = new NoiseLayer(240, 135, "feed-noise");
  private readonly code: HTMLElement;
  private readonly label: HTMLElement;
  private readonly stamp: HTMLElement;
  private readonly lost: HTMLElement;

  private camera: CameraDef | null = null;
  private doubled = false;
  private dead = false;
  private fog = 0;
  private staticTime = 0;
  private time = Math.random() * 10;
  private nextFrame = 0;

  constructor(
    private readonly view: View3D,
    private readonly facility: Facility,
    private readonly nightLabel: string,
  ) {
    this.canvas = el("canvas", "feed-canvas") as HTMLCanvasElement;
    this.canvas.width = FEED_W;
    this.canvas.height = FEED_H;
    this.ctx = this.canvas.getContext("2d")!;

    this.code = el("span", "feed-code");
    this.label = el("span", "feed-label");
    this.stamp = el("span", "feed-stamp");
    this.lost = el("div", "feed-lost", ["SIGNAL INTERRUPTED"]);
    this.root = el("div", "feed", [
      el("div", "feed-frame", [this.canvas]),
      this.noise.canvas,
      el("div", "feed-scan"),
      el("div", "feed-vignette"),
      el("div", "feed-osd", [
        el("div", "feed-osd-top", [el("span", "feed-rec", ["● REC"]), this.code, this.label]),
        el("div", "feed-osd-bottom", [this.stamp]),
      ]),
      this.lost,
    ]);
  }

  show(camera: CameraDef): void {
    if (this.camera?.node !== camera.node) this.nextFrame = 0;
    this.camera = camera;
    this.code.textContent = `CAM ${camera.code}`;
    this.label.textContent = camera.label.toUpperCase();
  }

  /** Live camera tricks: Gemini's double, Grok's dead feed, Nemotron's fog. */
  configure(opts: { doubled: boolean; dead: boolean; fog: number }): void {
    this.doubled = opts.doubled;
    this.dead = opts.dead;
    this.fog = opts.fog;
  }

  /** Signal disturbance, e.g. when something moves through this camera's view. */
  disturb(seconds: number): void {
    this.staticTime = Math.max(this.staticTime, seconds);
  }

  update(dt: number, elapsed: number, secondsPerHour: number): void {
    this.time += dt;
    const noSignal = this.camera?.noSignal === true;
    if (noSignal || this.dead) this.drawNoSignal();
    else if (this.time >= this.nextFrame || this.nextFrame === 0) {
      this.nextFrame = this.time + 1 / FEED_FPS;
      this.drawRoom();
    }

    this.staticTime = Math.max(0, this.staticTime - dt);
    const strength = noSignal ? (this.staticTime > 0 ? 0.9 : 0.62) : this.staticTime > 0 ? 0.9 : 0.1;
    this.noise.draw(dt, strength);
    this.root.classList.toggle("disturbed", !noSignal && this.staticTime > 0);
    this.lost.textContent = noSignal ? "NO SIGNAL" : "SIGNAL INTERRUPTED";
    this.lost.classList.toggle("show", noSignal || this.staticTime > 0.6);
    this.stamp.textContent = `${this.nightLabel}  ${clockLabel(elapsed, secondsPerHour)}`;
  }

  private drawNoSignal(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#06090c";
    ctx.fillRect(0, 0, FEED_W, FEED_H);
    const barY = ((this.time * 58) % (FEED_H + 80)) - 40;
    const grad = ctx.createLinearGradient(0, barY - 28, 0, barY + 28);
    grad.addColorStop(0, "rgba(170, 195, 205, 0)");
    grad.addColorStop(0.5, "rgba(170, 195, 205, 0.09)");
    grad.addColorStop(1, "rgba(170, 195, 205, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, barY - 28, FEED_W, 56);
  }

  private drawRoom(): void {
    const cam = this.camera;
    if (!cam) return;
    const { ctx, facility } = this;
    this.view.capture(ctx, facility.scene, facility.aimCctv(cam.node, Math.sin(this.time * 0.16)), facility.lights.exposure);
    if (this.doubled && cam.node === "cell_gemini") {
      ctx.font = "700 26px sans-serif";
      ctx.fillStyle = "#e7eef2";
      ctx.textAlign = "center";
      ctx.fillText("LEFT", FEED_W * 0.29, 92);
      ctx.fillText("RIGHT", FEED_W * 0.71, 92);
    }
    if (this.fog > 0) {
      ctx.fillStyle = `rgba(214, 220, 224, ${Math.min(0.72, this.fog)})`;
      ctx.fillRect(0, 0, FEED_W, FEED_H);
    }
  }
}
