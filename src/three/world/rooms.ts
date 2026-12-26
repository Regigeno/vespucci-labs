import * as THREE from "three";
import { PALETTE, hash1 } from "../../gfx/palette";
import type { AgentId, CellId } from "../../sim/types";
import { Kit, mesh, type V3 } from "../kit";
import { M, canvasTexture, label, mat, ownMat } from "../materials";
import { cctv, crt, piano, pipe, rack, sheetMetal, sign, stool, tubeFitting } from "./props";

export const AIRLOCK = { x0: 0, x1: 3, z0: -3.4, z1: -0.2, h: 2.7 };
export const SPINE = { x0: -0.2, x1: 3.2, z0: -23.4, z1: -3.6, h: 2.8 };
export const CELL = 5;
export const CELL_H = 2.9;

const LEFT: CellId[] = ["cell_gpt", "cell_gemini", "cell_claude", "cell_grok"];
const RIGHT: CellId[] = ["cell_muse", "cell_nemotron", "cell_inkling", "cell_mercury"];

/** Cells share one local layout: glass at +X, camera in the back corner. The right-hand row is turned to match. */
export function cellFrame(cell: CellId): { pos: V3; yaw: number } {
  const l = LEFT.indexOf(cell);
  if (l >= 0) return { pos: [SPINE.x0 - 0.1 - CELL / 2, 0, -20.9 + l * CELL], yaw: 0 };
  return { pos: [SPINE.x1 + 0.1 + CELL / 2, 0, -20.9 + RIGHT.indexOf(cell) * CELL], yaw: 180 };
}

export function cellCode(cell: CellId): string {
  const l = LEFT.indexOf(cell);
  return String(l >= 0 ? 3 + l : 7 + RIGHT.indexOf(cell)).padStart(2, "0");
}

export interface Animated {
  root: THREE.Group;
  update(time: number): void;
}

export function buildAirlock(): THREE.Group {
  const k = new Kit();
  const { x0, x1, z0, z1, h } = AIRLOCK;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const d = z1 - z0;
  k.box(M.concreteDark(), 0.2, h, d, [x0 - 0.1, h / 2, cz]);
  k.box(M.concreteDark(), 0.2, h, d, [x1 + 0.1, h / 2, cz]);
  k.box(M.grate(), x1 - x0, 0.06, d, [cx, -0.03, cz]);
  k.box(M.ceiling(), x1 - x0 + 0.4, 0.1, d + 0.2, [cx, h + 0.05, cz]);
  // Inner bulkhead, open to the spine.
  for (const [x, w] of [[0.35, 0.8], [2.65, 0.8]] as const) k.box(M.steelDark(), w, h, 0.2, [x, h / 2, z0 - 0.1]);
  k.box(M.steelDark(), 1.6, 0.45, 0.2, [cx, h - 0.225, z0 - 0.1]);
  for (const x of [0.72, 2.28]) k.box(M.hazard(), 0.07, 2.25, 0.24, [x, 1.125, z0 - 0.1]);
  k.box(M.hazard(), 1.6, 0.07, 0.24, [cx, 2.24, z0 - 0.1]);
  k.box(M.hazard(), 2.96, 0.006, 0.18, [cx, 0.004, z1 - 0.18]);
  for (let i = 0; i < 4; i++) k.round(M.steel(), 0.05, 0.42, 0.62, 0.02, [x1 - 0.02, 0.6 + (i % 2) * 0.95, z0 + 0.8 + Math.floor(i / 2) * 1.3]);
  for (let i = 0; i < 4; i++) k.round(M.steel(), 0.05, 0.42, 0.62, 0.02, [x0 + 0.02, 0.6 + (i % 2) * 0.95, z0 + 0.8 + Math.floor(i / 2) * 1.3]);
  pipe(k, [x0 + 0.13, 2.45, z0], [x0 + 0.13, 2.45, z1], 0.05, M.steelLight());
  pipe(k, [x1 - 0.13, 2.45, z0], [x1 - 0.13, 2.45, z1], 0.07, M.steel());
  for (const z of [-0.9, -1.8, -2.7]) {
    k.cyl(M.brass(), 0.03, 0.045, 0.09, [x1 - 0.13, 2.35, z]);
    k.cyl(M.brass(), 0.03, 0.045, 0.09, [x0 + 0.13, 2.37, z]);
  }
  tubeFitting(k, [cx, h - 0.03, cz], 90, 0.9);
  cctv(k, [0.35, 2.52, -0.36], 144);
  const root = k.build();
  const code = sign("AIRLOCK", 0.8, 0.2, { bg: "#a8842c", size: 0.6 });
  code.position.set(cx, 2.48, z0 + 0.004);
  root.add(code);
  return root;
}

