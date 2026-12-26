import {
  PALETTE,
  drawGlow,
  drawLightCone,
  drawSurfaceGrain,
  hash1,
  roundRect,
} from "../palette2d";

/**
 * Stylized 2D Canvas renderers for Vespucci Labs' exterior & cutscene scenes:
 * - `drawFacilityExterior`: TitleScene & ShiftCompleteScene rainy brutalist lab exterior.
 * - `drawCutsceneApproach`: Cutscene shotA — walking up the wet concrete approach toward the glowing entrance (aligned to zoom origin 76.6% 59%).
 * - `drawCutsceneDoor`: Cutscene shotB — heavy steel facility entry door with keycard reader aligned to .cs-reader (50.1%, 44%).
 */

export function drawFacilityExterior(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  dawnWarmth = 0,
): void {
  // Stormy night (or warm dawn on ShiftComplete) sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  if (dawnWarmth > 0.1) {
    sky.addColorStop(0, "#1c2633");
    sky.addColorStop(0.55, "#4d4347");
    sky.addColorStop(1, "#a67554");
  } else {
    sky.addColorStop(0, "#080d12");
    sky.addColorStop(0.55, "#121d26");
    sky.addColorStop(1, "#1c2b34");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Drifting storm cloud bands
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 340 + time * (4 + i * 1.4)) % (w + 460)) - 230;
    const cy = 70 + (i % 3) * 78;
    drawGlow(ctx, cx, cy, 240, dawnWarmth > 0.1 ? "rgba(214, 154, 114, 0.14)" : "rgba(110, 145, 165, 0.08)");
  }
  ctx.restore();

  // Distant pine ridge / tree silhouettes
  ctx.fillStyle = "#0b1116";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  for (let x = 0; x <= w; x += 28) {
    const peak = Math.sin(x * 0.025) * 18 + hash1(x * 0.13) * 34;
    ctx.lineTo(x, h * 0.56 - peak);
  }
  ctx.lineTo(w, h * 0.66);
  ctx.lineTo(0, h * 0.66);
  ctx.closePath();
  ctx.fill();

  // Brutalist concrete Vespucci Labs facility complex (right-weighted so Title logo on left has clean negative space)
  const bx = w * 0.44;
  const by = h * 0.26;
  const bw = w * 0.48;
  const bh = h * 0.4;

  // Main upper tower block
  const bldgGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
  bldgGrad.addColorStop(0, "#1d262e");
  bldgGrad.addColorStop(0.55, "#151c22");
  bldgGrad.addColorStop(1, "#0d1216");
  ctx.fillStyle = bldgGrad;
  ctx.strokeStyle = "#080b0e";
  ctx.lineWidth = 3;
  ctx.fillRect(bx + 70, by, bw * 0.72, bh);
  ctx.strokeRect(bx + 70, by, bw * 0.72, bh);

  // Lower horizontal bunker wing
  ctx.fillStyle = "#182027";
  ctx.fillRect(bx, by + bh * 0.36, bw, bh * 0.64);
  ctx.strokeRect(bx, by + bh * 0.36, bw, bh * 0.64);

  // Concrete structural fins
  ctx.fillStyle = "#11171c";
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(bx + 90 + i * 74, by + 18, 12, bh - 18);
  }

  // Rooftop communications mast + blinking red aviation beacon
  const mastX = bx + bw * 0.66;
  ctx.strokeStyle = "#26313a";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mastX, by);
  ctx.lineTo(mastX, by - 95);
  ctx.moveTo(mastX - 18, by - 45);
  ctx.lineTo(mastX + 18, by - 45);
  ctx.stroke();

  const blink = Math.sin(time * 2.2) > 0.1 ? 1 : 0.2;
  drawGlow(ctx, mastX, by - 95, 28, `rgba(235, 62, 52, ${0.55 * blink})`);
  ctx.fillStyle = `rgba(255, 92, 80, ${blink})`;
  ctx.beginPath();
  ctx.arc(mastX, by - 95, 4, 0, Math.PI * 2);
  ctx.fill();

  // Glowing facility windows (a few warm amber/cool fluorescent monitoring rooms lit at night)
  const litWindows: Array<[number, number, number, number, string]> = [
    [bx + 114, by + 56, 52, 22, "rgba(182, 226, 238, 0.42)"],
    [bx + 188, by + 56, 52, 22, "rgba(182, 226, 238, 0.24)"],
    [bx + 336, by + 56, 52, 22, "rgba(246, 198, 120, 0.52)"],
    [bx + 188, by + 112, 52, 22, "rgba(182, 226, 238, 0.36)"],
    [bx + 262, by + 112, 52, 22, "rgba(246, 198, 120, 0.48)"],
    [bx + 54, by + 182, 64, 24, "rgba(176, 222, 236, 0.38)"],
    [bx + 430, by + 182, 76, 24, "rgba(176, 222, 236, 0.3)"],
  ];
  for (const [wx, wy, ww, wh, col] of litWindows) {
    ctx.fillStyle = col;
    ctx.fillRect(wx, wy, ww, wh);
    drawGlow(ctx, wx + ww * 0.5, wy + wh * 0.5, 46, col.replace(/[\d.]+\)$/, "0.12)"));
  }

  // Illuminated facility entrance overhang + warm doorway beacon
  const entryX = bx + bw * 0.44;
  const entryY = by + bh - 62;
  ctx.fillStyle = "#222c34";
  ctx.fillRect(entryX - 58, entryY - 12, 116, 14);
  drawLightCone(ctx, entryX, entryY + 2, 42, h * 0.86, 130, "rgba(245, 206, 138, 0.22)");
  ctx.fillStyle = "rgba(248, 224, 178, 0.75)";
  ctx.fillRect(entryX - 24, entryY + 4, 48, 58);

  // Wet asphalt parking lot / courtyard foreground with vertical reflections
  const ground = ctx.createLinearGradient(0, h * 0.65, 0, h);
  ground.addColorStop(0, "#10171c");
  ground.addColorStop(0.5, "#141d23");
  ground.addColorStop(1, "#090d10");
  ctx.fillStyle = ground;
  ctx.fillRect(0, h * 0.65, w, h * 0.35);

  // Shimmering rain-wet puddle reflection under the entrance light
  const shimmer = 0.85 + 0.15 * Math.sin(time * 3.2);
  drawGlow(ctx, entryX, h * 0.77, 165, `rgba(240, 195, 125, ${0.14 * shimmer})`);
  drawGlow(ctx, bx + 260, h * 0.74, 150, `rgba(150, 206, 226, ${0.08 * shimmer})`);

  // Wet lamp-post on far right
  const poleX = w * 0.88;
  ctx.strokeStyle = "#182026";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(poleX, h * 0.78);
  ctx.lineTo(poleX, h * 0.36);
  ctx.lineTo(poleX - 36, h * 0.36);
  ctx.stroke();
  drawLightCone(ctx, poleX - 36, h * 0.37, 10, h * 0.88, 140, "rgba(235, 210, 165, 0.16)");
  drawGlow(ctx, poleX - 36, h * 0.37, 28, "rgba(255, 232, 188, 0.68)");

  drawSurfaceGrain(ctx, w, h, 0.2);
}

