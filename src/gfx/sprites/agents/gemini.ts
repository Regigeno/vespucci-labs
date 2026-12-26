import { PALETTE, clamp, drawContactShadow, drawGlow, drawLimb } from "../../palette2d";
import { ALL_SPRITE_POSES, breathCycle, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * Gemini — Twin-headed silver-chrome humanoid with dual glowing cyan visor
 * streaks and a translucent holographic silhouette aura.
 *
 * Poses:
 * - cell: Symmetrical poised stance with dual-aura shimmer and synchronized visor sweep.
 * - spine: Peeking out from behind a left-side server rack, one head looking down-hall, one staring at cam.
 * - airlock: Close-up with both heads canted in opposite angles and alternating cyan scanlines.
 * - jumpscare: Twin chrome heads lunging apart with flaring cyan lens streaks.
 */
function drawTwinHeads(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  leftTilt: number,
  rightTilt: number,
  time: number,
  spread = 11,
  alt = false,
  lit = true,
): void {
  const pulseL = 0.65 + 0.35 * Math.sin(time * 2.6);
  const pulseR = 0.65 + 0.35 * Math.sin(time * 2.6 + (alt ? Math.PI : 0.5));

  // Translucent shared outer halo
  ctx.save();
  ctx.strokeStyle = "rgba(145, 224, 255, 0.32)";
  ctx.fillStyle = PALETTE.geminiAura;
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.ellipse(cx - spread * scale, cy, 17 * scale, 22 * scale, leftTilt, 0, Math.PI * 2);
  ctx.ellipse(cx + spread * scale, cy, 17 * scale, 22 * scale, rightTilt, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const heads: Array<{ dx: number; tilt: number; pulse: number; side: number }> = [
    { dx: -spread * scale, tilt: leftTilt, pulse: pulseL, side: -1 },
    { dx: spread * scale, tilt: rightTilt, pulse: pulseR, side: 1 },
  ];

  for (const h of heads) {
    ctx.save();
    ctx.translate(cx + h.dx, cy);
    ctx.rotate(h.tilt);

    const grad = ctx.createRadialGradient(-4 * scale, -7 * scale, 2 * scale, 0, 0, 19 * scale);
    grad.addColorStop(0, "#e6f2f8");
    grad.addColorStop(0.55, PALETTE.geminiChrome);
    grad.addColorStop(1, PALETTE.geminiDeep);

    ctx.fillStyle = grad;
    ctx.strokeStyle = "rgba(10, 16, 22, 0.78)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13.5 * scale, 17.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (lit) {
      ctx.save();
      ctx.shadowColor = PALETTE.geminiCyan;
      ctx.shadowBlur = 14 * h.pulse * scale;
      ctx.strokeStyle = `rgba(140, 236, 255, ${clamp(0.7 + h.pulse * 0.3, 0, 1)})`;
      ctx.lineWidth = 3.2 * scale;
      ctx.beginPath();
      ctx.moveTo(-10 * scale, 2 * scale + h.side * 1.5 * scale);
      ctx.quadraticCurveTo(0, 4.5 * scale, 10 * scale, 2 * scale - h.side * 1.5 * scale);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = "rgba(40, 48, 54, 0.9)";
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.moveTo(-10 * scale, 2 * scale);
      ctx.lineTo(10 * scale, 2 * scale);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawChromeBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  shoulderY: number,
  hipY: number,
  shoulderW: number,
  waistW: number,
  hipW: number,
): void {
  const grad = ctx.createLinearGradient(cx - shoulderW, shoulderY, cx + shoulderW, hipY);
  grad.addColorStop(0, "#d7e6f0");
  grad.addColorStop(0.45, PALETTE.geminiChrome);
  grad.addColorStop(0.8, PALETTE.geminiShade);
  grad.addColorStop(1, PALETTE.geminiDeep);

  ctx.save();
  // Subtle holographic contour aura
  ctx.strokeStyle = "rgba(130, 218, 255, 0.25)";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - shoulderW - 2, shoulderY + 6);
  ctx.quadraticCurveTo(cx, shoulderY - 8, cx + shoulderW + 2, shoulderY + 6);
  ctx.lineTo(cx + waistW + 2, (shoulderY + hipY) * 0.56);
  ctx.lineTo(cx + hipW + 2, hipY);
  ctx.lineTo(cx - hipW - 2, hipY);
  ctx.lineTo(cx - waistW - 2, (shoulderY + hipY) * 0.56);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(10, 18, 24, 0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - shoulderW, shoulderY + 6);
  ctx.quadraticCurveTo(cx, shoulderY - 6, cx + shoulderW, shoulderY + 6);
  ctx.bezierCurveTo(cx + shoulderW * 0.85, shoulderY + 34, cx + waistW, hipY - 24, cx + hipW, hipY);
  ctx.quadraticCurveTo(cx, hipY + 12, cx - hipW, hipY);
  ctx.bezierCurveTo(cx - waistW, hipY - 24, cx - shoulderW * 0.85, shoulderY + 34, cx - shoulderW, shoulderY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Articulated chassis seams
  ctx.strokeStyle = "rgba(26, 38, 48, 0.45)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx, shoulderY + 8);
  ctx.lineTo(cx, hipY + 4);
  ctx.stroke();
  ctx.restore();
}

function drawCellPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const breath = breathCycle(state.time, 1.1, 1.8);
  const twitch = twitchImpulse(state.time, 11, 5.5, 0.45);
  const alt = state.variant === "alt";
  const shoulderY = -170 + breath * 1.8;
  const hipY = -98 + breath * 0.7;

  drawContactShadow(ctx, 0, 2, 38, 10, 0.48);
  if (!state.unlit) drawGlow(ctx, 0, -110, 95, "rgba(110, 210, 255, 0.16)");

  // Sleek articulated legs
  drawLimb(ctx, -13, hipY, -11, -46, 13.5, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, 13, hipY, 11, -46, 13.5, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, -11, -46, -8, -4, 10.5, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, 11, -46, 8, -4, 10.5, PALETTE.geminiChrome, PALETTE.geminiDeep);

  // Arms poised cleanly at sides
  drawLimb(ctx, -27, shoulderY + 10, -33, shoulderY + 52, 10.5, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, -33, shoulderY + 52, -31, hipY + 18, 9, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, 27, shoulderY + 10, 33, shoulderY + 52, 10.5, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, 33, shoulderY + 52, 31, hipY + 18, 9, PALETTE.geminiChrome, PALETTE.geminiDeep);

  drawChromeBody(ctx, 0, shoulderY, hipY, 27, 17, 23);

  // Twin necks
  drawLimb(ctx, -5, shoulderY - 12, -3, shoulderY + 4, 8, PALETTE.geminiShade, PALETTE.geminiDeep);
  drawLimb(ctx, 5, shoulderY - 12, 3, shoulderY + 4, 8, PALETTE.geminiShade, PALETTE.geminiDeep);

  const lTilt = (alt ? -0.26 : -0.1) + twitch * 0.18;
  const rTilt = (alt ? 0.26 : 0.1) - twitch * 0.12;
  drawTwinHeads(ctx, 0, shoulderY - 28, 1, lTilt, rTilt, state.time, alt ? 12.5 : 10.5, alt, !state.unlit);
}

function drawSpinePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Peeking sideways from behind a server rack on the left edge of the corridor
  const breath = breathCycle(state.time, 1.35, 0.7);
  const twitch = twitchImpulse(state.time, 12, 3.6, 0.55);
  const alt = state.variant === "alt";
  const leanX = alt ? -28 : -44;
  const shoulderY = -164 + breath * 2;
  const hipY = -94 + breath * 0.8;

  drawContactShadow(ctx, leanX - 6, 4, 36, 10, 0.58);
  drawGlow(ctx, leanX + 22, shoulderY - 26, 60, "rgba(110, 224, 255, 0.12)");

  // Partially obscured lower body leaning right into the aisle
  drawLimb(ctx, leanX - 6, hipY, leanX - 18, -42, 13.5, PALETTE.geminiShade, PALETTE.geminiDeep);
  drawLimb(ctx, leanX - 18, -42, leanX - 24, -4, 11, PALETTE.geminiShade, PALETTE.geminiDeep);
  drawLimb(ctx, leanX + 10, hipY, leanX + 4, -44, 14, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, leanX + 4, -44, leanX + 2, -3, 11, PALETTE.geminiChrome, PALETTE.geminiDeep);

  // Angled torso leaning out
  ctx.save();
  ctx.translate(leanX + 6, hipY);
  ctx.rotate(0.18);
  ctx.translate(-(leanX + 6), -hipY);
  drawChromeBody(ctx, leanX + 8, shoulderY, hipY, 26, 17, 22);
  // Hand gripping rack edge
  drawLimb(ctx, leanX - 16, shoulderY + 12, leanX - 42, shoulderY + 34, 10, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, leanX + 32, shoulderY + 14, leanX + 40, shoulderY + 56, 10, PALETTE.geminiShade, PALETTE.geminiDeep);
  drawTwinHeads(
    ctx,
    leanX + 14,
    shoulderY - 28,
    1.02,
    -0.06 + twitch * 0.2,
    0.26 - twitch * 0.16,
    state.time,
    11.5,
    true,
  );
  ctx.restore();
}

function drawAirlockPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const breath = breathCycle(state.time, 1.5, 2.8);
  const twitch = twitchImpulse(state.time, 13, 2.7, 0.65);
  const alt = state.variant === "alt";
  const shoulderY = -120 + breath * 3;
  const cx = alt ? 12 : 24;

  drawGlow(ctx, cx, shoulderY - 40, 105, "rgba(115, 225, 255, 0.18)");
  drawChromeBody(ctx, cx, shoulderY, 28, 52, 36, 44);
  drawLimb(ctx, cx - 48, shoulderY + 14, cx - 64, shoulderY + 76, 19, PALETTE.geminiChrome, PALETTE.geminiDeep);
  drawLimb(ctx, cx + 48, shoulderY + 14, cx + 64, shoulderY + 76, 19, PALETTE.geminiShade, PALETTE.geminiDeep);

  // Twin close-up heads split apart at unnerving counter-angles
  drawTwinHeads(
    ctx,
    cx + twitch * 4,
    shoulderY - 46,
    1.78,
    (alt ? -0.34 : -0.22) + twitch * 0.22,
    (alt ? 0.36 : 0.24) - twitch * 0.18,
    state.time,
    alt ? 13.5 : 11.5,
    true,
  );
}

function drawJumpscarePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const p = clamp(state.scareProgress ?? 0.5, 0, 1);
  const lunge = 0.78 + Math.min(1, p * 3.0) * 0.58;
  const jx = Math.sin(state.time * 62) * 11;
  const jy = Math.cos(state.time * 54) * 9;

  ctx.save();
  ctx.scale(lunge, lunge);
  ctx.translate(jx, jy);
  drawGlow(ctx, 0, -60, 260, "rgba(80, 220, 255, 0.42)");
  drawChromeBody(ctx, 0, -24, 170, 86, 62, 68);
  drawTwinHeads(ctx, 0, -86, 2.95, -0.32 + Math.sin(state.time * 40) * 0.14, 0.32 - Math.sin(state.time * 36) * 0.14, state.time, 14, true);
  ctx.restore();
}

export const geminiSprite: AgentSprite = {
  id: "gemini",
  poses: ALL_SPRITE_POSES,
  draw(ctx: CanvasRenderingContext2D, anchor: SpriteAnchor, state: SpriteState): void {
    ctx.save();
    if (state.unlit) ctx.filter = "grayscale(1) brightness(0.62)";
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