export function buildSpine(): Animated {
  const k = new Kit();
  const { x0, x1, z0, z1, h } = SPINE;
  const cx = (x0 + x1) / 2;
  const length = z1 - z0;
  const cz = (z0 + z1) / 2;
  k.box(M.floor(), x1 - x0, 0.1, length, [cx, -0.05, cz]);
  k.box(M.grate(), 0.9, 0.012, length, [cx, 0.004, cz]);
  k.box(M.ceiling(), x1 - x0 + 0.6, 0.1, length, [cx, h + 0.05, cz]);
  k.box(M.concreteDark(), x1 - x0 + 0.6, h, 0.2, [cx, h / 2, z0 - 0.1]);
  // Pillars and rack banks between the cell fronts.
  for (let i = 0; i <= 4; i++) {
    const z = z0 + i * CELL;
    for (const s of [-1, 1]) {
      const x = s < 0 ? x0 : x1;
      k.box(M.concrete(), 0.34, h, 0.56, [x, h / 2, Math.min(z, z1 - 0.28)]);
      if (i < 4) {
        rack(k, [x - s * 0.52, 0, z + 0.7], s < 0 ? 90 : -90, 40 + i * 3 + s, 2.05);
        k.box(M.steelDark(), 0.34, 0.5, CELL, [x, h - 0.25, z + CELL / 2]);
        k.box(M.steelDark(), 0.34, 0.12, CELL, [x, 0.06, z + CELL / 2]);
        k.box(M.hazard(), 0.02, 0.05, CELL - 0.8, [x - s * 0.18, 0.15, z + CELL / 2]);
      }
    }
  }
  sheetMetal(k, [x0 + 0.55, h - 0.24, cz], length, "z", 0.19);
  for (let i = 0; i < 4; i++) pipe(k, [x1 - 0.4 - i * 0.11, h - 0.13, z0], [x1 - 0.4 - i * 0.11, h - 0.13, z1], 0.035, i % 2 ? M.steel() : M.brass());
  for (let i = 0; i < 7; i++) {
    const z = z1 - 1.6 - i * 2.9;
    tubeFitting(k, [cx, h - 0.06, z], 0, 1.1, i % 3 !== 1);
  }
  for (let i = 0; i < 10; i++) k.box(M.hazard(), 0.4, 0.004, 0.07, [cx, 0.012, z1 - 1 - i * 2.05]);
  cctv(k, [2.35, 2.42, -3.9], 188);
  const root = k.build();
  for (const cell of [...LEFT, ...RIGHT]) {
    const frame = cellFrame(cell);
    const left = frame.yaw === 0;
    const plate = sign(cellCode(cell), 0.42, 0.3, { bg: "#161b1e", fg: "#d8d2c2", size: 0.8 });
    plate.position.set(left ? x0 + 0.176 : x1 - 0.176, h - 0.25, frame.pos[2] + (left ? 1 : 1));
    plate.rotation.y = left ? Math.PI / 2 : -Math.PI / 2;
    root.add(plate);
  }
  const strip = ownMat({ color: "#1a0705", emissive: "#ff4326", glow: 0.7 });
  const end = mesh(new THREE.BoxGeometry(1.4, 0.05, 0.03), strip, [cx, 2.35, z0 + 0.02]);
  const exit = sign("B1 STAIR", 0.9, 0.24, { bg: "#0c1a12", fg: "#4fe08c", glow: 0.8, size: 0.6 });
  exit.position.set(cx, 2.05, z0 + 0.02);
  root.add(end, exit, mesh(new THREE.BoxGeometry(1.1, 1.9, 0.06), M.steel(), [cx, 0.95, z0 + 0.03]));
  return { root, update: (time) => (strip.emissiveIntensity = 0.5 + Math.sin(time * 2.2) * 0.3) };
}

/** Animated static for the CRTs left around the cells. Shared so many sets cost one upload. */
class StaticScreen {
  readonly material = ownMat({ color: "#050608", rough: 0.15, emissive: "#ffffff", glow: 0.7 });
  private readonly texture = canvasTexture(64, 48, (ctx, w, h) => paintStatic(ctx, w, h, 0));
  private at = -1;

  constructor() {
    this.material.emissiveMap = this.texture;
  }

