import { PALETTE, drawGlow, drawSurfaceGrain, hash1 } from "../palette2d";
import type { RoomRenderState } from "./cellRoom";

/**
 * Spine (CAM 02) — Deep one-point perspective server corridor flanked by
 * numbered cabinets (07–16), overhead cable trays, blinking rack LEDs, and
 * damp reflective concrete floor.
 */
export function drawSpineBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: RoomRenderState,
): void {
  const vx = w * 0.5;
  const vy = h * 0.24;

  // Deep atmospheric darkness at the far end of the spine
  const bg = ctx.createRadialGradient(vx, vy, 12, vx, vy, w * 0.65);
  bg.addColorStop(0, "#1d2830");
  bg.addColorStop(0.35, "#11181e");
  bg.addColorStop(1, "#070a0d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Reflective concrete floor wedge
  const floor = ctx.createLinearGradient(0, vy, 0, h);
  floor.addColorStop(0, "#10161c");
  floor.addColorStop(0.45, "#25313a");
  floor.addColorStop(1, "#1a232a");
  ctx.fillStyle = floor;
  ctx.beginPath();
  ctx.moveTo(vx - 30, vy + 24);
  ctx.lineTo(vx + 30, vy + 24);
  ctx.lineTo(w * 0.72, h);
  ctx.lineTo(w * 0.28, h);
  ctx.closePath();
  ctx.fill();

  // Floor drainage grooves along both sides
  ctx.strokeStyle = "rgba(8, 12, 16, 0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(vx - 26, vy + 26);
  ctx.lineTo(w * 0.31, h);
  ctx.moveTo(vx + 26, vy + 26);
  ctx.lineTo(w * 0.69, h);
  ctx.stroke();

  // Overhead industrial cable trays & ribs converging to vanishing point
  ctx.save();
  ctx.strokeStyle = "rgba(65, 82, 94, 0.36)";
  ctx.lineWidth = 2;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(vx + i * 14, vy - 18);
    ctx.lineTo(vx + i * 145, 0);
    ctx.stroke();
  }
  for (let d = 1; d <= 7; d++) {
    const t = Math.pow(d / 7, 1.8);
    const y = (vy - 18) * (1 - t);
    const halfW = 45 + t * (w * 0.48);
    ctx.beginPath();
    ctx.moveTo(vx - halfW, y);
    ctx.lineTo(vx + halfW, y);
    ctx.stroke();
  }
  ctx.restore();

  // Left and right perspective server rack banks (cabinets 07..16)
  const depths = [0.16, 0.28, 0.44, 0.66, 0.94];
  const leftLabels = ["11", "10", "09", "08", "07"];
  const rightLabels = ["12", "13", "14", "15", "16"];

  for (let i = 0; i < depths.length - 1; i++) {
    const t0 = depths[i];
    const t1 = depths[i + 1];

    // Left rack face
    const lx0 = vx - 34 - t0 * (w * 0.26);
    const lx1 = vx - 34 - t1 * (w * 0.26);
    const lt0 = vy - 14 - t0 * (h * 0.08);
    const lt1 = vy - 14 - t1 * (h * 0.08);
    const lb0 = vy + 24 + t0 * (h * 0.78);
    const lb1 = vy + 24 + t1 * (h * 0.78);

    drawRackPanel(ctx, lx1, lt1, lx0, lt0, lx0, lb0, lx1, lb1, leftLabels[i], state.time, i + 1, -1);

    // Right rack face
    const rx0 = vx + 34 + t0 * (w * 0.26);
    const rx1 = vx + 34 + t1 * (w * 0.26);
    drawRackPanel(ctx, rx0, lt0, rx1, lt1, rx1, lb1, rx0, lb0, rightLabels[i], state.time, i + 11, 1);

    // Overhead wall sconce lamps above racks
    const lampAlpha = 0.65 + state.flicker * 0.35;
    const ly = lt1 - 14 * t1;
    drawGlow(ctx, lx1 - 10, ly, 26 * t1, `rgba(195, 228, 240, ${0.42 * lampAlpha})`);
    drawGlow(ctx, rx1 + 10, ly, 26 * t1, `rgba(195, 228, 240, ${0.42 * lampAlpha})`);
    ctx.fillStyle = `rgba(232, 246, 252, ${lampAlpha})`;
    ctx.fillRect(lx1 - 12, ly - 3, 7 * t1 + 2, 4);
    ctx.fillRect(rx1 + 5, ly - 3, 7 * t1 + 2, 4);
  }

  // Far corridor haze pool
  drawGlow(ctx, vx, vy + 36, 150, "rgba(160, 198, 212, 0.14)");
}

function drawRackPanel(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  code: string,
  time: number,
  seed: number,
  side: -1 | 1,
): void {
  ctx.save();
  ctx.fillStyle = "#10161c";
  ctx.strokeStyle = "#24303a";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rack code stencil near top
  const cx = (x0 + x1) * 0.5;
  const cy = (y0 + y1) * 0.5 + 16;
  ctx.fillStyle = "rgba(168, 190, 204, 0.42)";
  ctx.font = "600 12px monospace";
  ctx.textAlign = "center";
  ctx.fillText(code, cx, cy);

  // Blinking LED dots inside each cabinet bay
  for (let row = 0; row < 10; row++) {
    const f = (row + 1.5) / 12;
    const lx = (x0 + (x3 - x0) * f) * 0.45 + (x1 + (x2 - x1) * f) * 0.55;
    const ly = (y0 + (y3 - y0) * f) * 0.5 + (y1 + (y2 - y1) * f) * 0.5;
    const hVal = hash1(seed * 19 + row * 7);
    const on = Math.sin(time * (1.5 + hVal * 4.5) + row * 2 + seed) > -0.15;
    if (!on) continue;
    ctx.fillStyle = hVal > 0.8 ? PALETTE.alertRed : PALETTE.ledGreen;
    ctx.fillRect(lx + side * 2, ly, 2.8, 2.2);
  }
  ctx.restore();
}

/** Pass 2: Closest foreground cabinet silhouettes, low haze, and surface grain. */
export function drawSpineForeground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  _state: RoomRenderState,
): void {
  ctx.save();
  // Dark foreground framing cabinets on extreme left/right so agents stand convincingly inside the aisle
  ctx.fillStyle = "#080c10";
  ctx.fillRect(0, h * 0.12, w * 0.16, h * 0.88);
  ctx.fillRect(w * 0.84, h * 0.12, w * 0.16, h * 0.88);

  // Stencil numbers 07 & 16 on foreground framing racks
  ctx.fillStyle = "rgba(150, 174, 188, 0.34)";
  ctx.font = "700 16px monospace";
  ctx.fillText("07", w * 0.08, h * 0.25);
  ctx.fillText("16", w * 0.89, h * 0.25);

  // Subtle floor rim glow + dark perimeter vignette
  drawGlow(ctx, w * 0.5, h * 0.5, w * 0.56, "rgba(0,0,0,0)", "rgba(3, 6, 9, 0.65)");
  drawSurfaceGrain(ctx, w, h, 0.2);
  ctx.restore();
}
