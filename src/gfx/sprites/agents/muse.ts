import { PALETTE, clamp, drawContactShadow, drawGlow, drawLimb } from "../../palette2d";
import { ALL_SPRITE_POSES, breathCycle, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * Muse — Ivory porcelain articulated humanoid bathed in a warm stage-light wash.
 *
 * Poses:
 * - cell: Seated gracefully at the upright wooden piano bench, right hand drifting over keys (`alt`: head turned over shoulder at camera).
 * - spine: Poised mid-corridor silhouette, one hand delicately extended toward a rack, head cocked as if listening.
 * - airlock: Close three-quarter profile near the door frame, poised still with warm rim-light.
 * - jumpscare: Porcelain face snapping close with dark hollow eyes and warm golden flash.
 */
function drawMuseHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  tilt: number,
  profile: number,
  staring = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  const grad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.4, rx * 0.1, 0, 0, ry * 1.15);
  grad.addColorStop(0, "#f2eadc");
  grad.addColorStop(0.6, PALETTE.museIvory);
  grad.addColorStop(1, PALETTE.museDeep);

  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(18, 14, 10, 0.72)";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Articulated porcelain faceplate seam
  ctx.strokeStyle = "rgba(62, 52, 40, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(profile * rx * 0.25, ry * 0.04, rx * 0.72, ry * 0.78, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle dark sculpted eye sockets
  const ex = profile * rx * 0.28;
  const eyeSpread = rx * 0.34;
  ctx.fillStyle = "#161310";
  ctx.beginPath();
  ctx.ellipse(ex - eyeSpread, -ry * 0.06, rx * 0.16, ry * (staring ? 0.14 : 0.09), 0.06, 0, Math.PI * 2);
  ctx.ellipse(ex + eyeSpread, -ry * 0.06, rx * 0.16, ry * (staring ? 0.14 : 0.09), -0.06, 0, Math.PI * 2);
  ctx.fill();

  if (staring) {
    // Faint warm pinpoint reflections in the eyes
    ctx.fillStyle = "rgba(255, 224, 168, 0.75)";
    ctx.beginPath();
    ctx.arc(ex - eyeSpread, -ry * 0.06, Math.max(1.2, rx * 0.05), 0, Math.PI * 2);
    ctx.arc(ex + eyeSpread, -ry * 0.06, Math.max(1.2, rx * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate sculpted mouth line
  ctx.strokeStyle = "rgba(42, 34, 26, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(ex - rx * 0.2, ry * 0.4);
  ctx.quadraticCurveTo(ex, ry * 0.44, ex + rx * 0.2, ry * 0.4);
  ctx.stroke();

  ctx.restore();
}

function drawJoint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = "#2b251e";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawTorso(ctx: CanvasRenderingContext2D, cx: number, shoulderY: number, hipY: number, w: number): void {
  const grad = ctx.createLinearGradient(cx - w, shoulderY, cx + w, hipY);
  grad.addColorStop(0, "#ede5d6");
  grad.addColorStop(0.55, PALETTE.museIvory);
  grad.addColorStop(1, PALETTE.museDeep);

  ctx.save();
  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(18, 14, 10, 0.72)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - w, shoulderY + 6);
  ctx.quadraticCurveTo(cx, shoulderY - 6, cx + w, shoulderY + 6);
  ctx.bezierCurveTo(cx + w * 0.8, shoulderY + 34, cx + w * 0.52, hipY - 22, cx + w * 0.76, hipY);
  ctx.quadraticCurveTo(cx, hipY + 10, cx - w * 0.76, hipY);
  ctx.bezierCurveTo(cx - w * 0.52, hipY - 22, cx - w * 0.8, shoulderY + 34, cx - w, shoulderY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCellPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Seated in 3/4 view on the wooden piano bench, right hand gliding over the piano keys
  const sway = Math.sin(state.time * 0.95) * 2.2;
  const playWave = Math.sin(state.time * 2.1);
  const twitch = twitchImpulse(state.time, 41, 6.4, 0.35);
  const alt = state.variant === "alt";
  const seatY = -66;
  const shoulderY = -140 + Math.sin(state.time * 1.1) * 1.4;

  drawContactShadow(ctx, -4, 4, 48, 12, 0.52);

  // Legs angled toward the piano on the right
  drawLimb(ctx, -6, seatY, 12, -46, 14, PALETTE.museIvory, PALETTE.museDeep);
  drawLimb(ctx, 12, -46, 20, -4, 11.5, PALETTE.museIvory, PALETTE.museDeep);
  drawLimb(ctx, -14, seatY + 2, 2, -44, 14, PALETTE.museShade, PALETTE.museDeep);
  drawLimb(ctx, 2, -44, 10, -2, 11.5, PALETTE.museShade, PALETTE.museDeep);
  drawJoint(ctx, 12, -46, 5.5);
  drawJoint(ctx, 2, -44, 5.5);

  // Back arm reaching out gracefully toward piano keys
  const handX = 48 + playWave * 7;
  const handY = -98 + Math.cos(state.time * 2.1) * 4;
  drawLimb(ctx, 10 + sway, shoulderY + 10, 26 + sway, shoulderY + 38, 10, PALETTE.museShade, PALETTE.museDeep);
  drawLimb(ctx, 26 + sway, shoulderY + 38, handX, handY, 8.5, PALETTE.museIvory, PALETTE.museShade);
  drawJoint(ctx, 26 + sway, shoulderY + 38, 4.5);

  // Torso
  drawLimb(ctx, -4 + sway * 0.5, shoulderY - 12, -4 + sway * 0.4, shoulderY + 6, 9, PALETTE.museShade, PALETTE.museDeep);
  drawTorso(ctx, -4 + sway * 0.5, shoulderY, seatY + 2, 22);

  // Front arm resting lightly on lap
  drawLimb(ctx, -20 + sway * 0.5, shoulderY + 10, -22, shoulderY + 46, 10.5, PALETTE.museIvory, PALETTE.museDeep);
  drawLimb(ctx, -22, shoulderY + 46, -4, seatY - 4, 9, PALETTE.museIvory, PALETTE.museShade);
  drawJoint(ctx, -20 + sway * 0.5, shoulderY + 10, 5.5);
  drawJoint(ctx, -22, shoulderY + 46, 4.8);

  // Head — standard gazes serenely at the piano keys; alt looks back directly at the camera
  const tilt = (alt ? -0.14 : 0.14 + sway * 0.015) + twitch * 0.14;
  drawMuseHead(ctx, -2 + sway * 0.7, shoulderY - 26, 16, 21.5, tilt, alt ? -0.15 : 0.55, alt);
}

function drawSpinePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Poised balletic stance mid-hall, one hand gently extended, head cocked as if listening
  const breath = breathCycle(state.time, 0.95, 1.5);
  const twitch = twitchImpulse(state.time, 42, 4.6, 0.45);
  const alt = state.variant === "alt";
  const shoulderY = -170 + breath * 1.6;
  const hipY = -98 + breath * 0.6;

  drawContactShadow(ctx, 4, 3, 40, 10, 0.6);
  drawGlow(ctx, 4, shoulderY - 12, 80, "rgba(242, 200, 130, 0.12)");

  // Graceful staggered feet
  drawLimb(ctx, -8, hipY, -14, -44, 13.5, PALETTE.museShade, PALETTE.museDeep);
  drawLimb(ctx, -14, -44, -18, -3, 10.5, PALETTE.museShade, PALETTE.museDeep);
  drawLimb(ctx, 10, hipY, 16, -45, 14, PALETTE.museIvory, PALETTE.museDeep);
  drawLimb(ctx, 16, -45, 14, -2, 11, PALETTE.museIvory, PALETTE.museDeep);

  drawTorso(ctx, 2, shoulderY, hipY, 24);

  // Left arm raised delicately outward as if conducting/listening
  const fingerDrift = Math.sin(state.time * 1.4) * 4;
  drawLimb(ctx, -20, shoulderY + 10, -44, shoulderY + 26, 10, PALETTE.museIvory, PALETTE.museDeep);
  drawLimb(ctx, -44, shoulderY + 26, -64, shoulderY + 6 + fingerDrift, 8.5, PALETTE.museIvory, PALETTE.museShade);
  // Right arm poised near waist
  drawLimb(ctx, 24, shoulderY + 10, 32, shoulderY + 46, 10, PALETTE.museShade, PALETTE.museDeep);
  drawLimb(ctx, 32, shoulderY + 46, 18, hipY - 2, 8.5, PALETTE.museShade, PALETTE.museDeep);

  drawJoint(ctx, -20, shoulderY + 10, 5);
  drawJoint(ctx, 24, shoulderY + 10, 5);

  const tilt = (alt ? -0.28 : 0.24) + twitch * 0.16;
  drawMuseHead(ctx, 2, shoulderY - 28, 16.5, 22, tilt, alt ? 0 : -0.25, true);
}

function drawAirlockPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Close 3/4 portrait poised near the right edge of the airlock frame
  const breath = breathCycle(state.time, 1.05, 0.8);
  const twitch = twitchImpulse(state.time, 43, 3.3, 0.55);
  const alt = state.variant === "alt";
  const cx = alt ? 4 : 36;
  const shoulderY = -120 + breath * 2.2;

  drawGlow(ctx, cx, shoulderY - 38, 110, "rgba(244, 198, 126, 0.18)");
  drawTorso(ctx, cx, shoulderY, 28, 44);
  drawLimb(ctx, cx - 40, shoulderY + 12, cx - 50, shoulderY + 76, 17, PALETTE.museIvory, PALETTE.museDeep);
  drawLimb(ctx, cx + 40, shoulderY + 12, cx + 52, shoulderY + 76, 17, PALETTE.museShade, PALETTE.museDeep);

  // Delicate raised fingers near chin in standard pose
  if (!alt) {
    drawLimb(ctx, cx - 50, shoulderY + 76, cx - 22, shoulderY - 6, 14, PALETTE.museIvory, PALETTE.museShade);
  }

  drawMuseHead(
    ctx,
    cx + twitch * 3,
    shoulderY - 42,
    29,
    38,
    (alt ? -0.18 : 0.16) + twitch * 0.18,
    alt ? 0 : -0.35,
    true,
  );
}

function drawJumpscarePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const p = clamp(state.scareProgress ?? 0.5, 0, 1);
  const lunge = 0.78 + Math.min(1, p * 3.1) * 0.56;
  const jx = Math.sin(state.time * 58) * 10;
  const jy = Math.cos(state.time * 47) * 8;

  ctx.save();
  ctx.scale(lunge, lunge);
  ctx.translate(jx, jy);
  drawGlow(ctx, 0, -64, 260, "rgba(245, 190, 110, 0.42)");
  drawTorso(ctx, 0, -18, 165, 76);
  drawMuseHead(ctx, 0, -86, 54, 70, Math.sin(state.time * 36) * 0.16, 0, true);
  ctx.restore();
}

export const museSprite: AgentSprite = {
  id: "muse",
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
