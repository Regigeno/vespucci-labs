import * as THREE from "three";
import { PALETTE, clamp, damp } from "../../gfx/palette";
import type { AgentId } from "../../sim/types";
import { Kit, limb, mesh } from "../kit";
import { M, canvasTexture, glow, mat, ownMat } from "../materials";
import type { AgentModel, AgentPose, AgentState, PoseVariant } from "./types";

type Mood = "smile" | "wink" | "grin" | "scream";

/** A CRT with a chalk smile. In its cell it sits on a desk; anywhere else it has found a cart. */
class GrokAgent implements AgentModel {
  readonly id: AgentId = "grok";
  readonly root = new THREE.Group();
  readonly face = new THREE.Group();
  private readonly tv = new THREE.Group();
  private readonly desk: THREE.Group;
  private readonly cart: THREE.Group;
  private readonly arms: THREE.Group[] = [];
  private readonly wheels: THREE.Object3D[] = [];
  private readonly screen: THREE.MeshStandardMaterial;
  private readonly texture: THREE.CanvasTexture | null;
  private readonly halo = glow("#dfeef2", 1.1, 0.16);
  private pose: AgentPose = "cell";
  private variant: PoseVariant = "standard";
  private drawnAt = -1;
  private readonly gaze = new THREE.Vector2();