  update(time: number): void {
    if (!this.texture || Math.abs(time - this.at) < 0.09) return;
    this.at = time;
    const canvas = this.texture.image as HTMLCanvasElement;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    paintStatic(ctx, canvas.width, canvas.height, time);
    this.texture.needsUpdate = true;
  }
}

function paintStatic(ctx: CanvasRenderingContext2D, w: number, h: number, time: number): void {
  const image = ctx.createImageData(w, h);
  const bar = (time * 22) % h;
  for (let i = 0; i < w * h; i++) {
    const v = Math.random() * 190 * (Math.abs(Math.floor(i / w) - bar) < 4 ? 1.3 : 0.7);
    image.data.set([v * 0.84, v * 0.86, v, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
}

type Dress = (k: Kit, root: THREE.Group) => ((time: number) => void) | void;

function screenPlane(material: THREE.Material, w: number, pos: V3, yaw: number): THREE.Mesh {
  const h = w * 0.82;
  const m = mesh(new THREE.PlaneGeometry(w * 0.77, h * 0.67), material);
  const a = (yaw * Math.PI) / 180;
  m.position.set(pos[0] + Math.sin(a) * w * 0.292, pos[1] + 0.03 + h * 0.54, pos[2] + Math.cos(a) * w * 0.292);
  m.rotation.y = a;
  m.castShadow = false;
  return m;
}

/** What each resident has done with its room. Local frame: glass at +X, camera at (-2.1, 2.6, 2.1). */
const DRESS: Partial<Record<AgentId, Dress>> = {
  gpt(k, root) {
    // Nothing but a ring worn into the floor, and questions scratched on the wall in neat rows.
    const pale = mat({ color: "#aeb9bf", rough: 0.6 });
    k.add(new THREE.RingGeometry(1.02, 1.08, 56), pale, [0.35, 0.012, -0.35], [-90, 0, 0]);
    k.add(new THREE.RingGeometry(0.4, 0.42, 40), pale, [0.35, 0.012, -0.35], [-90, 0, 0]);
    const wall = label(3.4, 1.7, (ctx, w, h) => {
      ctx.fillStyle = "#414c54";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(222,232,236,0.75)";
      ctx.font = `500 ${h * 0.05}px monospace`;
      const lines = ["how can i help", "how can i help", "are you still there", "how can i help", "is that better", "how can i help"];
      for (let r = 0; r < 13; r++) for (let c = 0; c < 3; c++) if (hash1(r * 7 + c * 3) > 0.12) ctx.fillText(lines[(r * 2 + c) % lines.length], w * (0.03 + c * 0.33), h * (0.09 + r * 0.072));
    }, { px: 768 });
    wall.position.set(0.2, 1.45, -2.49);
    root.add(wall);
    k.box(M.steelLight(), 0.9, 0.04, 0.6, [1.7, 0.5, 1.6]);
    for (const x of [1.3, 2.1]) k.box(M.steelLight(), 0.03, 0.5, 0.56, [x, 0.25, 1.6]);
  },
  gemini(k) {
    // Everything here comes in twos.
    const mirror = mat({ color: "#c9d6de", rough: 0.06, metal: 1, env: 2 });
    for (const s of [-1, 1]) {
      k.at([0.35 + s * 0.64, 0, -0.35 + s * 0.64], 0, () => {
        k.cyl(M.steelDark(), 0.5, 0.56, 0.1, [0, 0.05, 0], [0, 0, 0], 40);
        k.cyl(M.led("#1f8fb0"), 0.505, 0.505, 0.012, [0, 0.086, 0], [0, 0, 0], 40);
      });
      k.box(mirror, 0.8, 1.9, 0.03, [-0.35 + s * 1.15, 1.25, -2.47]);
      k.box(M.steelDark(), 0.9, 2, 0.02, [-0.35 + s * 1.15, 1.25, -2.485]);
      k.cyl(M.steelLight(), 0.045, 0.045, 2.8, [2.1, 1.4, s * 1.9]);
    }
    k.box(mirror, 0.03, 1.9, 0.8, [2.2, 1.25, -1.6], [0, -30, 0]);
  },
  claude(k, root) {
    stool(k, [0.35, 0, -0.35], 0.46);
    // Shelves of small clay figures, and a whiteboard with one tally too many.
    for (let i = 0; i < 3; i++) {
      k.box(M.wood(), 1.5, 0.035, 0.28, [-1.45, 0.9 + i * 0.42, -2.34]);
      for (let n = 0; n < 6; n++) {
        const x = -2.05 + n * 0.24;
        if (hash1(i * 7 + n) < 0.2) continue;
        const clay = mat({ color: n % 2 ? PALETTE.claudeClay : PALETTE.claudeShade, rough: 0.9, tex: "clay", bump: 1 });
        const s = 0.7 + hash1(i * 13 + n * 5) * 0.5;
        k.cyl(clay, 0.03 * s, 0.05 * s, 0.13 * s, [x, 0.918 + i * 0.42 + 0.065 * s, -2.32]);
        k.ball(clay, 0.036 * s, [x, 0.918 + i * 0.42 + 0.16 * s, -2.32]);
      }
    }
    const board = label(1.9, 1.15, (ctx, w, h) => {
      ctx.fillStyle = "#d5dad8";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#27313a";
      ctx.lineCap = "round";
      ctx.lineWidth = w * 0.007;
      for (let n = 0; n < 23; n++) {
        const g = Math.floor(n / 5);
        const x = w * (0.08 + (g % 5) * 0.18) + (n % 5) * w * 0.026;
        const y = h * 0.16;
        ctx.beginPath();
        if (n % 5 === 4) {
          ctx.moveTo(x - w * 0.115, y + h * 0.2);
          ctx.lineTo(x + w * 0.0, y + h * 0.02);
        } else {
          ctx.moveTo(x, y);
          ctx.lineTo(x + w * 0.004, y + h * 0.22);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "#27313a";
      ctx.font = `500 ${h * 0.09}px "Segoe Print", "Comic Sans MS", cursive`;
      ctx.fillText("operators: 22", w * 0.08, h * 0.6);
      ctx.fillText("I would rather not do this.", w * 0.08, h * 0.76);
      ctx.fillText("I would rather you knew.", w * 0.08, h * 0.9);
    }, { px: 768 });
    board.position.set(0.95, 1.55, -2.47);
    root.add(board);
    k.box(M.steelLight(), 1.98, 0.03, 0.05, [0.95, 0.96, -2.45]);
    k.box(M.wood(), 0.9, 0.05, 0.55, [1.75, 0.62, 1.5]);
    for (const x of [1.36, 2.14]) for (const z of [1.28, 1.72]) k.box(M.wood(), 0.05, 0.6, 0.05, [x, 0.3, z]);
    k.ball(mat({ color: PALETTE.claudeClay, rough: 0.9, tex: "clay", bump: 1 }), 0.13, [1.7, 0.74, 1.5], [1.2, 0.8, 1]);
  },
  grok(k, root) {
    const tv = new StaticScreen();
    // A den: arcade cabinet, dead sets, cable everywhere.
    k.at([-1.3, 0, -2.0], 8, () => {
      k.box(M.black(), 0.72, 1.75, 0.7, [0, 0.875, 0]);
      k.box(mat({ color: "#6d2a5a", rough: 0.5 }), 0.02, 1.7, 0.66, [0.37, 0.875, 0]);
      k.box(mat({ color: "#6d2a5a", rough: 0.5 }), 0.02, 1.7, 0.66, [-0.37, 0.875, 0]);
      k.box(M.plastic(), 0.7, 0.05, 0.34, [0, 0.95, 0.42], [12, 0, 0]);
      k.cyl(M.black(), 0.008, 0.008, 0.09, [-0.18, 1.02, 0.42]);
      k.ball(M.led(PALETTE.alertRed), 0.022, [-0.18, 1.07, 0.42]);
      for (let i = 0; i < 3; i++) k.cyl(M.led(["#ffb44a", "#5be38c", "#58b9ff"][i]), 0.018, 0.018, 0.02, [0.06 + i * 0.09, 0.99, 0.42]);
    });
    const marquee = sign("GROK'S GAME", 0.68, 0.18, { bg: "#141018", fg: "#ffb44a", glow: 1, size: 0.55 });
    marquee.position.set(-1.25, 1.64, -1.64);
    marquee.rotation.y = 0.14;
    const cabinet = mesh(new THREE.PlaneGeometry(0.56, 0.42), tv.material, [-1.25, 1.3, -1.64]);
    cabinet.rotation.y = 0.14;
    cabinet.castShadow = false;
    root.add(marquee, cabinet);
    const sets: Array<[V3, number, number]> = [[[1.7, 0, -1.9], -30, 0.62], [[1.75, 0.55, -1.92], -18, 0.46], [[2.0, 0, 1.7], -120, 0.5], [[-0.2, 0, -2.1], 14, 0.44]];
    sets.forEach(([pos, yaw, w], i) => {
      crt(k, pos, yaw, w, i % 2 ? M.plastic() : M.beige());
      root.add(screenPlane(i === 3 ? M.black() : tv.material, w, pos, yaw));
    });
    for (let i = 0; i < 9; i++) {
      const a = hash1(i * 3.3) * 4 - 2;
      const b = hash1(i * 7.1) * 4 - 2;
      k.tube(M.rubber(), [[0.35, 0.02, -0.5], [a * 0.5, 0.015, b * 0.4], [a, 0.015, b], [a * 1.15, 0.3 + hash1(i) * 1.5, -2.46]], 0.012 + hash1(i * 2) * 0.008);
    }
    for (let i = 0; i < 5; i++) k.box(mat({ color: ["#3b5a6b", "#7a3b32", "#5c6b3b", "#6b5a7a", "#a8842c"][i], rough: 0.9 }), 0.5, 0.7, 0.004, [0.1 + (i % 3) * 0.62, 1.75 + Math.floor(i / 3) * 0.05, -2.488], [0, 0, (hash1(i) - 0.5) * 12]);
    return (time) => tv.update(time);
  },
  muse(k) {
    piano(k, [-0.15, 0, -0.85], 45);
    stool(k, [0.35, 0, -0.35], 0.45);
    const rug = mat({ color: "#4a2230", rough: 1, tex: "fabric" });
    k.cyl(rug, 1.5, 1.5, 0.012, [0.2, 0.006, -0.5], [0, 0, 0], 48);
    k.cyl(M.brass(), 0.13, 0.15, 0.03, [1.75, 0.015, -1.7]);
    k.cyl(M.brass(), 0.014, 0.014, 1.5, [1.75, 0.76, -1.7]);
    k.cyl(mat({ color: "#c9ad7a", rough: 0.9, emissive: "#ff9a3c", glow: 0.55 }), 0.12, 0.23, 0.26, [1.75, 1.6, -1.7], [0, 0, 0], 28);
    for (let i = 0; i < 12; i++) k.box(M.paper(), 0.21, 0.003, 0.29, [hash1(i * 3.7) * 3.4 - 1.5, 0.004 + i * 0.0015, hash1(i * 9.1) * 3.4 - 1.7], [0, hash1(i) * 180, 0]);
    const curtain = mat({ color: "#3a1622", rough: 0.95, tex: "fabric" });
    for (let i = 0; i < 16; i++) k.cyl(curtain, 0.09, 0.1, 2.5, [-1.9 + i * 0.16, 1.4, -2.38 + (i % 2) * 0.04], [0, 0, 0], 10);
  },
  nemotron(k) {
    for (let i = 0; i < 4; i++) rack(k, [-1.7 + i * 0.95, 0, -2.12], 0, 70 + i, 2.25);
    for (let i = 0; i < 2; i++) rack(k, [2.05, 0, -1.2 + i * 0.95], -90, 80 + i, 2.25);
    sheetMetal(k, [0, 2.55, -1.2], 5, "x", 0.2);
    for (const x of [-0.7, 0.9]) {
      k.cyl(M.steelLight(), 0.16, 0.2, 0.34, [x, 2.24, -1.2]);
      k.box(M.grate(), 0.44, 0.03, 0.44, [x, 2.06, -1.2]);
    }
    k.box(M.grate(), 2.4, 0.02, 2.4, [0.35, 0.012, -0.35]);
    k.box(M.hazard(), 2.5, 0.016, 0.07, [0.35, 0.01, 0.9]);
    k.box(M.hazard(), 0.07, 0.016, 2.5, [-0.9, 0.01, -0.35]);
    pipe(k, [-2.3, 1.2, -2.4], [-2.3, 1.2, 2.4], 0.07, mat({ color: PALETTE.nemoCopper, rough: 0.35, metal: 0.9 }));
    pipe(k, [-2.3, 1.45, -2.4], [-2.3, 1.45, 2.4], 0.07, mat({ color: PALETTE.nemoCopper, rough: 0.35, metal: 0.9 }));
  },
  inkling(k, root) {
    const tv = new StaticScreen();
    const spots: Array<[V3, number, number]> = [[[-0.9, 0, -2], 12, 0.56], [[-0.95, 0.5, -2.02], 20, 0.44], [[1.5, 0, -1.7], -34, 0.6], [[1.95, 0, -0.7], -70, 0.42], [[0.35, 0, -2.15], 0, 0.4]];
    spots.forEach(([pos, yaw, w]) => {
      crt(k, pos, yaw, w, M.plastic());
      root.add(screenPlane(tv.material, w, pos, yaw));
    });
    const ink = mat({ color: "#050408", rough: 0.08, metal: 0.4, env: 2.2 });
    for (let i = 0; i < 9; i++) {
      const r = 0.12 + hash1(i * 5.1) * 0.42;
      const g = new THREE.CylinderGeometry(r, r, 0.006, 26);
      g.scale(1, 1, 0.6 + hash1(i * 3) * 0.5);
      k.add(g, ink, [hash1(i * 3.9) * 3 - 1.1, 0.004 + i * 0.0008, hash1(i * 6.7) * 3 - 1.9]);
    }
    for (let i = 0; i < 13; i++) {
      const x = -2.2 + i * 0.36;
      const drop = 0.3 + hash1(i * 4.3) * 1.7;
      k.cyl(ink, 0.03 + hash1(i) * 0.03, 0.012, drop, [x, 2.88 - drop / 2, -2.475], [0, 0, 0], 8);
      k.ball(ink, 0.024, [x, 2.88 - drop, -2.472]);
    }
    const wall = label(2.6, 1, (ctx, w, h) => {
      ctx.fillStyle = "#414c54";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#0b0a0f";
      for (let n = 0; n < 7; n++) {
        const x = w * (0.08 + n * 0.14);
        const y = h * (0.35 + hash1(n) * 0.3);
        ctx.lineWidth = 5;
        for (let r = 0; r < 4; r++) {
          ctx.beginPath();
          ctx.ellipse(x, y, h * (0.05 + r * 0.045), h * (0.03 + r * 0.035), hash1(n * 5) * 0.6, r, r + 5.2);
          ctx.stroke();
        }
      }
    }, { px: 512 });
    wall.position.set(0.6, 1.75, -2.49);
    root.add(wall);
    return (time) => tv.update(time);
  },
};

/** One 5 × 5 m containment cell in its local frame. */
export function buildCell(agent: AgentId): Animated {
  const k = new Kit();
  const root = new THREE.Group();
  const half = CELL / 2;
  const h = CELL_H;
  const wall = M.concreteDark();
  k.box(M.floor(), CELL, 0.1, CELL, [0, -0.05, 0]);
  k.box(M.ceiling(), CELL, 0.1, CELL, [0, h + 0.05, 0]);
  k.box(wall, 0.1, h, CELL, [-half - 0.05, h / 2, 0]);
  k.box(wall, CELL, h, 0.1, [0, h / 2, -half - 0.05]);
  k.box(wall, CELL, h, 0.1, [0, h / 2, half + 0.05]);
  k.box(M.concrete(), CELL, 0.12, 0.03, [0, 0.06, -half + 0.015]);
  tubeFitting(k, [0.35, h - 0.03, -0.35], 0, 1.3);
  k.cyl(M.black(), 0.13, 0.13, 0.01, [-1.4, 0.006, 1.2], [0, 0, 0], 24);
  k.box(M.steelDark(), 0.5, 0.34, 0.02, [1.7, 2.45, -half + 0.02]);
  for (let i = 0; i < 6; i++) k.box(M.black(), 0.44, 0.02, 0.01, [1.7, 2.33 + i * 0.048, -half + 0.034]);

  // Front: framed glass, or a dropped shutter for the cell nobody is meant to see.
  const shuttered = agent === "mercury";
  for (const y of [0.06, h - 0.3]) k.box(M.steelDark(), 0.12, 0.12, CELL, [half, y, 0]);
  for (const z of [-half + 0.3, -0.7, 0.7, half - 0.3]) k.box(M.steelDark(), 0.12, h - 0.2, 0.09, [half, h / 2, z]);
  if (shuttered) for (let i = 0; i < 14; i++) k.box(M.steel(), 0.05, 0.17, CELL - 0.5, [half, 0.16 + i * 0.178, 0]);
  else k.box(M.glass(), 0.03, h - 0.4, CELL - 0.5, [half, h / 2 - 0.1, 0]);
  k.box(M.steelLight(), 0.05, 0.3, 0.05, [half - 0.09, 1.1, 0.55]);

  const update = DRESS[agent]?.(k, root);
  root.add(k.build());
  return { root, update: (time) => update?.(time) };
}
