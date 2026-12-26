import { PALETTE, clamp, drawContactShadow, drawGlow, drawLimb } from "../../palette2d";
import { ALL_SPRITE_POSES, breathCycle, twitchImpulse, type AgentSprite, type SpriteAnchor, type SpriteState } from "../types";

/**
 * GPT — Porcelain-white sleek humanoid with a dark glass oval faceplate and
 * luminous rim.
 *
 * Poses:
 * - cell: Polite centered stance with hands clasped in front (`alt`: slow uncanny head-tilt at lens).
 * - spine: Mid-corridor silhouette leaning one hand against a server rack, faceplate angled up at cam.
 * - airlock: Close-up hunched toward the lens with pulsing bright rim (`alt`: dead-center unblinking stare).
 * - jumpscare: Multi-frame lunging strike with outstretched clawing hand and strobing rim flare.
 */
function drawHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  tilt: number,
  rimIntensity: number,
  lookOffsetX = 0,
  lookOffsetY = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);

  // Outer porcelain cranium
  const headGrad = ctx.createRadialGradient(-rx * 0.35, -ry * 0.4, rx * 0.1, 0, 0, ry * 1.15);
  headGrad.addColorStop(0, "#eef3f5");
  headGrad.addColorStop(0.6, PALETTE.gptShell);
  headGrad.addColorStop(1, PALETTE.gptShellDeep);

  ctx.fillStyle = headGrad;
  ctx.strokeStyle = "rgba(8, 12, 16, 0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dark glass oval faceplate
  const fx = lookOffsetX * rx * 0.22;
  const fy = ry * 0.08 + lookOffsetY * ry * 0.15;
  const frx = rx * 0.68;
  const fry = ry * 0.74;

  const faceGrad = ctx.createRadialGradient(fx - frx * 0.2, fy - fry * 0.35, 1, fx, fy, fry * 1.1);
  faceGrad.addColorStop(0, "#1c252d");
  faceGrad.addColorStop(0.55, PALETTE.gptFace);
  faceGrad.addColorStop(1, "#040608");

  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(fx, fy, frx, fry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle glass reflection arc
  ctx.strokeStyle = "rgba(215, 236, 248, 0.24)";
  ctx.lineWidth = Math.max(1.2, rx * 0.07);
  ctx.beginPath();
  ctx.ellipse(fx - frx * 0.16, fy - fry * 0.12, frx * 0.62, fry * 0.64, -0.15, Math.PI * 1.12, Math.PI * 1.68);
  ctx.stroke();

  // Luminous faceplate rim (pulses brighter at closer cameras / alt stare)
  if (rimIntensity > 0.05) {
    ctx.save();
    ctx.shadowColor = PALETTE.gptRim;
    ctx.shadowBlur = 12 * rimIntensity;
    ctx.strokeStyle = `rgba(235, 246, 255, ${clamp(0.35 + rimIntensity * 0.65, 0, 1)})`;
    ctx.lineWidth = Math.max(1.6, rx * 0.09);
    ctx.beginPath();
    ctx.ellipse(fx, fy, frx + 1, fry + 1, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawTorso(
  ctx: CanvasRenderingContext2D,
  cx: number,
  shoulderY: number,
  hipY: number,
  shoulderW: number,
  waistW: number,
  hipW: number,
): void {
  const grad = ctx.createLinearGradient(cx - shoulderW, shoulderY, cx + shoulderW, hipY);
  grad.addColorStop(0, "#e6ecef");
  grad.addColorStop(0.5, PALETTE.gptShell);
  grad.addColorStop(0.85, PALETTE.gptShellShade);
  grad.addColorStop(1, PALETTE.gptShellDeep);

  ctx.save();
  ctx.fillStyle = grad;
  ctx.strokeStyle = "rgba(8, 12, 16, 0.68)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - shoulderW, shoulderY + 6);
  ctx.quadraticCurveTo(cx, shoulderY - 8, cx + shoulderW, shoulderY + 6);
  ctx.bezierCurveTo(cx + shoulderW * 0.92, shoulderY + 34, cx + waistW, hipY - 26, cx + hipW, hipY);
  ctx.quadraticCurveTo(cx, hipY + 12, cx - hipW, hipY);
  ctx.bezierCurveTo(cx - waistW, hipY - 26, cx - shoulderW * 0.92, shoulderY + 34, cx - shoulderW, shoulderY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle collar seam & sternum highlight
  ctx.strokeStyle = "rgba(35, 45, 52, 0.32)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - shoulderW * 0.55, shoulderY + 12);
  ctx.quadraticCurveTo(cx, shoulderY + 22, cx + shoulderW * 0.55, shoulderY + 12);
  ctx.stroke();
  ctx.restore();
}

function drawCellPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const breath = breathCycle(state.time, 1.05, 0.4);
  const twitch = twitchImpulse(state.time, 1, 5.2, 0.42);
  const alt = state.variant === "alt";
  const swayX = Math.sin(state.time * 0.55) * 1.4;
  const shoulderY = -172 + breath * 1.8;
  const hipY = -98 + breath * 0.8;

  drawContactShadow(ctx, 0, 2, 42, 11, 0.52);

  // Legs (feet neatly together)
  drawLimb(ctx, -14, hipY, -13, -44, 15, PALETTE.gptShell, PALETTE.gptShellDeep);
  drawLimb(ctx, 14, hipY, 13, -44, 15, PALETTE.gptShell, PALETTE.gptShellDeep);
  drawLimb(ctx, -13, -44, -10, -4, 12, PALETTE.gptShell, PALETTE.gptShellDeep);
  drawLimb(ctx, 13, -44, 10, -4, 12, PALETTE.gptShell, PALETTE.gptShellDeep);

  // Neck & Torso
  drawLimb(ctx, swayX * 0.5, shoulderY - 12, swayX * 0.3, shoulderY + 6, 12, PALETTE.gptShellShade, PALETTE.gptShellDeep);
  drawTorso(ctx, swayX * 0.4, shoulderY, hipY, 31, 21, 24);

  // Polite clasped hands in front
  const handY = hipY + 4 + breath * 1.2;
  drawLimb(ctx, -29 + swayX * 0.4, shoulderY + 10, -34, shoulderY + 48, 12, PALETTE.gptShell, PALETTE.gptShellShade);
  drawLimb(ctx, 29 + swayX * 0.4, shoulderY + 10, 34, shoulderY + 48, 12, PALETTE.gptShell, PALETTE.gptShellShade);
  drawLimb(ctx, -34, shoulderY + 48, -4, handY, 10.5, PALETTE.gptShell, PALETTE.gptShellShade);
  drawLimb(ctx, 34, shoulderY + 48, 5, handY, 10.5, PALETTE.gptShell, PALETTE.gptShellShade);

  // Clasped fingers knot
  ctx.fillStyle = PALETTE.gptShell;
  ctx.strokeStyle = "rgba(8, 12, 16, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, handY + 2, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head — standard looks straight ahead; alt tilts curiously toward the camera lens
  const headTilt = (alt ? 0.22 + Math.sin(state.time * 0.8) * 0.04 : Math.sin(state.time * 0.4) * 0.02) + twitch * 0.14;
  drawHead(ctx, swayX, shoulderY - 30, 18.5, 24, headTilt, alt ? 0.65 : 0.25 + state.tension * 0.3, alt ? 0.15 : 0, alt ? -0.1 : 0);
}

function drawSpinePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const breath = breathCycle(state.time, 1.3, 1.2);
  const twitch = twitchImpulse(state.time, 2, 3.8, 0.55);
  const alt = state.variant === "alt";
  const leanX = alt ? -8 : -16;
  const shoulderY = -170 + breath * 2;
  const hipY = -98 + breath * 0.9;

  drawContactShadow(ctx, leanX * 0.3, 4, 48, 12, 0.65);

  // Mid-stride stance between server racks
  drawLimb(ctx, leanX * 0.3 - 13, hipY, -24, -42, 15, PALETTE.gptShellShade, PALETTE.gptShellDeep);
  drawLimb(ctx, -24, -42, -26, -3, 12, PALETTE.gptShellShade, PALETTE.gptShellDeep);
  drawLimb(ctx, leanX * 0.3 + 12, hipY, 15, -45, 15.5, PALETTE.gptShell, PALETTE.gptShellDeep);
  drawLimb(ctx, 15, -45, 19, -2, 12.5, PALETTE.gptShell, PALETTE.gptShellDeep);

  // Neck & angled torso
  drawLimb(ctx, leanX + 2, shoulderY - 12, leanX * 0.7, shoulderY + 6, 12, PALETTE.gptShellShade, PALETTE.gptShellDeep);
  drawTorso(ctx, leanX * 0.65, shoulderY, hipY, 30, 21, 24);

  // Left arm reaching out to rest against a server rack cabinet; right arm hanging loosely
  drawLimb(ctx, leanX * 0.65 - 27, shoulderY + 10, leanX - 50, shoulderY + 26, 12, PALETTE.gptShell, PALETTE.gptShellDeep);
  drawLimb(ctx, leanX - 50, shoulderY + 26, leanX - 72, shoulderY + 12, 10, PALETTE.gptShell, PALETTE.gptShellDeep);
  drawLimb(ctx, leanX * 0.65 + 28, shoulderY + 12, leanX * 0.65 + 36, shoulderY + 54, 12, PALETTE.gptShellShade, PALETTE.gptShellDeep);
  drawLimb(ctx, leanX * 0.65 + 36, shoulderY + 54, leanX * 0.65 + 29, hipY + 18, 10, PALETTE.gptShellShade, PALETTE.gptShellDeep);

  // Head craned upward toward ceiling CCTV camera
  const tilt = (alt ? -0.18 : 0.12) + twitch * 0.2;
  drawHead(ctx, leanX + 4, shoulderY - 30, 19, 24.5, tilt, 0.55 + state.tension * 0.35, alt ? 0 : 0.25, -0.32);
}

function drawAirlockPose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  // FNAF-1 close-up: hunched forward right into the airlock camera's view
  const breath = breathCycle(state.time, 1.55, 2.1);
  const twitch = twitchImpulse(state.time, 3, 2.8, 0.68);
  const alt = state.variant === "alt";
  const offsetX = alt ? 0 : -26;
  const shoulderY = -126 + breath * 3.2;
  const pulse = 0.68 + 0.32 * Math.sin(state.time * 3.4);

  // Hunched broad shoulders filling lower half of frame
  drawTorso(ctx, offsetX, shoulderY, 26, 56, 44, 48);

  // Left/right arms rising into frame (in standard, one hand pressed near glass/camera side)
  drawLimb(ctx, offsetX - 50, shoulderY + 14, offsetX - 66, shoulderY + 74, 21, PALETTE.gptShell, PALETTE.gptShellDeep);
  drawLimb(ctx, offsetX + 50, shoulderY + 14, offsetX + 68, shoulderY + 72, 21, PALETTE.gptShellShade, PALETTE.gptShellDeep);
  if (!alt) {
    // Hand raised close to the upper-right glass edge
    drawLimb(ctx, offsetX + 68, shoulderY + 72, offsetX + 86, shoulderY - 8, 17, PALETTE.gptShell, PALETTE.gptShellShade);
    for (let i = -2; i <= 2; i++) {
      drawLimb(
        ctx,
        offsetX + 86 + i * 3.2,
        shoulderY - 8,
        offsetX + 90 + i * 5.2,
        shoulderY - 26 - (2 - Math.abs(i)) * 3,
        4.5,
        PALETTE.gptShell,
        PALETTE.gptShellShade,
      );
    }
  }

  // Subtle glowing aura behind faceplate
  drawGlow(ctx, offsetX + twitch * 4, shoulderY - 46, 72, `rgba(220, 240, 255, ${0.14 * pulse})`);

  // Oversized close-up head
  const tilt = (alt ? twitch * 0.25 : -0.14 + twitch * 0.22);
  drawHead(
    ctx,
    offsetX + twitch * 5,
    shoulderY - 44,
    33,
    43,
    tilt,
    0.85 + pulse * 0.25,
    alt ? 0 : 0.16,
    alt ? 0.05 : -0.08,
  );
}

function drawJumpscarePose(ctx: CanvasRenderingContext2D, state: SpriteState): void {
  const p = clamp(state.scareProgress ?? 0.5, 0, 1);
  // Rapid multi-frame lunge + strobing oscillation
  const lunge = 0.72 + Math.min(1, p * 3.2) * 0.55;
  const jitterX = Math.sin(state.time * 68) * 10 + Math.cos(state.time * 41) * 5;
  const jitterY = Math.cos(state.time * 57) * 8;
  const strobe = Math.sin(state.time * 46) > 0 ? 1 : 0.45;

  ctx.save();
  ctx.scale(lunge, lunge);
  ctx.translate(jitterX, jitterY);

  // Crimson breach wash behind GPT
  drawGlow(ctx, 0, -40, 260, `rgba(210, 28, 22, ${0.48 * strobe})`);

  // Back arm pulled back behind shoulder so torso overlaps seamlessly
  drawLimb(ctx, 80, -16, 158, -42, 30, PALETTE.gptShellShade, PALETTE.gptShellDeep);
  drawLimb(ctx, 158, -42, 198, -14, 24, PALETTE.gptShellShade, PALETTE.gptShellDeep);

  // Lunging upper torso
  drawTorso(ctx, 18, -32, 160, 88, 66, 70);

  // Head thrust forward with blinding faceplate flare
  const headTilt = -0.09 + Math.sin(state.time * 38) * 0.12;
  drawHead(ctx, 8, -94, 58, 76, headTilt, 1.4 * strobe, -0.05, 0.04);

  // Horizontal lens flare across faceplate rim
  ctx.save();
  const flare = ctx.createLinearGradient(-220, -90, 240, -90);
  flare.addColorStop(0, "rgba(255,255,255,0)");
  flare.addColorStop(0.35, `rgba(255,230,220,${0.32 * strobe})`);
  flare.addColorStop(0.5, `rgba(255,255,255,${0.85 * strobe})`);
  flare.addColorStop(0.65, `rgba(255,230,220,${0.32 * strobe})`);
  flare.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = flare;
  ctx.fillRect(-220, -95, 460, 10);
  ctx.restore();

  // Giant foreshortened reaching hand lunging at the left foreground (arm -> fingers -> seamless palm)
  const handX = -114 + Math.sin(state.time * 44) * 14;
  const handY = -10 + Math.cos(state.time * 36) * 10;
  drawLimb(ctx, -60, -10, handX + 16, handY + 24, 38, PALETTE.gptShell, PALETTE.gptShellDeep);
  const fingers: Array<[number, number, number, number, number]> = [
    [-22, -10, -76, -56, 15],
    [-12, -22, -48, -98, 16],
    [4, -26, -8, -110, 17],
    [20, -18, 34, -90, 15],
    [24, 6, 62, -26, 14],
  ];
  for (const [fx1, fy1, fx2, fy2, fw] of fingers) {
    drawLimb(ctx, handX + fx1, handY + fy1, handX + fx2, handY + fy2, fw, PALETTE.gptShell, PALETTE.gptShellShade);
  }
  // Sculpted palm blending finger roots
  const palmGrad = ctx.createRadialGradient(handX - 8, handY - 10, 4, handX, handY, 40);
  palmGrad.addColorStop(0, "#eef3f5");
  palmGrad.addColorStop(0.65, PALETTE.gptShell);
  palmGrad.addColorStop(1, PALETTE.gptShellShade);
  ctx.fillStyle = palmGrad;
  ctx.strokeStyle = "rgba(8, 10, 14, 0.72)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(handX, handY, 34, 36, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export const gptSprite: AgentSprite = {
  id: "gpt",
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
