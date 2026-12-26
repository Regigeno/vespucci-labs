import * as THREE from "three";
import { PALETTE, hash1 } from "../../gfx/palette";
import type { Kit, V3 } from "../kit";
import { M, label, mat } from "../materials";

/** Set dressing shared by the facility and the overtime rooms. Each draws into the caller's kit. */

export function rack(k: Kit, pos: V3, yaw: number, seed: number, h = 2.1): void {
  k.at(pos, yaw, () => {
    k.box(M.steelDark(), 0.7, h, 0.62, [0, h / 2, -0.04]);
    for (const x of [-0.33, 0.33]) k.box(M.black(), 0.05, h, 0.06, [x, h / 2, 0.29]);
    const rows = Math.floor((h - 0.16) / 0.115);
    for (let i = 0; i < rows; i++) {
      const y = 0.14 + i * 0.115;
      const roll = hash1(seed * 31 + i * 7.7);
      if (roll < 0.14) continue;
      k.box(roll > 0.6 ? M.plastic() : M.black(), 0.6, 0.1, 0.05, [0, y, 0.27]);
      const colors = [PALETTE.ledGreen, PALETTE.ledGreen, PALETTE.ledAmber, "#58b9ff"];
      const n = 1 + Math.floor(hash1(seed + i * 3.1) * 4);
      for (let j = 0; j < n; j++) k.box(M.led(colors[Math.floor(hash1(seed * 5 + i * 11 + j) * 4)]), 0.012, 0.008, 0.006, [0.25 - j * 0.028, y + 0.02, 0.297]);
      if (roll > 0.75) for (let j = 0; j < 7; j++) k.box(M.black(), 0.03, 0.05, 0.006, [-0.22 + j * 0.05, y, 0.297]);
    }
  });
}

/** Boxy CRT facing +Z with its base at `pos`. Returns where a screen plane belongs, in the kit's frame. */
export function crt(k: Kit, pos: V3, yaw: number, w = 0.5, shell: THREE.Material = M.beige()): void {
  const h = w * 0.82;
  k.at(pos, yaw, () => {
    k.round(M.plastic(), w * 0.5, 0.03, w * 0.5, 0.01, [0, 0.015, 0]);
    k.round(shell, w, h, w * 0.5, 0.03, [0, 0.03 + h / 2, 0.02]);
    k.round(shell, w * 0.74, h * 0.76, w * 0.5, 0.05, [0, 0.03 + h / 2, -w * 0.3]);
    k.round(M.black(), w * 0.86, h * 0.76, 0.03, 0.02, [0, 0.03 + h * 0.54, w * 0.26]);
    k.box(M.led(PALETTE.ledGreen), 0.012, 0.006, 0.004, [w * 0.4, 0.03 + h * 0.07, w * 0.272]);
  });
}

export function pipe(k: Kit, from: V3, to: V3, r = 0.05, material: THREE.Material = M.steel()): void {
  const a = new THREE.Vector3(...from);
  const d = new THREE.Vector3(...to).sub(a);
  const length = d.length();
  const g = new THREE.CylinderGeometry(r, r, length, 12);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  const mid = a.addScaledVector(d, 0.5);
  k.add(g, material, [mid.x, mid.y, mid.z]);
}

export function stool(k: Kit, pos: V3, h = 0.44, seat: THREE.Material = M.woodDark()): void {
  k.at(pos, 0, () => {
    k.cyl(seat, 0.18, 0.18, 0.045, [0, h - 0.022, 0]);
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      pipe(k, [Math.cos(a) * 0.12, h - 0.04, Math.sin(a) * 0.12], [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17], 0.013, M.steelDark());
    }
  });
}

/** Swivel chair, back toward -Z. */
export function chair(k: Kit, pos: V3, yaw: number): void {
  k.at(pos, yaw, () => {
    const cloth = mat({ color: "#23282c", rough: 0.95, tex: "fabric" });
    k.round(cloth, 0.48, 0.08, 0.46, 0.035, [0, 0.47, 0]);
    k.round(cloth, 0.44, 0.52, 0.07, 0.035, [0, 0.86, -0.24], [-6, 0, 0]);
    k.cyl(M.steelDark(), 0.025, 0.025, 0.36, [0, 0.27, 0]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      pipe(k, [0, 0.1, 0], [Math.cos(a) * 0.28, 0.06, Math.sin(a) * 0.28], 0.016, M.black());
      k.ball(M.rubber(), 0.032, [Math.cos(a) * 0.29, 0.032, Math.sin(a) * 0.29]);
    }
  });
}

