/** Shared colours and small numeric helpers for the 3D facility. */
export const PALETTE = {
  hazardYellow: "#b8902e",
  hazardDark: "#191c1e",
  alertRed: "#e34a3c",
  ledGreen: "#5be38c",
  ledAmber: "#f0b44c",

  gptShell: "#d9dfe2",
  gptFace: "#0a0d11",
  gptRim: "#eef6fa",

  geminiChrome: "#b7c6d1",
  geminiCyan: "#3fcdf6",

  claudeClay: "#be764c",
  claudeShade: "#814829",
  claudeDeep: "#432212",
  claudeVisor: "#ff9a34",

  grokShell: "#2c3138",
  grokScreen: "#11161b",
  grokChalk: "#eef3f4",

  museIvory: "#dcd3c3",
  museDeep: "#2b251e",
  museWood: "#4a3322",
  museWoodLight: "#6f4d34",

  nemoOlive: "#33433a",
  nemoDark: "#18201b",
  nemoCopper: "#b06c3c",
  nemoLed: "#26e06a",

  inkBlack: "#0e0d12",
  inkGloss: "#1d1a26",
  inkViolet: "#9238ff",
} as const;

/** Deterministic pseudo-random number in [0, 1) from a seed. */
export function hash1(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Smooth 1D value noise for flicker and sway. */
export function valueNoise(t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i) * (1 - u) + hash1(i + 1) * u;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smooth(a: number, b: number, t: number): number {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
}

/** Frame-rate independent approach factor. */
export function damp(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * dt);
}
