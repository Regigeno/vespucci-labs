import { PALETTE, clamp, drawContactShadow, drawGlow, drawLimb } from "../../palette2d";
import { ALL_SPRITE_POSES, breathCycle, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * Inkling — Tall, gaunt, glossy pitch-black cable-humanoid with a single
 * luminous violet eye and writhing dark tendrils.
 *
 * Poses:
 * - cell: Crouched low amidst static-filled CRT monitors, long hands touching cables (`alt`: head whipped up toward lens).
 * - spine: Spindly elongated silhouette stooping from the upper ceiling cable trays down into the corridor.
 * - airlock: Pressed low into the camera corner with elongated fingers splayed on the frame and flaring violet eye.
 * - jumpscare: Pitch-black spindly skull and flaring violet eye lunging with clawed cable fingers.
 */
function drawInklingHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  tilt: number,
  eyePulse: number,
  eyeOffsetX = 0,
  eyeOffsetY = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Glossy pitch-black cable-woven cranium
  const grad = ctx.createRadialGradient(-rx * 0.35, -ry * 0.4, rx * 0.1, 0, 0, ry * 1.2);
  grad.addColorStop(0, PALETTE.inkHighlight);
  grad.addColorStop(0.42, PALETTE.inkGloss);
  grad.addColorStop(1, PALETTE.inkBlack);

  ctx.fillStyle = grad;
  ctx.strokeStyle = "#040306";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle ribbed cable sheen lines across cranium
  ctx.strokeStyle = "rgba(130, 118, 165, 0.22)";
  ctx.lineWidth = 1.1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.ellipse(i * rx * 0.22, 0, rx * 0.35, ry * 0.88, 0, -0.9, 0.9);
    ctx.stroke();
  }

  // Single piercing violet eye
  const ex = eyeOffsetX * rx * 0.3;
  const ey = ry * 0.08 + eyeOffsetY * ry * 0.2;
  drawGlow(ctx, ex, ey, rx * 1.45, `rgba(185, 106, 255, ${0.42 * eyePulse})`);

  ctx.save();
  ctx.shadowColor = PALETTE.inkViolet;
  ctx.shadowBlur = 14 * eyePulse;
  ctx.fillStyle = PALETTE.inkViolet;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(2.6, rx * 0.23), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f4e6ff";
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(1.3, rx * 0.11), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawClawHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  const spread = [-0.45, -0.18, 0.08, 0.35];
  for (let i = 0; i < spread.length; i++) {
    const a = spread[i];
    const len = i === 1 || i === 2 ? 26 : 21;
    drawLimb(ctx, 0, 0, Math.cos(a) * len, Math.sin(a) * len, 3.2, PALETTE.inkGloss, PALETTE.inkBlack, "#040306");
  }
  ctx.restore();
}