  constructor() {
    const shell = mat({ color: PALETTE.grokShell, rough: 0.5, metal: 0.15 });
    const desk = new Kit();
    desk.box(M.steelDark(), 1.3, 0.05, 0.7, [0, 0.74, 0]);
    for (const x of [-0.6, 0.6]) for (const z of [-0.3, 0.3]) desk.box(M.steelDark(), 0.05, 0.74, 0.05, [x, 0.37, z]);
    desk.box(M.steelDark(), 1.2, 0.3, 0.02, [0, 0.5, -0.3]);
    desk.round(M.plastic(), 0.46, 0.03, 0.17, 0.01, [0, 0.78, 0.24]);
    desk.tube(M.rubber(), [[0.2, 0.8, -0.25], [0.5, 0.6, -0.4], [0.7, 0.05, -0.5], [1.4, 0.02, -0.9]], 0.014);
    this.desk = desk.build();

    const cart = new Kit();
    for (const y of [0.24, 0.62, 0.98]) cart.box(M.steel(), 0.66, 0.025, 0.52, [0, y, 0]);
    for (const x of [-0.31, 0.31]) for (const z of [-0.24, 0.24]) cart.cyl(M.steelLight(), 0.014, 0.014, 0.9, [x, 0.55, z]);
    cart.round(M.black(), 0.46, 0.12, 0.36, 0.02, [0, 0.31, 0]);
    cart.round(M.plastic(), 0.4, 0.09, 0.32, 0.02, [0.04, 0.68, 0]);
    cart.box(M.led(PALETTE.ledGreen), 0.02, 0.008, 0.004, [0.14, 0.69, 0.162]);
    cart.tube(M.rubber(), [[-0.2, 0.7, -0.2], [-0.36, 0.5, -0.34], [-0.3, 0.05, -0.6], [-0.05, 0.015, -1.4], [0.3, 0.015, -2.2]], 0.014);
    cart.tube(M.rubber(), [[0.1, 1, -0.2], [0.3, 0.8, -0.36], [0.2, 0.36, -0.3], [0, 0.32, -0.2]], 0.011);
    this.cart = cart.build();
    for (const x of [-0.29, 0.29]) {
      for (const z of [-0.22, 0.22]) {
        const wheel = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16), M.rubber(), [x, 0.055, z], [0, 0, 90]);
        this.wheels.push(wheel);
        this.cart.add(wheel);
      }
    }

    const box = new Kit();
    box.round(shell, 0.64, 0.54, 0.34, 0.045, [0, 0.27, 0.06]);
    box.round(shell, 0.46, 0.4, 0.3, 0.07, [0, 0.27, -0.2]);
    box.round(M.black(), 0.53, 0.42, 0.03, 0.03, [-0.03, 0.285, 0.224]);
    box.cyl(M.steelLight(), 0.016, 0.016, 0.03, [0.275, 0.4, 0.235], [90, 0, 0]);
    box.cyl(M.steelLight(), 0.016, 0.016, 0.03, [0.275, 0.34, 0.235], [90, 0, 0]);
    box.box(M.led(PALETTE.alertRed), 0.012, 0.012, 0.01, [0.275, 0.1, 0.235]);
    for (let i = 0; i < 5; i++) box.box(M.black(), 0.045, 0.004, 0.004, [0.275, 0.16 + i * 0.016, 0.232]);
    for (const s of [1, -1]) {
      box.cyl(M.steelLight(), 0.003, 0.005, 0.44, [s * 0.11, 0.73, -0.06], [0, 0, -s * 27]);
      box.ball(M.steelLight(), 0.012, [s * 0.21, 0.925, -0.06]);
    }
    this.tv.add(box.build());

    this.texture = canvasTexture(256, 200, (ctx) => drawFace(ctx, "smile", 0, 0, 0));
    this.screen = ownMat({ color: PALETTE.grokScreen, rough: 0.12, emissive: "#ffffff", glow: 1.5, env: 1.4 });
    this.screen.emissiveMap = this.texture;
    const tube = new THREE.SphereGeometry(1.2, 30, 20, Math.PI / 2 - 0.2, 0.4, Math.PI / 2 - 0.157, 0.314);
    const uv = tube.attributes.uv as THREE.BufferAttribute;
    const pos = tube.attributes.position as THREE.BufferAttribute;
    let mx = 0;
    let my = 0;
    for (let i = 0; i < pos.count; i++) {
      mx = Math.max(mx, Math.abs(pos.getX(i)));
      my = Math.max(my, Math.abs(pos.getY(i)));
    }
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / mx / 2 + 0.5, pos.getY(i) / my / 2 + 0.5);
    const glass = mesh(tube, this.screen, [-0.03, 0.285, -0.918]);
    glass.castShadow = false;
    this.face.position.set(-0.03, 0.285, 0.24);
    this.halo.position.set(-0.03, 0.285, 0.32);
    this.tv.add(glass, this.face, this.halo);

    // Cable arms, coiled out of sight until it comes for you.
    for (const s of [1, -1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 0.32, 0.16, 0);
      arm.add(mesh(limb(0.42, 0.024, 0.02), M.rubber()));
      const fore = new THREE.Group();
      fore.position.y = -0.42;
      fore.rotation.x = -0.9;
      fore.add(mesh(limb(0.4, 0.02, 0.015), M.rubber()));
      for (let i = 0; i < 3; i++) fore.add(mesh(limb(0.13, 0.008, 0.004), M.steelLight(), [(i - 1) * 0.014, -0.39, 0], [i === 1 ? -16 : 12, 0, (i - 1) * 26]));
      arm.add(fore);
      this.tv.add(arm);
      this.arms.push(arm);
    }
    this.root.add(this.desk, this.cart, this.tv);
    this.setPose("cell");
  }

  private get atGlass(): boolean {
    return this.pose === "airlock" || this.pose === "lean";
  }

  setPose(pose: AgentPose, variant: PoseVariant = "standard"): void {
    this.pose = pose;
    this.variant = variant;
    const scare = pose === "jumpscare";
    this.desk.visible = pose === "cell";
    this.cart.visible = pose !== "cell" && !scare;
    this.arms.forEach((a) => (a.visible = scare));
    // At the airlock it has slid to the front of the cart, face down toward the glass.
    this.tv.position.set(0, pose === "cell" ? 0.765 : scare ? 1.1 : this.atGlass ? 1.03 : 0.992, this.atGlass ? 0.12 : 0);
    this.drawnAt = -1;
  }

  update(dt: number, state: AgentState): void {
    const { time } = state;
    const scare = this.pose === "jumpscare";
    const tension = state.tension ?? 0;
    let yaw = 0;
    let pitch = 0;
    if (state.lookAt) {
      this.root.updateWorldMatrix(true, false);
      LOOK.copy(state.lookAt);
      this.root.worldToLocal(LOOK);
      LOOK.y -= this.tv.position.y + 0.28;
      yaw = clamp(Math.atan2(LOOK.x, LOOK.z), -0.7, 0.7);
      pitch = clamp(-Math.atan2(LOOK.y, Math.hypot(LOOK.x, LOOK.z)), -0.3, 0.3);
    }
    const k = damp(2.4, dt);
    this.gaze.x += (yaw - this.gaze.x) * k;
    this.gaze.y += (pitch - this.gaze.y) * k;
    const tilt = this.variant === "alt" ? 0.16 : 0;
    const buzz = scare ? 0.08 : 0.004 + tension * 0.012;
    this.tv.rotation.set(this.gaze.y + (this.atGlass ? 0.14 : 0), this.gaze.x, tilt + Math.sin(time * 41) * buzz);
    if (this.cart.visible) this.wheels.forEach((w, i) => (w.rotation.y = Math.sin(time * 0.7 + i) * 0.2));
    if (scare) this.arms.forEach((a, i) => a.rotation.set(-1.5 + Math.sin(time * 31 + i) * 0.18, 0, (i === 0 ? 1 : -1) * 0.34));

    if (time - this.drawnAt > (scare ? 0.05 : 0.12) || time < this.drawnAt) {
      this.drawnAt = time;
      const mood: Mood = scare ? "scream" : tension > 0.7 || this.atGlass ? "grin" : this.variant === "alt" ? "wink" : "smile";
      const canvas = this.texture?.image as HTMLCanvasElement | undefined;
      const ctx = canvas?.getContext("2d");
      if (ctx && this.texture) {
        drawFace(ctx, mood, time, this.gaze.x, this.gaze.y);
        this.texture.needsUpdate = true;
      }
    }
    this.screen.emissiveIntensity = (scare ? 1.7 : 1.1) * (0.92 + Math.sin(time * 50) * 0.05);
    this.halo.material.opacity = scare ? 0.4 : 0.13;
  }
}