/**
 * Cutscene Shot A — Wet walkway approach leading toward Vespucci Labs' lit
 * security entrance centered around (76.6%, 59%) to match CutsceneScene's zoom origin.
 */
export function drawCutsceneApproach(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
): void {
  // Deep rainy night sky
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  sky.addColorStop(0, "#080d12");
  sky.addColorStop(1, "#18242d");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Horizon trees on left
  ctx.fillStyle = "#0a1014";
  ctx.beginPath();
  ctx.moveTo(0, h * 0.58);
  for (let x = 0; x <= w * 0.55; x += 26) {
    ctx.lineTo(x, h * 0.44 - hash1(x * 0.17) * 58);
  }
  ctx.lineTo(w * 0.55, h * 0.62);
  ctx.lineTo(0, h * 0.62);
  ctx.closePath();
  ctx.fill();

  // Facility concrete wall angling from right foreground toward vanishing entrance (76.6%, 59%)
  const targetX = w * 0.766;
  const targetY = h * 0.59;

  ctx.fillStyle = "#172027";
  ctx.strokeStyle = "#090d10";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.42, h * 0.2);
  ctx.lineTo(w, h * 0.12);
  ctx.lineTo(w, h * 0.74);
  ctx.lineTo(w * 0.42, h * 0.64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Concrete architectural seams
  ctx.strokeStyle = "rgba(8, 12, 16, 0.55)";
  ctx.lineWidth = 2;
  for (let i = 1; i <= 6; i++) {
    const x = w * (0.42 + i * 0.095);
    ctx.beginPath();
    ctx.moveTo(x, h * 0.16);
    ctx.lineTo(x, h * 0.72);
    ctx.stroke();
  }

  // Wet concrete walkway receding directly toward the lit entrance
  const walkGrad = ctx.createLinearGradient(0, h * 0.6, 0, h);
  walkGrad.addColorStop(0, "#121a20");
  walkGrad.addColorStop(1, "#1d272f");
  ctx.fillStyle = walkGrad;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Illuminated walkway curbs leading eye toward (targetX, targetY)
  ctx.fillStyle = "#222e36";
  ctx.beginPath();
  ctx.moveTo(targetX - 54, h * 0.65);
  ctx.lineTo(targetX + 54, h * 0.65);
  ctx.lineTo(w * 0.96, h);
  ctx.lineTo(w * 0.14, h);
  ctx.closePath();
  ctx.fill();

  // Security entrance canopy + glowing doorway centered at (targetX, targetY)
  ctx.fillStyle = "#242e36";
  ctx.fillRect(targetX - 96, targetY - 82, 192, 16);
  const lampFlicker = 0.88 + 0.12 * Math.sin(time * 5.2);
  drawLightCone(ctx, targetX, targetY - 66, 62, h * 0.92, 185, `rgba(246, 206, 138, ${0.26 * lampFlicker})`);

  // Recessed steel entrance door
  ctx.fillStyle = "#11171c";
  ctx.strokeStyle = "#394650";
  ctx.lineWidth = 3;
  ctx.fillRect(targetX - 52, targetY - 66, 104, 134);
  ctx.strokeRect(targetX - 52, targetY - 66, 104, 134);

  // Small security window glow + red badge reader dot
  ctx.fillStyle = "rgba(210, 236, 240, 0.48)";
  ctx.fillRect(targetX - 24, targetY - 46, 48, 34);
  ctx.fillStyle = PALETTE.alertRed;
  ctx.beginPath();
  ctx.arc(targetX + 64, targetY - 8, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Warm rain reflection streak down the wet walkway
  drawGlow(ctx, targetX, h * 0.78, 170, "rgba(244, 198, 128, 0.16)");

  // Chain-link security fence silhouette along left foreground
  ctx.strokeStyle = "rgba(10, 14, 18, 0.85)";
  ctx.lineWidth = 5;
  for (let fx = 70; fx < w * 0.44; fx += 140) {
    ctx.beginPath();
    ctx.moveTo(fx, h * 0.34);
    ctx.lineTo(fx, h);
    ctx.stroke();
  }
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.4);
  ctx.lineTo(w * 0.44, h * 0.52);
  ctx.stroke();

  drawSurfaceGrain(ctx, w, h, 0.22);
}