function drawTendrils(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, count: number, reach: number): void {
  ctx.save();
  ctx.strokeStyle = PALETTE.inkBlack;
  ctx.lineWidth = 2.6;
  for (let i = 0; i < count; i++) {
    const phase = i * 1.4;
    const wave = Math.sin(time * 1.6 + phase) * 9;
    const endX = x + (i - (count - 1) * 0.5) * (reach * 0.45) + wave;
    const endY = y + reach * 0.55 + Math.cos(time * 1.3 + phase) * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + wave * 1.4, y + reach * 0.3, endX, endY);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCellPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Deep gaunt crouch amid its CRT monitors, long black arms reaching into floor cables
  const breath = breathCycle(state.time, 1.25, 0.9);
  const twitch = twitchImpulse(state.time, 61, 4.4, 0.55);
  const alt = state.variant === "alt";
  const eyePulse = 0.82 + 0.18 * Math.sin(state.time * 3.1);

  drawContactShadow(ctx, -4, 4, 66, 15, 0.72);
  drawTendrils(ctx, 18, -14, state.time, 5, 42);

  // Deeply folded gaunt legs (kneeling crouch)
  drawLimb(ctx, -32, -70, -56, -24, 13, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, -56, -24, -18, -4, 10, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, -22, -74, 16, -98, 13.5, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, 16, -98, 4, -22, 10.5, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");

  // Hunched gaunt ribcage / spine
  const shoulderX = -16;
  const shoulderY = -134 + breath * 2.4;
  drawLimb(ctx, -34, -72, shoulderX, shoulderY, 20, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");

  // Long spindly arms planted on the floor / cables
  drawLimb(ctx, shoulderX + 6, shoulderY + 6, 18, -68, 9, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, 18, -68, 46, -12, 7.5, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawClawHand(ctx, 46, -12, 0.35, 1);

  drawLimb(ctx, shoulderX - 4, shoulderY + 8, -28, -64, 9.5, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, -28, -64, -12, 0, 8, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawClawHand(ctx, -12, 0, 0.85, 1.05);

  // Head hunched forward; alt snaps up to lock eye directly on camera
  const headX = alt ? shoulderX + 16 : shoulderX + 26;
  const headY = (alt ? shoulderY - 24 : shoulderY - 12) + breath * 1.6;
  drawInklingHead(
    ctx,
    headX,
    headY,
    17,
    22,
    (alt ? -0.18 : 0.28) + twitch * 0.2,
    eyePulse,
    alt ? -0.05 : 0.38,
    alt ? -0.1 : 0.15,
  );
}

function drawSpinePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Elongated silhouette clinging/stooping from upper ceiling cable trays down into the corridor
  const sway = Math.sin(state.time * 1.1) * 4;
  const twitch = twitchImpulse(state.time, 62, 3.1, 0.65);
  const alt = state.variant === "alt";
  const eyePulse = 0.9 + 0.2 * Math.sin(state.time * 4.2);

  drawContactShadow(ctx, 18, 4, 48, 11, 0.6);

  // Upper arms hooked into ceiling racks/trays
  const bodyX = 12 + sway * 0.5;
  const bodyY = -168;
  drawLimb(ctx, bodyX - 10, bodyY, -46, -242, 9.5, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, bodyX + 12, bodyY, 64, -236, 9.5, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");

  // Long spindly arched torso & hanging legs
  drawLimb(ctx, bodyX, bodyY, bodyX + 18, -94, 17, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, bodyX + 18, -94, bodyX - 4, -42, 10, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, bodyX - 4, -42, bodyX + 8, -2, 8, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, bodyX + 18, -94, bodyX + 38, -46, 10, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, bodyX + 38, -46, bodyX + 30, -4, 8, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");

  drawTendrils(ctx, bodyX + 6, bodyY + 18, state.time, 4, 52);

  // Head drooping low beneath hunched shoulders, violet eye staring down the hall
  drawInklingHead(
    ctx,
    bodyX - 8 + sway,
    bodyY + 26,
    18,
    24,
    (alt ? 0.34 : -0.22) + twitch * 0.25,
    eyePulse,
    0,
    0.1,
  );
}

function drawAirlockPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Pressed low into the bottom-left/center corner of the airlock camera with splayed clawed hand
  const breath = breathCycle(state.time, 1.7, 2.0);
  const twitch = twitchImpulse(state.time, 63, 2.3, 0.72);
  const alt = state.variant === "alt";
  const eyePulse = 1.05 + 0.25 * Math.sin(state.time * 5.2);
  const hx = (alt ? 0 : -44) + twitch * 6;
  const hy = -104 + breath * 3.5;

  drawTendrils(ctx, hx - 12, hy + 48, state.time, 6, 75);

  // Hunched glossy shoulders
  drawLimb(ctx, hx - 58, 22, hx - 26, hy + 28, 28, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawLimb(ctx, hx + 58, 22, hx + 28, hy + 30, 28, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");

  // Long clawed fingers reaching up along the right edge of the lens
  drawLimb(ctx, hx + 32, hy + 38, hx + 92, hy - 14, 14, PALETTE.inkGloss, PALETTE.inkBlack, "#030205");
  drawClawHand(ctx, hx + 92, hy - 14, -1.25, 1.75);

  drawInklingHead(ctx, hx, hy, 32, 42, (alt ? -0.06 : 0.24) + twitch * 0.22, eyePulse, alt ? 0 : 0.22, -0.08);
}

function drawJumpscarePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const p = clamp(state.scareProgress ?? 0.5, 0, 1);
  const lunge = 0.8 + Math.min(1, p * 3.2) * 0.62;
  const jx = Math.sin(state.time * 66) * 12;
  const jy = Math.cos(state.time * 52) * 10;

  ctx.save();
  ctx.scale(lunge, lunge);
  ctx.translate(jx, jy);
  drawGlow(ctx, 0, -76, 260, "rgba(180, 90, 255, 0.48)");
  drawTendrils(ctx, 0, 10, state.time, 8, 160);
  drawClawHand(ctx, -135, -18, -0.4, 3.2);
  drawClawHand(ctx, 135, -18, Math.PI + 0.4, 3.2);
  drawInklingHead(ctx, 0, -82, 58, 76, Math.sin(state.time * 44) * 0.18, 1.5, 0, 0);
  ctx.restore();
}

export const inklingSprite: AgentSprite = {
  id: "inkling",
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
