import {
  PALETTE,
  drawGlow,
  drawHazardStripes,
  drawLightCone,
  drawSurfaceGrain,
} from "../palette2d";
import type { RoomRenderState } from "./cellRoom";

/**
 * Airlock (CAM 01) — Heavy steel containment chamber right outside the office.
 * Industrial hazard stripes, grated metal deck, twin side bulkheads, rear
 * office viewing window, and a pulsing crimson warning cage lamp.
 */
export function drawAirlockBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: RoomRenderState,
  occupied = false,
): void {
  // Base steel chamber darkness
  ctx.fillStyle = "#0e1316";
  ctx.fillRect(0, 0, w, h);

  const backL = w * 0.31;
  const backR = w * 0.69;
  const backT = h * 0.16;
  const backB = h * 0.62;

  // Back bulkhead steel wall
  const backGrad = ctx.createLinearGradient(0, backT, 0, backB);
  backGrad.addColorStop(0, "#242c30");
  backGrad.addColorStop(1, "#161c1f");
  ctx.fillStyle = backGrad;
  ctx.fillRect(backL, backT, backR - backL, backB - backT);

  // Side walls converging toward back bulkhead
  const leftGrad = ctx.createLinearGradient(0, 0, backL, 0);
  leftGrad.addColorStop(0, "#293236");
  leftGrad.addColorStop(1, "#151b1e");
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(backL, backT);
  ctx.lineTo(backL, backB);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  const rightGrad = ctx.createLinearGradient(w, 0, backR, 0);
  rightGrad.addColorStop(0, "#293236");
  rightGrad.addColorStop(1, "#151b1e");
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(w, 0);
  ctx.lineTo(backR, backT);
  ctx.lineTo(backR, backB);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Ceiling steel plate
  ctx.fillStyle = "#181f23";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(backR, backT);
  ctx.lineTo(backL, backT);
  ctx.closePath();
  ctx.fill();

  // Rear office bulkhead doorway & glass slit
  const doorW = (backR - backL) * 0.56;
  const doorX = w * 0.5 - doorW * 0.5;
  const doorY = backT + 14;
  const doorH = backB - backT - 14;
  ctx.fillStyle = "#12171a";
  ctx.strokeStyle = "#364147";
  ctx.lineWidth = 4;
  ctx.fillRect(doorX, doorY, doorW, doorH);
  ctx.strokeRect(doorX, doorY, doorW, doorH);

  // Dim window looking into Monitoring Station 4 office
  ctx.fillStyle = "#1e272a";
  ctx.fillRect(doorX + 20, doorY + 20, doorW - 40, doorH * 0.42);
  ctx.strokeStyle = "#0a0e10";
  ctx.lineWidth = 2;
  ctx.strokeRect(doorX + 20, doorY + 20, doorW - 40, doorH * 0.42);

  // Side steel doors & hazard bands
  ctx.save();
  // Left bulkhead door
  ctx.fillStyle = "#1b2327";
  ctx.strokeStyle = "#0c1012";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w * 0.05, h * 0.25);
  ctx.lineTo(w * 0.27, h * 0.29);
  ctx.lineTo(w * 0.27, h * 0.72);
  ctx.lineTo(w * 0.09, h * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right bulkhead door
  ctx.beginPath();
  ctx.moveTo(w * 0.95, h * 0.25);
  ctx.lineTo(w * 0.73, h * 0.29);
  ctx.lineTo(w * 0.73, h * 0.72);
  ctx.lineTo(w * 0.91, h * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hazard warning strips on left, right, and rear walls
  drawHazardStripes(ctx, w * 0.04, h * 0.19, w * 0.24, 16, 12);
  drawHazardStripes(ctx, w * 0.72, h * 0.19, w * 0.24, 16, 12);
  drawHazardStripes(ctx, backL + 6, backT + 84, (backR - backL) * 0.2, 12, 9);
  drawHazardStripes(ctx, backR - (backR - backL) * 0.2 - 6, backT + 84, (backR - backL) * 0.2, 12, 9);
  ctx.restore();

  // Industrial metal floor grating
  ctx.save();
  ctx.fillStyle = "#0f1417";
  ctx.beginPath();
  ctx.moveTo(backL, backB);
  ctx.lineTo(backR, backB);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#263035";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 14; i++) {
    const f = i / 14;
    const tx = backL + (backR - backL) * f;
    const bx = w * f;
    ctx.beginPath();
    ctx.moveTo(tx, backB);
    ctx.lineTo(bx, h);
    ctx.stroke();
  }
  for (let r = 1; r <= 9; r++) {
    const t = Math.pow(r / 9, 1.35);
    const y = backB + (h - backB) * t;
    ctx.beginPath();
    ctx.moveTo(backL * (1 - t), y);
    ctx.lineTo(backR + (w - backR) * t, y);
    ctx.stroke();
  }
  ctx.restore();

  // Center overhead caged bulkhead lamp
  const lampAlpha = 0.76 + state.flicker * 0.24;
  drawLightCone(ctx, w * 0.5, h * 0.12, 34, h * 0.96, w * 0.34, `rgba(210, 232, 236, ${0.24 * lampAlpha})`);
  drawGlow(ctx, w * 0.5, h * 0.1, 68, `rgba(230, 245, 248, ${0.42 * lampAlpha})`);
  ctx.fillStyle = "#eff8fa";
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.1, 24, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Red warning beacon cage to the left of the overhead lamp (pulses intensely when occupied)
  const alarmPulse = occupied ? 0.55 + 0.45 * Math.sin(state.time * 5.2) : 0.18;
  drawGlow(ctx, w * 0.4, h * 0.09, occupied ? 120 : 48, `rgba(235, 52, 40, ${0.42 * alarmPulse})`);
  ctx.fillStyle = occupied ? PALETTE.alertRed : "#5d201c";
  ctx.beginPath();
  ctx.arc(w * 0.4, h * 0.09, 12, 0, Math.PI * 2);
  ctx.fill();
}

/** Pass 2: Red warning rim-wash, deep doorway shadows, and surface grain. */
export function drawAirlockForeground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: RoomRenderState,
  occupied = false,
): void {
  ctx.save();
  if (occupied) {
    const pulse = 0.45 + 0.55 * Math.sin(state.time * 5.2);
    drawGlow(ctx, w * 0.4, h * 0.16, w * 0.45, `rgba(230, 48, 36, ${0.14 * pulse})`);
  }
  drawGlow(ctx, w * 0.5, h * 0.5, w * 0.54, "rgba(0,0,0,0)", "rgba(3, 5, 7, 0.72)");
  drawSurfaceGrain(ctx, w, h, 0.22);
  ctx.restore();
}
