import { PALETTE, clamp, drawContactShadow, drawGlow, hash1, roundRect } from "../../palette2d";
import { ALL_SPRITE_POSES, steppedFrame, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * Grok — Chaotic CRT monitor entity with a multi-frame hand-drawn jittering
 * chalk-white smiley face and trailing tangle of cables.
 *
 * Poses:
 * - cell: Perched on its desk monitor stand, cycling jittery chalk-smiley frames (`alt`: wide unblinking grin).
 * - spine: Wheeled/dragged monitor cart hunched in the dark server corridor with trailing cables and flickering screen.
 * - airlock: Tilted right up against the camera lens with manic static-smiley frames flashing.
 * - jumpscare: Massive CRT screen slamming into view with frantic scrawled smiley strobe.
 */
function drawSmileyScreen(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  time: number,
  manic: boolean,
): void {
  const frame = steppedFrame(time, manic ? 10 : 5, 4, 7);

  // Dark phosphor screen
  ctx.save();
  roundRect(ctx, x, y, w, h, 4);
  ctx.fillStyle = PALETTE.grokScreen;
  ctx.fill();
  ctx.clip();

  // Subtle CRT scanlines inside Grok's monitor
  ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
  for (let sy = y; sy < y + h; sy += 4) ctx.fillRect(x, sy, w, 1.2);

  // Faint static flecks
  ctx.fillStyle = "rgba(220, 235, 240, 0.14)";
  for (let i = 0; i < (manic ? 24 : 10); i++) {
    const px = x + hash1(frame * 19 + i * 3.1) * w;
    const py = y + hash1(frame * 23 + i * 5.7) * h;
    ctx.fillRect(px, py, 2.2, 1.6);
  }

  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const r = Math.min(w, h) * 0.34;

  // Multi-pass hand-scrawled chalk circle
  ctx.strokeStyle = PALETTE.grokChalk;
  ctx.lineCap = "round";
  for (let pass = 0; pass < 3; pass++) {
    const jx = (hash1(frame * 7 + pass * 11) - 0.5) * 3.2;
    const jy = (hash1(frame * 13 + pass * 17) - 0.5) * 3.2;
    ctx.lineWidth = pass === 0 ? Math.max(1.8, r * 0.1) : Math.max(0.9, r * 0.05);
    ctx.globalAlpha = pass === 0 ? 0.94 : 0.45;
    ctx.beginPath();
    ctx.ellipse(
      cx + jx,
      cy + jy,
      r * (0.94 + pass * 0.06),
      r * (0.98 - pass * 0.04),
      (hash1(frame + pass) - 0.5) * 0.18,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  ctx.globalAlpha = 0.96;
  // Eyes
  const eyeY = cy - r * 0.24;
  const eyeSpread = r * 0.34;
  const eyeR = Math.max(1.8, r * (manic ? 0.13 : 0.1));
  ctx.fillStyle = PALETTE.grokChalk;
  for (const side of [-1, 1]) {
    const ex = cx + side * eyeSpread + (hash1(frame * 5 + side) - 0.5) * 2;
    const ey = eyeY + (hash1(frame * 9 + side) - 0.5) * 2;
    ctx.beginPath();
    ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wide chalk grin
  ctx.lineWidth = Math.max(2, r * 0.11);
  ctx.beginPath();
  ctx.arc(
    cx,
    cy + r * (manic ? 0.02 : 0.05),
    r * (manic ? 0.56 : 0.48),
    manic ? 0.12 : 0.22,
    Math.PI - (manic ? 0.12 : 0.22),
  );
  ctx.stroke();

  ctx.restore();
}

function drawMonitorUnit(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  tilt: number,
  time: number,
  manic: boolean,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);

  drawGlow(ctx, 0, 0, w * 0.9, manic ? "rgba(230, 245, 250, 0.22)" : "rgba(210, 232, 240, 0.14)");

  // Bezel shell
  const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  grad.addColorStop(0, "#414952");
  grad.addColorStop(0.55, PALETTE.grokShell);
  grad.addColorStop(1, "#16191e");

  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(6, 8, 10, 0.85)";
  ctx.lineWidth = 2.2;
  roundRect(ctx, -w / 2, -h / 2, w, h, 7);
  ctx.fill();
  ctx.stroke();

  const pad = Math.max(5, w * 0.08);
  drawSmileyScreen(ctx, -w / 2 + pad, -h / 2 + pad, w - pad * 2, h - pad * 2.2, time, manic);

  // Power LED
  ctx.fillStyle = manic ? PALETTE.alertRed : PALETTE.ledGreen;
  ctx.beginPath();
  ctx.arc(w * 0.38, h * 0.42, Math.max(1.8, w * 0.02), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCellPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Monitor perched on the cell's wooden desk (desk itself is drawn by cellRoom,
  // while Grok's animated monitor + swivel chair subtly shift)
  const twitch = twitchImpulse(state.time, 31, 4.8, 0.5);
  const alt = state.variant === "alt";
  const tilt = (alt ? 0.06 : -0.02) + twitch * 0.08;

  // Stand pedestal
  ctx.fillStyle = "#1d2126";
  ctx.fillRect(-10, -88, 20, 14);
  ctx.fillRect(-24, -76, 48, 6);

  drawMonitorUnit(ctx, 0, -118, 92, 62, tilt, state.time, alt);
}

function drawSpinePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Wheeled rolling AV cart dragged out into the dark corridor with trailing black cables
  const twitch = twitchImpulse(state.time, 32, 3.2, 0.65);
  const alt = state.variant === "alt";
  const cx = alt ? 16 : -12;

  drawContactShadow(ctx, cx, 4, 54, 13, 0.68);

  // Trailing floor cables snaking back down the corridor
  ctx.save();
  ctx.strokeStyle = "#101317";
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + (i - 1.5) * 10, -48);
    ctx.bezierCurveTo(
      cx + (i - 2) * 28,
      -10,
      cx + (i - 1.5) * 44,
      8,
      cx + (i - 1.5) * 62,
      -4,
    );
    ctx.stroke();
  }
  ctx.restore();

  // Metal AV cart frame & caster wheels
  ctx.save();
  ctx.fillStyle = "#22272e";
  ctx.strokeStyle = "#0b0e12";
  ctx.lineWidth = 2;
  ctx.fillRect(cx - 32, -88, 64, 8);
  ctx.strokeRect(cx - 32, -88, 64, 8);
  ctx.fillRect(cx - 28, -42, 56, 6);
  ctx.fillStyle = "#2e353e";
  ctx.fillRect(cx - 28, -82, 5, 76);
  ctx.fillRect(cx + 23, -82, 5, 76);
  // Wheels
  ctx.fillStyle = "#0e1115";
  ctx.beginPath();
  ctx.arc(cx - 24, -4, 5.5, 0, Math.PI * 2);
  ctx.arc(cx + 24, -4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawMonitorUnit(ctx, cx, -124, 96, 68, (alt ? -0.14 : 0.08) + twitch * 0.16, state.time, true);
}

function drawAirlockPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // Close-up CRT tilted aggressively up at the airlock camera
  const twitch = twitchImpulse(state.time, 33, 2.2, 0.78);
  const alt = state.variant === "alt";
  const cx = alt ? 0 : 14;
  const wobble = Math.sin(state.time * 4.5) * 0.03;

  // Cable bundle supporting/propping the monitor up toward the lens
  ctx.save();
  ctx.strokeStyle = "#111419";
  ctx.lineWidth = 7;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 24, 30);
    ctx.quadraticCurveTo(cx + i * 18, -30, cx + i * 12, -80);
    ctx.stroke();
  }
  ctx.restore();

  drawMonitorUnit(ctx, cx + twitch * 6, -126, 178, 128, (alt ? -0.05 : -0.15) + wobble + twitch * 0.18, state.time, true);
}

function drawJumpscarePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const p = clamp(state.scareProgress ?? 0.5, 0, 1);
  const lunge = 0.8 + Math.min(1, p * 3.0) * 0.62;
  const jx = Math.sin(state.time * 72) * 14;
  const jy = Math.cos(state.time * 58) * 11;

  ctx.save();
  ctx.scale(lunge, lunge);
  ctx.translate(jx, jy);
  drawMonitorUnit(ctx, 0, -40, 290, 210, Math.sin(state.time * 32) * 0.16, state.time, true);
  ctx.restore();
}

export const grokSprite: AgentSprite = {
  id: "grok",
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
