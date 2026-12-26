import { PALETTE, clamp, drawContactShadow, drawGlow, hash1, roundRect } from "../../palette2d";
import { ALL_SPRITE_POSES, breathCycle, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * Nemotron — Hulking dark-olive industrial mech with a copper chest heatsink
 * grille, green telemetry LEDs, and heavy floor power umbilical cables.
 *
 * Poses:
 * - cell: Heavy anchored idling stance with pulsing copper heatsink and green LEDs (`alt`: chest vents flare warm).
 * - spine: Massive frame hunched down the server corridor, shoulders nearly scraping both rack rows.
 * - airlock: Towering cropped close-up filling the airlock camera with rising heat glow and warning LEDs.
 * - jumpscare: Industrial armored chest and flaring copper grille surging into the lens.
 */
function drawArmorBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 6,
): void {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, "#3b4b41");
  grad.addColorStop(0.5, PALETTE.nemoOlive);
  grad.addColorStop(1, PALETTE.nemoDark);

  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(7, 11, 9, 0.88)";
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Subtle top bevel highlight
  ctx.strokeStyle = "rgba(150, 185, 162, 0.16)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + r, y + 2);
  ctx.lineTo(x + w - r, y + 2);
  ctx.stroke();
  ctx.restore();
}

function drawHeatsinkGrille(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  heatPulse: number,
): void {
  ctx.save();
  roundRect(ctx, x, y, w, h, 4);
  ctx.fillStyle = "#14100d";
  ctx.fill();
  ctx.strokeStyle = "#0a0d0b";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Warm internal glow behind fins
  if (heatPulse > 0.1) {
    drawGlow(ctx, x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.72, `rgba(220, 120, 52, ${0.32 * heatPulse})`);
  }

  // Vertical copper heatsink fins
  const finCount = Math.max(6, Math.floor(w / 5.5));
  const step = (w - 8) / finCount;
  for (let i = 0; i < finCount; i++) {
    const fx = x + 4 + i * step;
    const grad = ctx.createLinearGradient(fx, y, fx, y + h);
    grad.addColorStop(0, PALETTE.nemoCopperLight);
    grad.addColorStop(0.55, PALETTE.nemoCopper);
    grad.addColorStop(1, "#4e2d18");
    ctx.fillStyle = grad;
    ctx.fillRect(fx, y + 3, Math.max(2, step * 0.56), h - 6);
  }
  ctx.restore();
}

function drawLedCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cols: number,
  rows: number,
  time: number,
  seed: number,
  color: string = PALETTE.nemoLed,
): void {
  ctx.save();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const blink = Math.sin(time * (2 + hash1(seed + r * 7 + c * 13) * 4) + r + c) > -0.2;
      ctx.fillStyle = blink ? color : "rgba(35, 65, 45, 0.35)";
      if (blink) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 6;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillRect(x + c * 5, y + r * 4.5, 3, 2.5);
    }
  }
  ctx.restore();
}

function drawMechBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  hunch: number,
  time: number,
  heatPulse: number,
  cables: boolean,
): void {
  const piston = breathCycle(time, 0.75, 0.6) * 2.2;

  if (cables) {
    // Heavy hanging umbilical hoses down to floor grate
    ctx.save();
    ctx.strokeStyle = "#0e1310";
    ctx.lineWidth = 4.2;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + side * (42 + i * 8), baseY - 82);
        ctx.bezierCurveTo(
          cx + side * (62 + i * 10),
          baseY - 40,
          cx + side * (56 + i * 14),
          baseY - 8,
          cx + side * (78 + i * 16),
          baseY + 4,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Heavy articulated legs & stomping boots
  drawArmorBlock(ctx, cx - 44, baseY - 82, 34, 42, 6);
  drawArmorBlock(ctx, cx + 10, baseY - 82, 34, 42, 6);
  drawArmorBlock(ctx, cx - 48, baseY - 42, 38, 42, 7);
  drawArmorBlock(ctx, cx + 10, baseY - 42, 38, 42, 7);

  // Pelvis chassis
  drawArmorBlock(ctx, cx - 36, baseY - 106 + piston * 0.4, 72, 28, 6);

  // Massive torso hull
  const ty = baseY - 208 + piston + hunch * 10;
  drawArmorBlock(ctx, cx - 56, ty, 112, 106, 12);

  // Central copper chest heatsink grille
  drawHeatsinkGrille(ctx, cx - 28, ty + 10, 56, 48, heatPulse);
  drawLedCluster(ctx, cx - 46, ty + 64, 3, 2, time, 1);
  drawLedCluster(ctx, cx + 32, ty + 64, 3, 2, time, 9);

  // Huge pauldrons & armored forearms
  for (const side of [-1, 1]) {
    const sx = side < 0 ? cx - 94 : cx + 54;
    drawArmorBlock(ctx, sx, ty + 6, 40, 46, 9);
    // Forearm with side heatsink and glowing green telemetry strip
    const fx = side < 0 ? cx - 98 : cx + 58;
    drawArmorBlock(ctx, fx, ty + 50, 38, 66, 8);
    drawHeatsinkGrille(ctx, fx + 8, ty + 60, 22, 24, heatPulse * 0.7);
    drawLedCluster(ctx, fx + 10, ty + 90, 4, 2, time, side > 0 ? 15 : 3);
    // Heavy mechanical claw hand
    drawArmorBlock(ctx, fx + 4, ty + 114, 30, 24, 5);
  }
}

function drawCellPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const alt = state.variant === "alt";
  const heatPulse = alt ? 0.95 : 0.45 + 0.25 * Math.sin(state.time * 1.4);
  drawContactShadow(ctx, 0, 4, 78, 16, 0.65);
  drawGlow(ctx, 0, -145, 110, `rgba(82, 240, 134, ${alt ? 0.14 : 0.08})`);
  drawMechBody(ctx, 0, 0, alt ? 0.35 : 0, state.time, heatPulse, true);
}

function drawSpinePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Hulking crouched advance filling the narrow server corridor
  const alt = state.variant === "alt";
  const twitch = twitchImpulse(state.time, 52, 4.1, 0.5);
  const heatPulse = 0.75 + 0.25 * Math.sin(state.time * 2.4);

  drawContactShadow(ctx, 0, 5, 86, 18, 0.72);
  drawGlow(ctx, 0, -130, 130, "rgba(82, 240, 134, 0.14)");

  ctx.save();
  ctx.translate(twitch * 3, 0);
  ctx.scale(1.06, 0.96);
  drawMechBody(ctx, 0, 0, alt ? 0.85 : 0.55, state.time, heatPulse, false);
  ctx.restore();
}

function drawAirlockPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Towering cropped close-up: massive upper chest & copper heatsink filling the camera frame
  const piston = breathCycle(state.time, 1.1, 1.4) * 3.5;
  const twitch = twitchImpulse(state.time, 53, 2.9, 0.58);
  const alt = state.variant === "alt";
  const heatPulse = 0.85 + 0.3 * Math.sin(state.time * 3.8);

  drawGlow(ctx, 0, -135, 165, `rgba(220, 120, 52, ${0.24 * heatPulse})`);
  drawGlow(ctx, -90, -70, 90, "rgba(82, 240, 134, 0.16)");

  ctx.save();
  ctx.translate(twitch * 4, piston);
  // Massive shoulders & chest filling the frame
  drawArmorBlock(ctx, -146, -210, 68, 130, 14);
  drawArmorBlock(ctx, 78, -210, 68, 130, 14);
  drawArmorBlock(ctx, -96, -228, 192, 238, 18);

  // Oversized glowing copper chest heatsink
  drawHeatsinkGrille(ctx, -56, -206, 112, 92, heatPulse);

  // Telemetry & warning LEDs (alt switches telemetry to crimson warning)
  drawLedCluster(ctx, -78, -94, 5, 3, state.time, 4, alt ? PALETTE.alertRed : PALETTE.nemoLed);
  drawLedCluster(ctx, 48, -94, 5, 3, state.time, 12, alt ? PALETTE.alertRed : PALETTE.nemoLed);

  // Heavy lower chest collar bolts
  ctx.fillStyle = "#56685d";
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 22, -40, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawJumpscarePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const p = clamp(state.scareProgress ?? 0.5, 0, 1);
  const lunge = 0.8 + Math.min(1, p * 3.0) * 0.58;
  const jx = Math.sin(state.time * 54) * 12;
  const jy = Math.cos(state.time * 48) * 10;

  ctx.save();
  ctx.scale(lunge, lunge);
  ctx.translate(jx, jy);
  drawGlow(ctx, 0, -60, 280, "rgba(230, 110, 40, 0.45)");
  drawArmorBlock(ctx, -140, -195, 280, 290, 22);
  drawHeatsinkGrille(ctx, -84, -166, 168, 128, 1.3);
  drawLedCluster(ctx, -112, -20, 6, 3, state.time, 7, PALETTE.alertRed);
  drawLedCluster(ctx, 74, -20, 6, 3, state.time, 11, PALETTE.alertRed);
  ctx.restore();
}

export const nemotronSprite: AgentSprite = {
  id: "nemotron",
  poses: ALL_SPRITE_POSES,
  draw(ctx: CanvasRenderingContext2D, anchor: SpriteAnchor, state: SpriteState): void {
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.scale((anchor.flip ?? 1) * anchor.scale, anchor.scale);
    switch (state.pose) {
      case "cell":
        drawCellPose(ctx, state);
        break;
      case "spine":
        drawSpinePose(ctx, state);
        break;
      case "airlock":
        drawAirlockPose(ctx, state);
        break;
      case "jumpscare":
        drawJumpscarePose(ctx, state);
        break;
    }
    ctx.restore();
  },
};