const LOOK = new THREE.Vector3();

function drawFace(ctx: CanvasRenderingContext2D, mood: Mood, time: number, lookX: number, lookY: number): void {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = mood === "scream" ? "#2c0d0a" : "#0c1318";
  ctx.fillRect(0, 0, w, h);
  const jitter = (n: number) => (Math.sin(time * 37 + n * 91.7) * 43758.5) % 1.6;
  const cx = w / 2 + lookX * 26;
  const cy = h / 2 + lookY * 22;
  ctx.strokeStyle = ctx.fillStyle = PALETTE.grokChalk;
  ctx.lineCap = "round";
  ctx.lineWidth = 9;
  const blink = mood === "smile" && time % 5.3 < 0.16;
  for (const s of [-1, 1]) {
    const x = cx + s * 38 + jitter(s);
    const y = cy - 26 + jitter(s + 3);
    if (mood === "scream") {
      ctx.beginPath();
      ctx.arc(x, y, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#120302";
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.grokChalk;
    } else if (blink || (mood === "wink" && s === 1)) {
      ctx.beginPath();
      ctx.moveTo(x - 14, y);
      ctx.lineTo(x + 14, y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(x, y, 8, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.beginPath();
  if (mood === "scream" || mood === "grin") {
    const open = mood === "scream" ? 44 + Math.sin(time * 34) * 9 : 26;
    ctx.ellipse(cx, cy + 30, 66, open, 0, 0, Math.PI);
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = 5;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 17, cy + 30);
      ctx.lineTo(cx + i * 17 + jitter(i) * 2, cy + 30 + open * Math.sqrt(Math.max(0, 1 - (i / 3.9) ** 2)));
      ctx.stroke();
    }
  } else {
    ctx.arc(cx, cy + 4, 56, 0.24 * Math.PI, (mood === "wink" ? 0.68 : 0.76) * Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  const bar = (time * 60) % (h + 40);
  ctx.fillRect(0, bar - 40, w, 28);
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.6);
}

export function createGrok(): AgentModel {
  return new GrokAgent();
}
