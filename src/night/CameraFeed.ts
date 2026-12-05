import { NoiseLayer } from "../fx/Noise";
import { drawAirlockBackdrop, drawAirlockForeground } from "../gfx/rooms/airlockRoom";
import { drawCellBackdrop, drawCellForeground } from "../gfx/rooms/cellRoom";
import { drawSpineBackdrop, drawSpineForeground } from "../gfx/rooms/spineRoom";
import { valueNoise } from "../gfx/palette";
import { cameraAnchorFor, drawAgentSprite } from "../gfx/sprites";
import { rollPoseVariant, type PoseVariant } from "../gfx/sprites/types";
import { clockLabel } from "../sim/night";
import type { AgentId, CellId } from "../sim/types";
import { el } from "../ui/dom";
import { cameraZone, type CameraDef } from "./cameras";

const FEED_W = 960;
const FEED_H = 540;

/** One CCTV monitor: live stylized 2D canvas room + animated multi-pose sprites, grain, rolling band, timestamp, and static on cuts. */
export class CameraFeed {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly noise = new NoiseLayer(240, 135, "feed-noise");
  private readonly code: HTMLElement;
  private readonly label: HTMLElement;
  private readonly stamp: HTMLElement;
  private readonly lost: HTMLElement;

  private activeCamera: CameraDef | null = null;
  private presentAgents: AgentId[] = [];
  private geminiDouble: { realLeft: boolean } | null = null;
  private forcedDead = false;
  private fog = 0;
  private variants = new Map<AgentId, PoseVariant>();
  private staticTime = 0;
  private sweep = Math.random() * 10;
  private time = 0;