/**
 * Cutscene Shot B — Close-up of the heavy steel security entrance door.
 * Keycard badge reader box is placed right at (50.1%, 44%) to match `.cs-reader` in CutsceneScene.
 */
export function drawCutsceneDoor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
): void {
  // Concrete entryway wall
  const wallGrad = ctx.createLinearGradient(0, 0, w, h);
  wallGrad.addColorStop(0, "#1c242a");
  wallGrad.addColorStop(0.5, "#253038");
  wallGrad.addColorStop(1, "#12181d");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Overhead wet canopy soffit & warm entrance downlight
  ctx.fillStyle = "#10161a";
  ctx.fillRect(0, 0, w, h * 0.12);
  const pulse = 0.88 + 0.12 * Math.sin(time * 4.1);
  drawLightCone(ctx, w * 0.64, h * 0.11, 90, h, 460, `rgba(225, 240, 244, ${0.22 * pulse})`);

  // Heavy industrial steel door leaf on right half (x: 54%..88%)
  const dx = w * 0.54;
  const dy = h * 0.15;
  const dw = w * 0.34;
  const dh = h * 0.85;

  // Steel door frame
  ctx.fillStyle = "#182026";
  ctx.fillRect(dx - 24, dy - 20, dw + 48, dh + 20);

  const doorGrad = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
  doorGrad.addColorStop(0, "#313d46");
  doorGrad.addColorStop(0.5, "#242e35");
  doorGrad.addColorStop(1, "#171e23");
  ctx.fillStyle = doorGrad;
  ctx.strokeStyle = "#0c1014";
  ctx.lineWidth = 4;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.strokeRect(dx, dy, dw, dh);

  // Reinforced viewing pane showing dim hallway interior
  const wx = dx + dw * 0.24;
  const wy = dy + h * 0.12;
  const ww = dw * 0.52;
  const wh = h * 0.26;
  ctx.fillStyle = "#0e151a";
  ctx.strokeStyle = "#12181c";
  ctx.lineWidth = 8;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.strokeRect(wx, wy, ww, wh);

  // Faint fluorescent strip visible deep inside lobby
  ctx.fillStyle = "rgba(186, 224, 232, 0.32)";
  ctx.fillRect(wx + ww * 0.28, wy + 22, ww * 0.44, 10);
  drawGlow(ctx, wx + ww * 0.5, wy + wh * 0.4, 95, "rgba(165, 214, 226, 0.15)");

  // Heavy steel push handle
  ctx.fillStyle = "#5a6872";
  ctx.strokeStyle = "#12171b";
  ctx.lineWidth = 3;
  roundRect(ctx, dx + 38, dy + h * 0.48, 22, 130, 6);
  ctx.fill();
  ctx.stroke();

  // Facility plaque to the left of the door
  ctx.fillStyle = "#192026";
  ctx.strokeStyle = "#3c4852";
  ctx.lineWidth = 2;
  ctx.fillRect(w * 0.2, h * 0.28, 280, 106);
  ctx.strokeRect(w * 0.2, h * 0.28, 280, 106);
  ctx.fillStyle = "rgba(225, 234, 236, 0.65)";
  ctx.font = "600 18px monospace";
  ctx.fillText("VESPUCCI LABS", w * 0.22, h * 0.33);
  ctx.fillStyle = "rgba(180, 198, 206, 0.45)";
  ctx.font = "500 13px monospace";
  ctx.fillText("SECTOR B2 · STAFF ONLY", w * 0.22, h * 0.365);

  // Keycard badge reader housing centered on .cs-reader (left: 50.1%, top: 44%)
  const rx = w * 0.506;
  const ry = h * 0.448;
  ctx.fillStyle = "#151a1f";
  ctx.strokeStyle = "#3a454f";
  ctx.lineWidth = 3;
  roundRect(ctx, rx - 34, ry - 48, 68, 128, 8);
  ctx.fill();
  ctx.stroke();

  // RFID scan pad graphic below LED dot
  ctx.strokeStyle = "rgba(165, 188, 200, 0.28)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rx, ry + 32, 14, -0.8, 0.8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx, ry + 32, 22, -0.8, 0.8);
  ctx.stroke();

  drawSurfaceGrain(ctx, w, h, 0.22);
}
