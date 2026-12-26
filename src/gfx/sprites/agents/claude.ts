import { PALETTE, clamp, drawContactShadow, drawGlow, drawLimb } from "../../palette2d";
import { ALL_SPRITE_POSES, breathCycle, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * Claude — Terracotta/copper articulated mannequin with a warm amber visor slit.
 *
 * Poses:
 * - cell: Seated calmly on its metal lab stool, hands resting on knees (`alt`: head slowly turned toward camera).
 * - spine: Standing rigidly upright down the corridor, warm amber visor illuminating adjacent racks.
 * - airlock: Standing at the grated threshold gazing slightly downward toward the office doorway.
 * - jumpscare: Articulated terracotta bust snapping into view with flaring amber visor.
 */
function drawClaudeHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  tilt: number,
  visorGlow: number,
  lookX = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  const grad = ctx.createRadialGradient(-rx * 0.35, -ry * 0.35, rx * 0.1, 0, 0, ry * 1.15);
  grad.addColorStop(0, "#d88e60");
  grad.addColorStop(0.58, PALETTE.claudeClay);
  grad.addColorStop(1, PALETTE.claudeDeep);

  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(14, 9, 6, 0.78)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Articulated ear-joint discs
  ctx.fillStyle = PALETTE.claudeShade;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.96, ry * 0.04, rx * 0.16, ry * 0.24, 0, 0, Math.PI * 2);
  ctx.ellipse(rx * 0.96, ry * 0.04, rx * 0.16, ry * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm amber visor slit
  const vx = lookX * rx * 0.26;
  ctx.save();
  ctx.shadowColor = PALETTE.claudeVisor;
  ctx.shadowBlur = 12 * visorGlow;
  ctx.strokeStyle = `rgba(255, 206, 128, ${clamp(0.65 + visorGlow * 0.35, 0, 1)})`;
  ctx.lineWidth = Math.max(2.6, ry * 0.14);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(vx - rx * 0.56, -ry * 0.02);
  ctx.lineTo(vx + rx * 0.56, -ry * 0.02);
  ctx.stroke();

  // Bright core line
  ctx.strokeStyle = "#fff4dc";
  ctx.lineWidth = Math.max(1.2, ry * 0.06);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawJoint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = PALETTE.claudeDeep;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.claudeShade;
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawTorso(ctx: CanvasRenderingContext2D, cx: number, shoulderY: number, hipY: number, w: number): void {
  const grad = ctx.createLinearGradient(cx - w, shoulderY, cx + w, hipY);
  grad.addColorStop(0, "#d28658");
  grad.addColorStop(0.55, PALETTE.claudeClay);
  grad.addColorStop(1, PALETTE.claudeDeep);

  ctx.save();
  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(14, 9, 6, 0.78)";
  ctx.lineWidth = 2;

  // Upper chest plate
  ctx.beginPath();
  ctx.moveTo(cx - w, shoulderY + 6);
  ctx.quadraticCurveTo(cx, shoulderY - 6, cx + w, shoulderY + 6);
  ctx.lineTo(cx + w * 0.72, hipY - 18);
  ctx.quadraticCurveTo(cx, hipY - 10, cx - w * 0.72, hipY - 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pelvis / waist segment
  ctx.fillStyle = PALETTE.claudeShade;
  ctx.beginPath();
  ctx.ellipse(cx, hipY - 6, w * 0.76, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCellPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Seated calmly on its lab stool
  const breath = breathCycle(state.time, 0.9, 2.2);
  const twitch = twitchImpulse(state.time, 21, 6.2, 0.35);
  const alt = state.variant === "alt";
  const seatY = -66;
  const shoulderY = -142 + breath * 1.4;

  drawContactShadow(ctx, 0, 4, 46, 12, 0.55);

  // Metal lab stool legs & seat
  ctx.save();
  ctx.strokeStyle = "#5c666e";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-22, seatY + 4);
  ctx.lineTo(-28, 2);
  ctx.moveTo(22, seatY + 4);
  ctx.lineTo(28, 2);
  ctx.moveTo(-12, seatY + 4);
  ctx.lineTo(-14, -8);
  ctx.moveTo(12, seatY + 4);
  ctx.lineTo(14, -8);
  ctx.moveTo(-25, -26);
  ctx.lineTo(25, -26);
  ctx.stroke();

  ctx.fillStyle = "#3b434b";
  ctx.strokeStyle = "#161a1e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, seatY + 4, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Seated thighs & shins
  drawLimb(ctx, -14, seatY - 2, -20, -48, 16, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, 14, seatY - 2, 20, -48, 16, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, -20, -48, -15, -2, 13, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, 20, -48, 15, -2, 13, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawJoint(ctx, -20, -48, 6.5);
  drawJoint(ctx, 20, -48, 6.5);

  // Torso & neck
  drawLimb(ctx, 0, shoulderY - 12, 0, shoulderY + 6, 11, PALETTE.claudeShade, PALETTE.claudeDeep);
  drawTorso(ctx, 0, shoulderY, seatY + 4, 28);

  // Hands resting calmly on knees (subtle finger/wrist tap)
  const tap = Math.max(0, Math.sin(state.time * 1.9)) * 1.6;
  drawLimb(ctx, -27, shoulderY + 10, -32, shoulderY + 46, 12, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, -32, shoulderY + 46, -20, -54 - tap, 10.5, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, 27, shoulderY + 10, 32, shoulderY + 46, 12, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, 32, shoulderY + 46, 20, -54, 10.5, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawJoint(ctx, -27, shoulderY + 10, 6);
  drawJoint(ctx, 27, shoulderY + 10, 6);
  drawJoint(ctx, -32, shoulderY + 46, 5.5);
  drawJoint(ctx, 32, shoulderY + 46, 5.5);

  const headTilt = (alt ? -0.14 : 0.03) + twitch * 0.14;
  drawClaudeHead(ctx, 0, shoulderY - 28, 17.5, 22, headTilt, 0.85 + Math.sin(state.time * 1.6) * 0.12, alt ? -0.3 : 0.06);
}

function drawSpinePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Standing rigidly upright in the corridor; warm visor glow spills subtly sideways
  const breath = breathCycle(state.time, 0.95, 0.2);
  const twitch = twitchImpulse(state.time, 22, 4.4, 0.48);
  const alt = state.variant === "alt";
  const cx = alt ? 12 : 20;
  const shoulderY = -172 + breath * 1.4;
  const hipY = -98 + breath * 0.6;

  drawContactShadow(ctx, cx, 3, 42, 11, 0.62);
  drawGlow(ctx, cx, shoulderY - 28, 84, "rgba(255, 186, 98, 0.18)");

  // Rigid straight legs
  drawLimb(ctx, cx - 13, hipY, cx - 13, -44, 15, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, cx + 13, hipY, cx + 13, -44, 15, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, cx - 13, -44, cx - 12, -3, 12.5, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, cx + 13, -44, cx + 12, -3, 12.5, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawJoint(ctx, cx - 13, -44, 6);
  drawJoint(ctx, cx + 13, -44, 6);

  // Arms straight at sides (alt: left forearm folded across chest)
  drawLimb(ctx, cx - 28, shoulderY + 10, cx - 32, shoulderY + 52, 12, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, cx - 32, shoulderY + 52, alt ? cx - 6 : cx - 30, alt ? shoulderY + 46 : hipY + 18, 10.5, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, cx + 28, shoulderY + 10, cx + 32, shoulderY + 52, 12, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, cx + 32, shoulderY + 52, cx + 30, hipY + 18, 10.5, PALETTE.claudeClay, PALETTE.claudeDeep);

  drawTorso(ctx, cx, shoulderY, hipY, 29);
  drawJoint(ctx, cx - 28, shoulderY + 10, 6);
  drawJoint(ctx, cx + 28, shoulderY + 10, 6);

  drawClaudeHead(ctx, cx, shoulderY - 28, 18, 22.5, twitch * 0.16, 1.05, alt ? -0.18 : 0);
}

function drawAirlockPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Standing at the grated threshold, shoulders square, looking slightly downward at the office door
  const breath = breathCycle(state.time, 1.2, 1.4);
  const twitch = twitchImpulse(state.time, 23, 3.1, 0.6);
  const alt = state.variant === "alt";
  const cx = alt ? 0 : -14;
  const shoulderY = -124 + breath * 2.4;

  drawGlow(ctx, cx, shoulderY - 40, 115, "rgba(255, 188, 96, 0.24)");
  drawTorso(ctx, cx, shoulderY, 26, 52);
  drawLimb(ctx, cx - 50, shoulderY + 14, cx - 58, shoulderY + 86, 20, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawLimb(ctx, cx + 50, shoulderY + 14, cx + 58, shoulderY + 86, 20, PALETTE.claudeClay, PALETTE.claudeDeep);
  drawJoint(ctx, cx - 50, shoulderY + 14, 10);
  drawJoint(ctx, cx + 50, shoulderY + 14, 10);

  drawClaudeHead(
    ctx,
    cx + twitch * 3,
    shoulderY - 40,
    31,
    39,
    (alt ? 0.12 : -0.06) + twitch * 0.2,
    1.25,
    alt ? 0 : 0.14,
  );
}

function drawJumpscarePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const p = clamp(state.scareProgress ?? 0.5, 0, 1);
  const lunge = 0.78 + Math.min(1, p * 3.1) * 0.56;
  const jx = Math.sin(state.time * 60) * 10;
  const jy = Math.cos(state.time * 49) * 8;

  ctx.save();
  ctx.scale(lunge, lunge);
  ctx.translate(jx, jy);
  drawGlow(ctx, 0, -64, 260, "rgba(255, 168, 60, 0.45)");
  drawTorso(ctx, 0, -20, 165, 86);
  drawClaudeHead(ctx, 0, -88, 56, 70, Math.sin(state.time * 42) * 0.14, 1.65, 0);
  ctx.restore();
}

export const claudeSprite: AgentSprite = {
  id: "claude",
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
