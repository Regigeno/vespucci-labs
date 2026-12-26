import { drawHazardStripes, drawSurfaceGrain } from "../palette2d";

let cachedSealUrl: string | null = null;

/**
 * Generates a procedural brushed-steel blast shutter texture data URL with
 * riveted horizontal armor slats and hazard chevron lower band.
 * Used by both `OfficeView` (.seal-shutter) and `Terminal` (.seal-door-panel).
 */
export function getSealTextureDataUrl(): string {
  if (cachedSealUrl) return cachedSealUrl;
  if (typeof document === "undefined") return "";

  const w = 384;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Base brushed dark industrial steel gradient
  const base = ctx.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, "#37424a");
  base.addColorStop(0.5, "#283138");
  base.addColorStop(1, "#1b2227");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Horizontal interlocking blast door ribs
  const slatCount = 8;
  const slatH = (h - 54) / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const y = i * slatH;
    const grad = ctx.createLinearGradient(0, y, 0, y + slatH);
    grad.addColorStop(0, "#46535d");
    grad.addColorStop(0.14, "#313b43");
    grad.addColorStop(0.84, "#232b31");
    grad.addColorStop(1, "#12171b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, w, slatH);

    // Subtle vertical reinforcement weld seams & bolts
    ctx.fillStyle = "#181f24";
    for (const bx of [22, 54, w - 54, w - 22]) {
      ctx.beginPath();
      ctx.arc(bx, y + slatH * 0.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(180, 200, 215, 0.28)";
      ctx.beginPath();
      ctx.arc(bx - 1, y + slatH * 0.5 - 1, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#181f24";
    }
  }

  // Subtle vertical brushed streaks
  ctx.fillStyle = "rgba(210, 228, 240, 0.035)";
  for (let x = 0; x < w; x += 5) {
    ctx.fillRect(x, 0, 1.5, h - 54);
  }

  // Stenciled bulkhead code in center
  ctx.fillStyle = "rgba(215, 224, 226, 0.22)";
  ctx.font = "700 26px monospace";
  ctx.textAlign = "center";
  ctx.fillText("SEAL B2-07", w * 0.5, h * 0.46);
  ctx.font = "600 13px monospace";
  ctx.fillText("THERMAL CONTAINMENT LOCK", w * 0.5, h * 0.51);

  // Lower hazard chevron bumper strip
  drawHazardStripes(ctx, 0, h - 54, w, 54, 22);
  ctx.strokeStyle = "#0e1215";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  drawSurfaceGrain(ctx, w, h, 0.28);

  cachedSealUrl = canvas.toDataURL("image/png");
  return cachedSealUrl;
}