/** Upright piano. The keyboard faces +Z. Returns the key-bed height. */
export function piano(k: Kit, pos: V3, yaw: number, lid = true): number {
  const wood = mat({ color: PALETTE.museWood, rough: 0.34, tex: "wood" });
  const light = mat({ color: PALETTE.museWoodLight, rough: 0.4, tex: "wood" });
  const ivory = mat({ color: "#e4dcc8", rough: 0.35 });
  k.at(pos, yaw, () => {
    k.box(wood, 1.46, 1.18, 0.3, [0, 0.62, -0.2]);
    if (lid) k.box(light, 1.52, 0.035, 0.38, [0, 1.225, -0.18]);
    k.box(wood, 1.46, 0.1, 0.34, [0, 0.64, 0.1]);
    for (const x of [-0.71, 0.71]) {
      k.box(light, 0.05, 0.24, 0.36, [x, 0.72, 0.1]);
      k.box(light, 0.07, 0.6, 0.07, [x, 0.3, 0.22]);
    }
    k.box(light, 1.2, 0.36, 0.018, [0, 0.96, -0.04]);
    k.box(light, 0.6, 0.018, 0.09, [0, 0.92, 0]);
    k.box(M.paper(), 0.24, 0.3, 0.004, [-0.13, 1.08, 0.012], [-9, 0, 2]);
    k.box(M.paper(), 0.24, 0.3, 0.004, [0.13, 1.08, 0.012], [-9, 0, -1]);
    for (let i = 0; i < 36; i++) {
      k.box(ivory, 0.0345, 0.02, 0.15, [-0.63 + i * 0.036, 0.7, 0.16]);
      if (![2, 6].includes(i % 7)) k.box(M.black(), 0.019, 0.022, 0.095, [-0.612 + i * 0.036, 0.718, 0.13]);
    }
    for (const x of [-0.12, 0, 0.12]) k.box(M.brass(), 0.05, 0.015, 0.1, [x, 0.07, 0]);
    k.box(wood, 1.4, 0.08, 0.36, [0, 0.04, -0.17]);
  });
  return 0.71;
}

export function cctv(k: Kit, pos: V3, yaw: number): void {
  k.at(pos, yaw, () => {
    k.round(M.plastic(), 0.09, 0.09, 0.2, 0.02, [0, 0, 0]);
    k.cyl(M.black(), 0.032, 0.036, 0.04, [0, 0, 0.115], [90, 0, 0]);
    k.box(M.led(PALETTE.alertRed), 0.008, 0.008, 0.004, [0.03, 0.03, 0.101]);
    pipe(k, [0, 0.04, -0.06], [0, 0.2, -0.1], 0.013, M.steelDark());
  });
}

/** Recessed fluorescent fitting. The tube is returned separately when it needs to flicker. */
export function tubeFitting(k: Kit, pos: V3, yaw: number, length = 1.3, lit = true): void {
  k.at(pos, yaw, () => {
    k.box(M.steelLight(), length + 0.1, 0.05, 0.2, [0, 0, 0]);
    if (lit) for (const z of [-0.05, 0.05]) k.cyl(M.lamp("#dff2ff", 1.8), 0.016, 0.016, length, [0, -0.035, z], [0, 0, 90], 8);
  });
}

export function sheetMetal(k: Kit, pos: V3, length: number, axis: "x" | "z", r = 0.17): void {
  k.at(pos, axis === "x" ? 90 : 0, () => {
    k.cyl(M.steelLight(), r, r, length, [0, 0, 0], [90, 0, 0], 16);
    for (let i = 0; i <= length; i += 1.1) k.cyl(M.steel(), r + 0.018, r + 0.018, 0.05, [0, 0, -length / 2 + i], [90, 0, 0], 16);
  });
}

export function sign(text: string, w: number, h: number, opts: { fg?: string; bg?: string; glow?: number; size?: number; sub?: string } = {}): THREE.Mesh {
  return label(
    w,
    h,
    (ctx, W, H) => {
      ctx.fillStyle = opts.bg ?? "#d8d2c2";
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = ctx.fillStyle = opts.fg ?? "#1a1d1f";
      ctx.lineWidth = H * 0.03;
      ctx.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const size = H * (opts.size ?? 0.5);
      ctx.font = `700 ${size}px "Helvetica Neue", Arial, sans-serif`;
      ctx.fillText(text, W / 2, opts.sub ? H * 0.4 : H / 2, W * 0.9);
      if (opts.sub) {
        ctx.font = `500 ${size * 0.36}px "Helvetica Neue", Arial, sans-serif`;
        ctx.fillText(opts.sub, W / 2, H * 0.76, W * 0.86);
      }
    },
    { px: 384, glow: opts.glow },
  );
}

/** Loose dust in a lit room. */
export function dustMotes(count: number, min: V3, max: V3): THREE.Points {
  const p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) for (let a = 0; a < 3; a++) p[i * 3 + a] = min[a] + hash1(i * 7.3 + a * 91.1) * (max[a] - min[a]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const points = new THREE.Points(g, new THREE.PointsMaterial({ color: "#cfe3ee", size: 0.006, transparent: true, opacity: 0.4, depthWrite: false }));
  points.frustumCulled = false;
  return points;
}
