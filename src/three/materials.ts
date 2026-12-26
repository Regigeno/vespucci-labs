import * as THREE from "three";
import { PALETTE, hash1 } from "../gfx/palette";

/**
 * Procedural surfaces. Everything is cached for the life of the page, so scenes
 * can come and go without recompiling shaders or regenerating textures.
 * Textures need a DOM; without one (tests) materials fall back to flat colour.
 */
export type TextureKind = "concrete" | "metal" | "wood" | "asphalt" | "grate" | "hazard" | "fabric" | "clay";

const textures = new Map<string, THREE.Texture | null>();
const materials = new Map<string, THREE.Material>();

export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Tileable value noise. */
function tileNoise(x: number, y: number, cells: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const at = (a: number, b: number) => hash1((((a % cells) + cells) % cells) * 57.3 + (((b % cells) + cells) % cells) * 131.7 + seed);
  return (at(xi, yi) * (1 - ux) + at(xi + 1, yi) * ux) * (1 - uy) + (at(xi, yi + 1) * (1 - ux) + at(xi + 1, yi + 1) * ux) * uy;
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, shade: (x: number, y: number) => number): void {
  const image = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = Math.max(0, Math.min(255, shade(x, y)));
      const i = (y * w + x) * 4;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

function fbm(x: number, y: number, size: number, base: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let cells = base;
  for (let o = 0; o < 4; o++) {
    sum += tileNoise((x / size) * cells, (y / size) * cells, cells, seed + o * 17) * amp;
    amp *= 0.5;
    cells *= 2;
  }
  return sum / 0.9375;
}

const PAINT: Record<TextureKind, (ctx: CanvasRenderingContext2D, w: number, h: number) => void> = {
  concrete(ctx, w, h) {
    grain(ctx, w, h, (x, y) => 150 + fbm(x, y, w, 4, 3) * 95 + (hash1(x * 3.1 + y * 77.7) - 0.5) * 22);
    ctx.strokeStyle = "rgba(20,24,28,0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = "rgba(25,30,34,0.55)";
    for (const [px, py] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) {
      ctx.beginPath();
      ctx.arc(px * w, py * h, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(30,34,36,0.10)";
    for (let i = 0; i < 14; i++) ctx.fillRect(hash1(i * 9.1) * w, 0, 2 + hash1(i * 3.3) * 14, h * (0.3 + hash1(i * 5.7) * 0.7));
  },
  metal(ctx, w, h) {
    grain(ctx, w, h, (x, y) => 178 + (hash1(x * 1.7 + 4) - 0.5) * 34 + (fbm(x, y, w, 4, 41) - 0.5) * 70);
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    for (let i = 0; i < 26; i++) {
      const x = hash1(i * 7.7) * w;
      const y = hash1(i * 2.9) * h;
      ctx.lineWidth = 0.6 + hash1(i) * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (hash1(i * 4.1) - 0.5) * 70, y + (hash1(i * 6.3) - 0.5) * 60);
      ctx.stroke();
    }
  },
  wood(ctx, w, h) {
    grain(ctx, w, h, (x, y) => {
      const wave = Math.sin((y / h) * Math.PI * 2 * 7 + tileNoise((x / w) * 4, (y / h) * 8, 8, 9) * 7);
      return 170 + wave * 24 + (hash1(x * 0.13 + y * 41.3) - 0.5) * 22;
    });
  },
  asphalt(ctx, w, h) {
    grain(ctx, w, h, (x, y) => 120 + fbm(x, y, w, 6, 88) * 90 + (hash1(x * 13.7 + y * 91.1) - 0.5) * 60);
  },
  grate(ctx, w, h) {
    ctx.fillStyle = "#8b9296";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#0b0d0f";
    const n = 8;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) ctx.fillRect((i + 0.16) * (w / n), (j + 0.16) * (h / n), (w / n) * 0.7, (h / n) * 0.7);
  },
  hazard(ctx, w, h) {
    ctx.fillStyle = PALETTE.hazardDark;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.hazardYellow;
    const s = w / 4;
    for (let o = -h; o < w + h; o += s * 2) {
      ctx.beginPath();
      ctx.moveTo(o, h);
      ctx.lineTo(o + s, h);
      ctx.lineTo(o + s + h, 0);
      ctx.lineTo(o + h, 0);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(20,18,14,0.35)";
    for (let i = 0; i < 60; i++) ctx.fillRect(hash1(i * 3.7) * w, hash1(i * 9.9) * h, hash1(i) * 14, hash1(i * 2) * 5);
  },
  clay(ctx, w, h) {
    grain(ctx, w, h, (x, y) => 188 + (fbm(x, y, w, 5, 7) - 0.5) * 110 + (hash1(x * 5.3 + y * 19.7) - 0.5) * 12);
  },
  fabric(ctx, w, h) {
    grain(ctx, w, h, (x, y) => 165 + ((x + y) % 4 < 2 ? 18 : -18) + (hash1(x * 7.1 + y * 3.3) - 0.5) * 40);
  },
};

const TEXTURE_SIZE: Record<TextureKind, number> = { concrete: 512, metal: 256, wood: 256, asphalt: 512, grate: 128, hazard: 128, fabric: 128, clay: 256 };

export function surface(kind: TextureKind): THREE.Texture | null {
  const cached = textures.get(kind);
  if (cached !== undefined) return cached;
  const texture = canvasTexture(TEXTURE_SIZE[kind], TEXTURE_SIZE[kind], PAINT[kind]);
  if (texture) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (texture) texture.userData.shared = true;
  textures.set(kind, texture);
  return texture;
}

export interface MatSpec {
  color: string;
  rough?: number;
  metal?: number;
  tex?: TextureKind;
  /** Bump strength from the same texture. */
  bump?: number;
  emissive?: string;
  glow?: number;
  opacity?: number;
  double?: boolean;
  /** Above 1, the surface keeps its own reflections however dark the room is. For chrome, glass and gloss. */
  env?: number;
}

let reflections: THREE.Texture | null = null;
const reflective = new Set<THREE.MeshStandardMaterial>();

/** Called once the renderer has baked its reflection map. */
export function setReflections(texture: THREE.Texture): void {
  reflections = texture;
  for (const material of reflective) {
    material.envMap = texture;
    material.needsUpdate = true;
  }
}

function create(spec: MatSpec): THREE.MeshStandardMaterial {
  const map = spec.tex ? surface(spec.tex) : null;
  const material = new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: spec.rough ?? 0.8,
    metalness: spec.metal ?? 0,
    emissive: spec.emissive ?? "#000000",
    emissiveIntensity: spec.emissive ? (spec.glow ?? 1) : 0,
    transparent: spec.opacity !== undefined,
    opacity: spec.opacity ?? 1,
    side: spec.double ? THREE.DoubleSide : THREE.FrontSide,
  });
  if (map) {
    material.map = map;
    if (spec.bump) {
      material.bumpMap = map;
      material.bumpScale = spec.bump;
    }
  }
  if ((spec.env ?? 0) > 1) {
    material.envMap = reflections;
    material.envMapIntensity = spec.env! * 0.4;
    reflective.add(material);
  }
  if (spec.opacity !== undefined) material.depthWrite = false;
  return material;
}

