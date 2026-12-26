import type { CellId } from "../../sim/types";
import {
  PALETTE,
  drawGlow,
  drawLightCone,
  drawSurfaceGrain,
  hash1,
  roundRect,
} from "../palette2d";

export interface RoomRenderState {
  time: number;
  flicker: number;
}

/** Shared server rack with animated telemetry LEDs and sweeping floor cables. */
function drawServerRack(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, time: number, seed: number): void {
  // Trailing cable bundle behind left edge
  ctx.save();
  ctx.strokeStyle = "#111519";
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 9; i++) {
    const cy = y + 18 + i * (h * 0.09);
    ctx.beginPath();
    ctx.moveTo(x + 4, cy);
    ctx.bezierCurveTo(x - 28 - (i % 3) * 10, cy - 12, x - 34, cy + 28, x - 24 - (i % 4) * 5, y + h - 4);
    ctx.stroke();
  }

  // Cabinet hull
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, "#232a30");
  grad.addColorStop(0.6, "#161b20");
  grad.addColorStop(1, "#0d1014");
  ctx.fillStyle = grad;
  ctx.strokeStyle = "#080b0e";
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.stroke();

  // Recessed front mesh panel
  ctx.fillStyle = "#0b0f13";
  ctx.fillRect(x + 9, y + 10, w - 18, h - 20);

  // Blinking green/amber server LEDs
  const rows = 16;
  for (let r = 0; r < rows; r++) {
    const ry = y + 18 + r * ((h - 36) / rows);
    ctx.fillStyle = "rgba(38, 48, 56, 0.45)";
    ctx.fillRect(x + 12, ry, w - 24, 3);
    for (let c = 0; c < 6; c++) {
      const hVal = hash1(seed * 31 + r * 7 + c * 13);
      if (hVal < 0.42) continue;
      const on = Math.sin(time * (1.8 + hVal * 5) + r * 1.7 + c) > -0.25;
      if (!on) continue;
      const isAmber = hVal > 0.88;
      ctx.fillStyle = isAmber ? PALETTE.ledAmber : PALETTE.ledGreen;
      ctx.fillRect(x + 16 + c * ((w - 36) / 6), ry + 0.5, 3.2, 2.2);
    }
  }
  ctx.restore();
}