  constructor() {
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

  /**
   * Bind the active camera feed, present agents, and roll deterministic FNAF-1-style
   * `standard` / `alt` pose variants whenever the room or occupancy seed changes.
   */
  show(camera: CameraDef, agents: AgentId[], variantSeed: number, cut: boolean): void {
    const cameraChanged = this.activeCamera?.node !== camera.node;
    this.activeCamera = camera;
    this.presentAgents = agents;
    this.code.textContent = `CAM ${camera.code}`;
    this.label.textContent = camera.label.toUpperCase();

    if (cameraChanged || cut || agents.some((a) => !this.variants.has(a))) {
      this.variants.clear();
      agents.forEach((agent, i) => {
        this.variants.set(agent, rollPoseVariant(variantSeed * 7 + i * 13 + camera.code.charCodeAt(1)));
      });
    }
    if (cut) this.staticTime = Math.max(this.staticTime, 0.28);
  }

  /** Live camera tricks: Gemini's double, Grok's dead feed, Nemotron's fog. */
  configure(opts: { gemini: { realLeft: boolean } | null; dead: boolean; fog: number }): void {
    this.geminiDouble = opts.gemini;
    this.forcedDead = opts.dead;
    this.fog = opts.fog;
  }

  /** Signal disturbance, e.g. when something moves through this camera's view. */
  disturb(seconds: number): void {
    this.staticTime = Math.max(this.staticTime, seconds);
  }

  update(dt: number, elapsed: number, secondsPerHour: number, tension = 0): void {
    this.time += dt;
    this.sweep += dt;
    const noSignal = this.activeCamera?.noSignal === true;
    const sx = noSignal ? 0 : Math.sin(this.sweep * 0.16) * 1.6;
    const sy = noSignal ? 0 : Math.cos(this.sweep * 0.11) * 0.8;
    this.canvas.style.transform = `scale(1.1) translate(${sx}%, ${sy}%)`;

    if (noSignal || this.forcedDead) {
      this.drawNoSignal();
    } else {
      this.drawScene(tension);
      if (this.fog > 0) {
        this.ctx.fillStyle = `rgba(214, 220, 224, ${Math.min(0.72, this.fog)})`;
        this.ctx.fillRect(0, 0, FEED_W, FEED_H);
      }
    }

    this.staticTime = Math.max(0, this.staticTime - dt);
    const strength = noSignal ? Math.max(0.62, this.staticTime > 0 ? 0.9 : 0.62) : this.staticTime > 0 ? 0.9 : 0.12;
    this.noise.draw(dt, strength);
    this.root.classList.toggle("disturbed", !noSignal && this.staticTime > 0);
    this.lost.textContent = noSignal ? "NO SIGNAL" : "SIGNAL INTERRUPTED";
    this.lost.classList.toggle("show", noSignal || this.staticTime > 0.6);
    this.stamp.textContent = `NIGHT 01  ${clockLabel(elapsed, secondsPerHour)}`;
  }

  private drawNoSignal(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "#06090c";
    ctx.fillRect(0, 0, FEED_W, FEED_H);

    // Subtle rolling horizontal sync bar on the dead feed
    const barY = ((this.time * 58) % (FEED_H + 80)) - 40;
    const grad = ctx.createLinearGradient(0, barY - 28, 0, barY + 28);
    grad.addColorStop(0, "rgba(170, 195, 205, 0)");
    grad.addColorStop(0.5, "rgba(170, 195, 205, 0.09)");
    grad.addColorStop(1, "rgba(170, 195, 205, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, barY - 28, FEED_W, 56);
  }

  private drawScene(tension: number): void {
    const cam = this.activeCamera;
    if (!cam) return;
    const ctx = this.ctx;
    const zone = cameraZone(cam.node);
    const flicker = 0.72 + valueNoise(this.time * 5.8) * 0.28;
    const roomState = { time: this.time, flicker };
    const occupied = this.presentAgents.length > 0;

    // 1. Room architectural backdrop & back-layer props
    if (zone === "airlock") {
      drawAirlockBackdrop(ctx, FEED_W, FEED_H, roomState, occupied);
    } else if (zone === "spine") {
      drawSpineBackdrop(ctx, FEED_W, FEED_H, roomState);
    } else {
      drawCellBackdrop(ctx, cam.node as CellId, FEED_W, FEED_H, roomState);
    }

    const doubled = Boolean(this.geminiDouble && cam.node === "cell_gemini");
    const shown = doubled ? this.presentAgents.filter((agent) => agent !== "gemini") : this.presentAgents;

    // 2. Animated animatronic sprites in their room-specific FNAF-1 pose
    const count = shown.length;
    for (let i = 0; i < count; i++) {
      const agent = shown[i];
      const anchor = cameraAnchorFor(zone, agent, i, count, FEED_W, FEED_H);
      const variant = this.variants.get(agent) ?? "standard";
      drawAgentSprite(ctx, agent, anchor, {
        time: this.time,
        pose: zone,
        variant,
        tension,
        flicker,
      });
    }

    if (doubled && this.geminiDouble) {
      const pose = {
        time: this.time,
        pose: "cell" as const,
        variant: "standard" as const,
        tension: 0.4,
        flicker,
      };
      drawAgentSprite(ctx, "gemini", { x: FEED_W * 0.32, y: FEED_H * 0.86, scale: 1.05 }, { ...pose, unlit: !this.geminiDouble.realLeft });
      drawAgentSprite(ctx, "gemini", { x: FEED_W * 0.68, y: FEED_H * 0.86, scale: 1.05 }, {
        ...pose,
        variant: "alt",
        unlit: this.geminiDouble.realLeft,
      });
      ctx.save();
      ctx.font = "700 22px sans-serif";
      ctx.fillStyle = "#e7eef2";
      ctx.textAlign = "center";
      ctx.fillText("LEFT", FEED_W * 0.32, 52);
      ctx.fillText("RIGHT", FEED_W * 0.68, 52);
      ctx.restore();
    }

    // 3. Foreground occlusion (glass mullions, foreground racks, airlock beacon wash, surface grain)
    if (zone === "airlock") {
      drawAirlockForeground(ctx, FEED_W, FEED_H, roomState, occupied);
    } else if (zone === "spine") {
      drawSpineForeground(ctx, FEED_W, FEED_H, roomState);
    } else {
      drawCellForeground(ctx, cam.node as CellId, FEED_W, FEED_H, roomState);
    }
  }
}