/** Shared material. Do not mutate the result; use `ownMat` for anything animated. */
export function mat(spec: MatSpec): THREE.MeshStandardMaterial {
  const key = JSON.stringify(spec);
  let material = materials.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!material) {
    material = create(spec);
    material.userData.shared = true;
    materials.set(key, material);
  }
  return material;
}

/** A private material the caller may animate. */
export function ownMat(spec: MatSpec): THREE.MeshStandardMaterial {
  return create(spec);
}

export const M = {
  concrete: () => mat({ color: "#6d7a83", rough: 0.92, tex: "concrete", bump: 1.2 }),
  concreteDark: () => mat({ color: "#414c54", rough: 0.95, tex: "concrete", bump: 1.2 }),
  floor: () => mat({ color: "#4a5359", rough: 0.55, tex: "concrete", bump: 0.6 }),
  ceiling: () => mat({ color: "#39434a", rough: 0.98, tex: "concrete" }),
  steel: () => mat({ color: "#59656e", rough: 0.45, metal: 0.75, tex: "metal", bump: 0.3 }),
  steelDark: () => mat({ color: "#2a3238", rough: 0.5, metal: 0.7, tex: "metal", bump: 0.3 }),
  steelLight: () => mat({ color: "#9aa6ae", rough: 0.35, metal: 0.85, tex: "metal" }),
  black: () => mat({ color: "#0d1012", rough: 0.6 }),
  rubber: () => mat({ color: "#14171a", rough: 0.85 }),
  plastic: () => mat({ color: "#20262b", rough: 0.5 }),
  beige: () => mat({ color: "#8f8979", rough: 0.55 }),
  paper: () => mat({ color: "#cfc8b6", rough: 0.95 }),
  wood: () => mat({ color: "#7a5334", rough: 0.6, tex: "wood" }),
  woodDark: () => mat({ color: "#4b3120", rough: 0.55, tex: "wood" }),
  hazard: () => mat({ color: "#ffffff", rough: 0.7, tex: "hazard" }),
  grate: () => mat({ color: "#5d666c", rough: 0.55, metal: 0.6, tex: "grate", bump: 1.5 }),
  brass: () => mat({ color: "#a98544", rough: 0.35, metal: 0.9 }),
  glass: () => mat({ color: "#9fc4cf", rough: 0.08, metal: 0.1, opacity: 0.13, double: true, env: 1.6 }),
  led: (color: string) => mat({ color: "#000000", emissive: color, glow: 1.6 }),
  lamp: (color: string, glow = 2.2) => mat({ color: "#111111", emissive: color, glow }),
};

/** Radial falloff used by every glow sprite. */
export function glowTexture(): THREE.Texture | null {
  const cached = textures.get("glow");
  if (cached !== undefined) return cached;
  const texture = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.22, "rgba(255,255,255,0.42)");
    g.addColorStop(0.55, "rgba(255,255,255,0.09)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  if (texture) texture.userData.shared = true;
  textures.set("glow", texture);
  return texture;
}

export function glow(color: string, size: number, opacity = 0.6): THREE.Sprite {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

/** Soft volumetric beam hanging below a lamp. Origin is the lamp; it points down -Y. */
export function lightCone(color: string, topRadius: number, bottomRadius: number, height: number, strength = 0.25): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 32, 1, true);
  geometry.translate(0, -height / 2, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uHeight: { value: height } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH; uniform float uHeight;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vH = -position.y/uHeight; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying float vH; uniform vec3 uColor; uniform float uStrength;
      void main(){ float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.8); float fade = pow(1.0 - clamp(vH,0.0,1.0), 1.4); gl_FragColor = vec4(uColor * rim * fade * uStrength, 1.0); }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 5;
  return mesh;
}

/** Printed sign or label with its own canvas. */
export function label(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: { px?: number; glow?: number } = {},
): THREE.Mesh {
  const px = opts.px ?? 512;
  const texture = canvasTexture(px, Math.max(2, Math.round((px * h) / w)), draw);
  const material = opts.glow
    ? new THREE.MeshStandardMaterial({ color: "#000000", emissive: "#ffffff", emissiveMap: texture, emissiveIntensity: opts.glow, roughness: 0.4 })
    : new THREE.MeshStandardMaterial({ map: texture, roughness: 0.85 });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
}