function drawClaudeProps(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Tally-marked whiteboard mounted on back wall
  const bx = w * 0.43;
  const by = h * 0.25;
  const bw = w * 0.13;
  const bh = h * 0.16;
  ctx.save();
  ctx.fillStyle = "#c9ced0";
  ctx.strokeStyle = "#3a424a";
  ctx.lineWidth = 4;
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeRect(bx, by, bw, bh);

  // Neatly grouped tally marks (five-bar gates)
  ctx.strokeStyle = "#22272c";
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 3; row++) {
    for (let grp = 0; grp < 4; grp++) {
      const gx = bx + 12 + grp * 26;
      const gy = by + 16 + row * 22;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.moveTo(gx + k * 4, gy);
        ctx.lineTo(gx + k * 4, gy + 12);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(gx - 2, gy + 10);
      ctx.lineTo(gx + 15, gy + 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGrokBackProps(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Wooden lab desk + swivel chair + crumpled paper balls on floor
  ctx.save();
  const dx = w * 0.43;
  const dy = h * 0.57;
  const dw = w * 0.26;

  // Desk top
  ctx.fillStyle = "#5b4839";
  ctx.strokeStyle = "#1c1510";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(dx, dy);
  ctx.lineTo(dx + dw, dy + 8);
  ctx.lineTo(dx + dw - 18, dy + 42);
  ctx.lineTo(dx - 24, dy + 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Desk side drawers & legs
  ctx.fillStyle = "#3c2f25";
  ctx.fillRect(dx + dw - 76, dy + 36, 56, 86);
  ctx.strokeRect(dx + dw - 76, dy + 36, 56, 86);
  ctx.fillRect(dx - 16, dy + 32, 10, 92);

  // Keyboard & mouse on desk
  ctx.fillStyle = "#1b2025";
  ctx.fillRect(dx + 68, dy + 14, 72, 10);
  ctx.beginPath();
  ctx.ellipse(dx + 154, dy + 19, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crumpled paper balls scattered on concrete floor
  for (let i = 0; i < 12; i++) {
    const px = w * (0.35 + hash1(i * 11 + 3) * 0.34);
    const py = h * (0.71 + hash1(i * 17 + 5) * 0.19);
    const r = 6 + hash1(i * 23) * 5;
    ctx.fillStyle = "#c8cdce";
    ctx.strokeStyle = "#4d5459";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px - r, py);
    ctx.lineTo(px - r * 0.3, py - r * 0.85);
    ctx.lineTo(px + r * 0.7, py - r * 0.5);
    ctx.lineTo(px + r, py + r * 0.4);
    ctx.lineTo(px, py + r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawMuseBackProps(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Upright wooden piano + wooden bench positioned cleanly inside the lit containment glass
  ctx.save();
  const px = w * 0.44;
  const py = h * 0.45;
  const pw = w * 0.175;
  const ph = h * 0.3;

  // Piano cabinet body
  const wood = ctx.createLinearGradient(px, py, px + pw, py + ph);
  wood.addColorStop(0, PALETTE.museWoodLight);
  wood.addColorStop(0.55, PALETTE.museWood);
  wood.addColorStop(1, "#26180f");
  ctx.fillStyle = wood;
  ctx.strokeStyle = "#160d08";
  ctx.lineWidth = 2.2;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeRect(px, py, pw, ph);

  // Keybed shelf + ivory/ebony keys
  const ky = py + ph * 0.52;
  ctx.fillStyle = "#e8e0cf";
  ctx.fillRect(px - 8, ky, pw + 10, 13);
  ctx.strokeRect(px - 8, ky, pw + 10, 13);
  ctx.fillStyle = "#1a1614";
  for (let i = 0; i < 16; i++) {
    if (i % 7 === 2 || i % 7 === 6) continue;
    ctx.fillRect(px - 2 + i * 10.2, ky, 5.2, 8);
  }

  // Brass pedals
  ctx.fillStyle = "#9b7e49";
  for (let i = 0; i < 3; i++) ctx.fillRect(px + pw * 0.42 + i * 11, py + ph - 10, 6, 8);

  // Wooden bench behind Muse
  const bx = w * 0.34;
  const by = h * 0.67;
  ctx.fillStyle = "#4e3625";
  ctx.fillRect(bx, by, 118, 16);
  ctx.strokeRect(bx, by, 118, 16);
  ctx.fillRect(bx + 10, by + 16, 10, 56);
  ctx.fillRect(bx + 96, by + 16, 10, 56);
  ctx.restore();
}

function drawNemotronBackProps(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Heavy floor grating beneath Nemotron
  ctx.save();
  const gx = w * 0.36;
  const gy = h * 0.72;
  const gw = w * 0.34;
  const gh = h * 0.2;
  ctx.fillStyle = "#111815";
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = "#2b3831";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 14; i++) {
    const x = gx + (i / 14) * gw;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x - 14, gy + gh);
    ctx.stroke();
  }
  ctx.restore();
}

function drawInklingCrts(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, layer: "back" | "front"): void {
  const crts: Array<{ x: number; y: number; s: number; layer: "back" | "front" }> = [
    { x: w * 0.23, y: h * 0.68, s: 0.72, layer: "back" },
    { x: w * 0.31, y: h * 0.61, s: 0.64, layer: "back" },
    { x: w * 0.56, y: h * 0.56, s: 0.58, layer: "back" },
    { x: w * 0.73, y: h * 0.62, s: 0.74, layer: "back" },
    { x: w * 0.24, y: h * 0.79, s: 0.88, layer: "front" },
    { x: w * 0.41, y: h * 0.85, s: 0.86, layer: "front" },
    { x: w * 0.66, y: h * 0.82, s: 0.92, layer: "front" },
    { x: w * 0.72, y: h * 0.73, s: 0.72, layer: "front" },
  ];

  ctx.save();
  for (let idx = 0; idx < crts.length; idx++) {
    const c = crts[idx];
    if (c.layer !== layer) continue;
    const cw = 82 * c.s;
    const ch = 64 * c.s;
    const x = c.x - cw * 0.5;
    const y = c.y - ch * 0.5;

    ctx.fillStyle = "#3a3842";
    ctx.strokeStyle = "#110f16";
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, cw, ch, 4);
    ctx.fill();
    ctx.stroke();

    // Animated static screen
    const sx = x + 6;
    const sy = y + 6;
    const sw = cw - 12;
    const sh = ch - 14;
    ctx.fillStyle = "#8a8999";
    ctx.fillRect(sx, sy, sw, sh);
    const tick = Math.floor(time * 18 + idx * 5);
    for (let n = 0; n < 24; n++) {
      const rx = sx + hash1(tick * 13 + n * 3.7) * (sw - 4);
      const ry = sy + hash1(tick * 17 + n * 5.3) * (sh - 2);
      ctx.fillStyle = n % 2 === 0 ? "rgba(255,255,255,0.65)" : "rgba(25,20,38,0.55)";
      ctx.fillRect(rx, ry, 5, 2.5);
    }
  }
  ctx.restore();
}

/** Pass 1: Containment cell room architecture & back-layer props (drawn behind animatronic sprites). */
export function drawCellBackdrop(
  ctx: CanvasRenderingContext2D,
  cell: CellId,
  w: number,
  h: number,
  state: RoomRenderState,
): void {
  const isWarm = cell === "cell_muse";
  const isGreen = cell === "cell_nemotron";
  const isViolet = cell === "cell_inkling";

  // Room tint & base concrete gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, isViolet ? "#1b1626" : isGreen ? "#13211b" : isWarm ? "#261f18" : "#182128");
  bg.addColorStop(0.55, isViolet ? "#241d30" : isGreen ? "#192a23" : isWarm ? "#342a20" : "#253039");
  bg.addColorStop(1, "#12171b");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Back containment wall trapezoid (slight CCTV corner perspective)
  const backL = w * 0.36;
  const backR = w * 0.8;
  const backT = h * 0.14;
  const backB = h * 0.62;

  const wallGrad = ctx.createLinearGradient(backL, backT, backL, backB);
  wallGrad.addColorStop(0, isWarm ? "#574a3c" : isGreen ? "#31463c" : isViolet ? "#443a52" : "#4b5760");
  wallGrad.addColorStop(1, isWarm ? "#3a3127" : isGreen ? "#21312a" : isViolet ? "#2c2536" : "#343e46");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(backL, backT, backR - backL, backB - backT);

  // Subtle vertical architectural wall seams
  ctx.strokeStyle = "rgba(12, 16, 20, 0.32)";
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    const sx = backL + ((backR - backL) * i) / 4;
    ctx.beginPath();
    ctx.moveTo(sx, backT);
    ctx.lineTo(sx, backB);
    ctx.stroke();
  }

  // Ceiling tile grid
  ctx.fillStyle = isWarm ? "#2d251d" : "#1f2830";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(backR, backT);
  ctx.lineTo(backL, backT);
  ctx.closePath();
  ctx.fill();

  // Overhead fluorescent diffuser panels
  const lampAlpha = 0.78 + state.flicker * 0.22;
  ctx.save();
  ctx.fillStyle = isWarm
    ? `rgba(255, 224, 170, ${lampAlpha})`
    : isGreen
      ? `rgba(202, 245, 220, ${lampAlpha})`
      : isViolet
        ? `rgba(225, 206, 255, ${lampAlpha})`
        : `rgba(226, 242, 248, ${lampAlpha})`;
  ctx.beginPath();
  ctx.moveTo(w * 0.42, 0);
  ctx.lineTo(w * 0.59, 0);
  ctx.lineTo(w * 0.56, h * 0.08);
  ctx.lineTo(w * 0.41, h * 0.08);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w * 0.55, h * 0.1);
  ctx.lineTo(w * 0.68, h * 0.1);
  ctx.lineTo(w * 0.66, h * 0.13);
  ctx.lineTo(w * 0.54, h * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Smooth concrete floor trapezoid
  const floorGrad = ctx.createLinearGradient(0, backB, 0, h);
  floorGrad.addColorStop(0, isWarm ? "#3a3228" : isGreen ? "#223029" : isViolet ? "#282232" : "#343e45");
  floorGrad.addColorStop(1, "#181f24");
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(backL, backB);
  ctx.lineTo(backR, backB);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Floor baseboard trim
  ctx.fillStyle = "#161b20";
  ctx.fillRect(backL, backB - 8, backR - backL, 9);

  // Left & right glass wall reflections (corridor glimpse outside)
  ctx.fillStyle = "rgba(10, 14, 18, 0.58)";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(backL, backT);
  ctx.lineTo(backL, backB);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(backR, backT);
  ctx.lineTo(backR, backB);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Volumetric ceiling light wash
  drawLightCone(
    ctx,
    w * 0.51,
    h * 0.07,
    w * 0.09,
    h * 0.92,
    w * 0.34,
    isWarm
      ? `rgba(248, 198, 124, ${0.22 * lampAlpha})`
      : isGreen
        ? `rgba(116, 226, 166, ${0.14 * lampAlpha})`
        : isViolet
          ? `rgba(182, 130, 255, ${0.16 * lampAlpha})`
          : `rgba(182, 220, 236, ${0.16 * lampAlpha})`,
  );

  // Standard server rack on right wall (all cells except Grok and Nemotron)
  if (cell !== "cell_grok" && cell !== "cell_nemotron") {
    drawServerRack(ctx, w * 0.62, h * 0.22, w * 0.125, h * 0.45, state.time, cell.length);
  }

  // Per-cell back props
  if (cell === "cell_claude") drawClaudeProps(ctx, w, h);
  if (cell === "cell_grok") drawGrokBackProps(ctx, w, h);
  if (cell === "cell_muse") drawMuseBackProps(ctx, w, h);
  if (cell === "cell_nemotron") drawNemotronBackProps(ctx, w, h);
  if (cell === "cell_inkling") drawInklingCrts(ctx, w, h, state.time, "back");
}

/** Pass 2: Foreground glass mullions, Grok scribbles, Inkling foreground CRTs, and natural grain. */
export function drawCellForeground(
  ctx: CanvasRenderingContext2D,
  cell: CellId,
  w: number,
  h: number,
  state: RoomRenderState,
): void {
  if (cell === "cell_inkling") {
    drawInklingCrts(ctx, w, h, state.time, "front");
  }

  // Heavy black steel containment glass mullions on left & right edges
  ctx.save();
  ctx.strokeStyle = "#0b0f13";
  ctx.lineWidth = 10;
  const leftPosts = [w * 0.09, w * 0.25, w * 0.36];
  for (const x of leftPosts) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (x < w * 0.2 ? 12 : 4), h);
    ctx.stroke();
  }
  const rightPosts = [w * 0.8, w * 0.91];
  for (const x of rightPosts) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 6, h);
    ctx.stroke();
  }

  // Subtle diagonal glass specular streaks
  ctx.fillStyle = PALETTE.glassTint;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, 0);
  ctx.lineTo(w * 0.19, 0);
  ctx.lineTo(w * 0.06, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Grok's manic charcoal scribbles scratched across the left glass pane
  if (cell === "cell_grok") {
    ctx.strokeStyle = "rgba(12, 14, 18, 0.72)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const sx = w * (0.07 + hash1(i * 11) * 0.24);
      const sy = h * (0.14 + hash1(i * 19) * 0.65);
      const ex = sx + (hash1(i * 29) - 0.5) * 140;
      const ey = sy + (hash1(i * 37) - 0.5) * 160;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx + ex) * 0.5 + 22, (sy + ey) * 0.5 - 24, ex, ey);
      ctx.stroke();
    }
  }

  // Condensation streaks on Nemotron's cooled cell glass
  if (cell === "cell_nemotron") {
    ctx.fillStyle = "rgba(170, 220, 195, 0.14)";
    for (let i = 0; i < 45; i++) {
      const dx = w * (0.05 + hash1(i * 7 + 1) * 0.28);
      const dy = h * (0.1 + hash1(i * 13 + 2) * 0.75);
      ctx.fillRect(dx, dy, 2, 5 + hash1(i * 3) * 9);
    }
  }

  // Subtle ambient vignette + painterly surface grain
  drawGlow(ctx, w * 0.5, h * 0.5, w * 0.55, "rgba(0,0,0,0)", "rgba(4, 7, 10, 0.55)");
  drawSurfaceGrain(ctx, w, h, 0.18);
  ctx.restore();
}
