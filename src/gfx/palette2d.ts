/**
 * Natural stylized 2D palette & drawing helpers for Vespucci Labs.
 *
 * Uses grounded, painterly architectural tones (cool slate concrete, warm
 * tungsten/fluorescent washes, muted industrial steel, organic surface grain)
 * rather than flat neon vectors or photorealistic JPEGs.
 */

export const PALETTE = {
  // Architectural surfaces
  ink: "#090b0e",
  deepShadow: "#0e1318",
  concreteDark: "#1b2229",
  concreteMid: "#29333c",
  concreteLight: "#3b4650",
  concreteWarm: "#48453d",
  steelDark: "#1c242b",
  steelMid: "#2f3a44",
  steelLight: "#53616e",
  steelHighlight: "#7b8a97",
  glassTint: "rgba(128, 164, 178, 0.14)",
  glassEdge: "rgba(182, 214, 224, 0.24)",

  // Lighting
  fluoroCore: "#e4f2f8",
  fluoroGlow: "rgba(176, 216, 232, 0.28)",
  warmLamp: "#f2c683",
  warmGlow: "rgba(242, 188, 108, 0.24)",
  hazardYellow: "#b8902e",
  hazardDark: "#191c1e",
  alertRed: "#e34a3c",
  alertGlow: "rgba(232, 74, 60, 0.35)",
  okGreen: "#64d88c",
  ledGreen: "#5be38c",
  ledAmber: "#f0b44c",

  // Agent signature materials
  gptShell: "#d9dfe2",
  gptShellShade: "#96a1a8",
  gptShellDeep: "#5a656e",
  gptFace: "#0a0d11",
  gptRim: "#eef6fa",

  geminiChrome: "#a9bac6",
  geminiShade: "#5a6d7b",
  geminiDeep: "#25313b",
  geminiCyan: "#7be3ff",
  geminiAura: "rgba(120, 216, 255, 0.22)",

  claudeClay: "#be764c",
  claudeShade: "#814829",
  claudeDeep: "#432212",
  claudeVisor: "#ffbe68",

  grokShell: "#2c3138",
  grokScreen: "#11161b",
  grokChalk: "#eef3f4",

  museIvory: "#dcd3c3",
  museShade: "#9d927f",
  museDeep: "#524a3d",
  museWood: "#4a3322",
  museWoodLight: "#6f4d34",

  nemoOlive: "#2b3830",
  nemoDark: "#18201b",
  nemoCopper: "#9c6239",
  nemoCopperLight: "#c88652",
  nemoLed: "#52f086",

  inkBlack: "#0e0d12",
  inkGloss: "#312d3f",
  inkHighlight: "#5c5373",
  inkViolet: "#b96aff",
} as const;

/** Deterministic pseudo-random number in [0, 1) from an integer seed. */
export function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Smooth 1D value noise for subtle flicker and organic sway. */
export function valueNoise(t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i) * (1 - u) + hash1(i + 1) * u;
}

/** Clamp a number to [min, max]. */
export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Linear interpolation. */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Cached offscreen grain pattern so natural textured washes stay fast at 60fps. */
let cachedGrain: HTMLCanvasElement | null = null;

export function getGrainCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  if (cachedGrain) return cachedGrain;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d");
  if (!g) return null;
  const img = g.createImageData(128, 128);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.floor(hash1(i * 0.25 + 7) * 255);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 28;
  }
  g.putImageData(img, 0, 0);
  cachedGrain = c;
  return c;
}

/** Overlay subtle painterly surface grain across a region. */
export function drawSurfaceGrain(ctx: CanvasRenderingContext2D, w: number, h: number, alpha = 0.22): void {
  const grain = getGrainCanvas();
  if (!grain) return;
  const pat = ctx.createPattern(grain, "repeat");
  if (!pat) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** Soft volumetric ceiling/spot light cone. */
export function drawLightCone(
  ctx: CanvasRenderingContext2D,
  topX: number,
  topY: number,
  topHalfW: number,
  bottomY: number,
  bottomHalfW: number,
  colorInner: string,
  colorOuter = "rgba(0,0,0,0)",
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(topX, topY, topX, bottomY);
  grad.addColorStop(0, colorInner);
  grad.addColorStop(1, colorOuter);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(topX - topHalfW, topY);
  ctx.lineTo(topX + topHalfW, topY);
  ctx.lineTo(topX + bottomHalfW, bottomY);
  ctx.lineTo(topX - bottomHalfW, bottomY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Soft radial glow pool (for visors, lamps, beacons, floor bounce). */
export function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner: string,
  outer = "rgba(0,0,0,0)",
): void {
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw a capsule limb segment with painterly shading and subtle outline. */
export function drawLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  fill: string,
  shade: string,
  outline = "rgba(8, 11, 14, 0.55)",
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const midX = (x1 + x2) * 0.5;
  const midY = (y1 + y2) * 0.5;

  const grad = ctx.createLinearGradient(
    midX - nx * width * 0.5,
    midY - ny * width * 0.5,
    midX + nx * width * 0.5,
    midY + ny * width * 0.5,
  );
  grad.addColorStop(0, fill);
  grad.addColorStop(0.65, fill);
  grad.addColorStop(1, shade);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = width + 2;
  ctx.strokeStyle = outline;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.lineWidth = width;
  ctx.strokeStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/** Draw diagonal industrial hazard stripes inside a clipped rect. */
export function drawHazardStripes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  stripeW = 14,
  yellow: string = PALETTE.hazardYellow,
  dark: string = PALETTE.hazardDark,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = dark;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = yellow;
  const span = w + h + stripeW * 2;
  for (let offset = -h; offset < span; offset += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x + offset, y + h);
    ctx.lineTo(x + offset + stripeW, y + h);
    ctx.lineTo(x + offset + stripeW + h, y);
    ctx.lineTo(x + offset + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Grounded contact shadow ellipse under an entity's feet. */
export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.55,
): void {
  ctx.save();
  const grad = ctx.createRadialGradient(x, y, rx * 0.1, x, y, rx);
  grad.addColorStop(0, `rgba(4, 6, 9, ${alpha})`);
  grad.addColorStop(0.65, `rgba(4, 6, 9, ${alpha * 0.45})`);
  grad.addColorStop(1, "rgba(4, 6, 9, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw a rounded rectangle path. */
export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}
