import { clamp, drawContactShadow, drawGlow, drawLimb } from "../../palette2d";
import { ALL_SPRITE_POSES, breathCycle, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * Mercury (by Inception) — Liquid-silver quicksilver silhouette.
 * CAM 10 is permanently NO SIGNAL during Night 1; this sprite keeps the
 * 8-agent roster exhaustively registered across all poses.
 */
function drawQuicksilverForm(
  ctx: CanvasRenderingContext2D,
  state: SpriteState,
  headScale: number,
  yOffset: number,
): void {
  const breath = breathCycle(state.time, 0.9, 1.3);
  const twitch = twitchImpulse(state.time, 71, 5.0, 0.45);
  const alt = state.variant === "alt";
  const shoulderY = -168 + yOffset + breath * 1.6;
  const hipY = -96 + yOffset + breath * 0.6;

  drawContactShadow(ctx, 0, 2, 40, 10, 0.5);
  drawGlow(ctx, 0, shoulderY - 12, 85, "rgba(186, 206, 224, 0.14)");

  // Fluid silver limbs
  drawLimb(ctx, -12, hipY, -14, -44 + yOffset, 13, "#b9c6d2", "#475563");
  drawLimb(ctx, 12, hipY, 14, -44 + yOffset, 13, "#b9c6d2", "#475563");
  drawLimb(ctx, -14, -44 + yOffset, -11, -3 + yOffset, 10.5, "#b9c6d2", "#475563");
  drawLimb(ctx, 14, -44 + yOffset, 11, -3 + yOffset, 10.5, "#b9c6d2", "#475563");

  // Torso
  const grad = ctx.createLinearGradient(-26, shoulderY, 26, hipY);
  grad.addColorStop(0, "#dde6ee");
  grad.addColorStop(0.55, "#93a3b2");
  grad.addColorStop(1, "#394652");
  ctx.save();
  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(10, 14, 18, 0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, shoulderY + 6);
  ctx.quadraticCurveTo(0, shoulderY - 8, 26, shoulderY + 6);
  ctx.lineTo(18, hipY);
  ctx.quadraticCurveTo(0, hipY + 10, -18, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Arms
  drawLimb(ctx, -26, shoulderY + 10, -34, shoulderY + 52, 10.5, "#b9c6d2", "#475563");
  drawLimb(ctx, 26, shoulderY + 10, 34, shoulderY + 52, 10.5, "#b9c6d2", "#475563");

  // Smooth featureless mirror-chrome head
  ctx.save();
  ctx.translate(twitch * 3, shoulderY - 28 * headScale);
  ctx.rotate((alt ? 0.18 : -0.06) + twitch * 0.16);
  const hGrad = ctx.createRadialGradient(-6 * headScale, -8 * headScale, 2, 0, 0, 22 * headScale);
  hGrad.addColorStop(0, "#f2f7fb");
  hGrad.addColorStop(0.55, "#97a8b8");
  hGrad.addColorStop(1, "#2a343e");
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = "rgba(10, 14, 18, 0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17 * headScale, 22 * headScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export const mercurySprite: AgentSprite = {
  id: "mercury",
  poses: ALL_SPRITE_POSES,
  draw(ctx: CanvasRenderingContext2D, anchor: SpriteAnchor, state: SpriteState): void {
    ctx.save();
    ctx.translate(anchor.x, anchor.y);
    ctx.scale((anchor.flip ?? 1) * anchor.scale, anchor.scale);
    if (state.pose === "jumpscare") {
      const p = clamp(state.scareProgress ?? 0.5, 0, 1);
      const lunge = 0.8 + Math.min(1, p * 3.0) * 0.55;
      ctx.scale(lunge, lunge);
      drawQuicksilverForm(ctx, state, 1.9, 60);
    } else if (state.pose === "airlock") {
      drawQuicksilverForm(ctx, state, 1.55, 42);
    } else {
      drawQuicksilverForm(ctx, state, 1, 0);
    }
    ctx.restore();
  },
};
