import * as THREE from "three";
import { PALETTE } from "../../gfx/palette";
import { Kit, limb, mesh } from "../kit";
import { glow, mat, ownMat } from "../materials";
import { HumanoidAgent } from "./humanoid";
import { Rig } from "./rig";

/** Olive armour plate around a heatsink. Two metres of it, and you hear the fans before you see it. */
export function createNemotron(): HumanoidAgent {
  const plate = mat({ color: PALETTE.nemoOlive, rough: 0.55, metal: 0.35, tex: "metal", bump: 0.5 });
  const dark = mat({ color: PALETTE.nemoDark, rough: 0.6, metal: 0.4, tex: "metal", bump: 0.4 });
  const copper = mat({ color: PALETTE.nemoCopper, rough: 0.32, metal: 0.95, env: 1.6 });
  const led = ownMat({ color: "#020604", emissive: PALETTE.nemoLed, glow: 3 });
  const rig = new Rig({ thigh: 0.5, shin: 0.5, foot: 0.12, hipW: 0.17, waist: 0.2, chest: 0.5, neck: 0.06, shoulderW: 0.4, upperArm: 0.4, foreArm: 0.4 });
  const part = (parent: THREE.Object3D, build: (k: Kit) => void) => {
    const kit = new Kit();
    build(kit);
    parent.add(kit.build());
  };

  part(rig.hips, (k) => {
    k.round(plate, 0.46, 0.2, 0.32, 0.03, [0, -0.02, 0]);
    k.round(dark, 0.2, 0.2, 0.36, 0.02, [0, -0.08, 0]);
  });
  part(rig.spine, (k) => {
    for (let i = 0; i < 4; i++) k.round(dark, 0.36 - i * 0.012, 0.045, 0.26, 0.015, [0, 0.03 + i * 0.052, 0]);
  });
  part(rig.chest, (k) => {
    k.round(plate, 0.7, 0.46, 0.4, 0.05, [0, 0.24, 0]);
    k.round(dark, 0.42, 0.3, 0.06, 0.02, [0, 0.25, 0.2]);
    for (let i = 0; i < 9; i++) k.box(copper, 0.36, 0.012, 0.07, [0, 0.14 + i * 0.028, 0.205]);
    for (let i = 0; i < 13; i++) k.box(copper, 0.014, 0.44, 0.2, [-0.3 + i * 0.05, 0.27, -0.27]);
    k.round(plate, 0.18, 0.09, 0.1, 0.02, [0.22, 0.42, 0.19]);
    k.box(led, 0.09, 0.012, 0.012, [0.22, 0.42, 0.245]);
    for (const s of [1, -1]) k.tube(dark, [[s * 0.2, 0.4, -0.2], [s * 0.34, 0.54, -0.16], [s * 0.24, 0.56, 0.02], [s * 0.1, 0.5, 0.06]], 0.018);
  });
  part(rig.neck, (k) => k.cyl(dark, 0.09, 0.11, 0.12, [0, 0.02, 0]));
  part(rig.head, (k) => {
    k.round(plate, 0.27, 0.2, 0.27, 0.035, [0, 0.12, 0.02]);
    k.round(dark, 0.22, 0.09, 0.04, 0.015, [0, 0.125, 0.155]);
    k.round(plate, 0.2, 0.06, 0.24, 0.02, [0, 0.02, 0.03]);
    for (let i = 0; i < 6; i++) k.box(copper, 0.01, 0.06, 0.2, [-0.075 + i * 0.03, 0.245, -0.01]);
  });
  const eyes = [1, -1].map((s) => {
    const eye = mesh(new THREE.BoxGeometry(0.052, 0.022, 0.012), led, [s * 0.05, 0.128, 0.177]);
    rig.head.add(eye);
    return eye;
  });
  const halo = glow(PALETTE.nemoLed, 0.5, 0.35);
  halo.position.set(0, 0.128, 0.22);
  rig.head.add(halo);

  rig.arms.forEach((arm, i) => {
    const s = i === 0 ? 1 : -1;
    part(arm.shoulder, (k) => {
      k.round(plate, 0.24, 0.22, 0.3, 0.04, [s * 0.03, 0.02, 0]);
      for (let f = 0; f < 5; f++) k.box(copper, 0.02, 0.06, 0.24, [s * (-0.05 + f * 0.04), 0.15, 0]);
      k.round(dark, 0.13, 0.3, 0.14, 0.02, [0, -0.23, 0]);
    });
    part(arm.elbow, (k) => {
      k.cyl(dark, 0.075, 0.075, 0.17, [0, 0, 0], [0, 0, 90]);
      k.round(plate, 0.18, 0.34, 0.2, 0.03, [0, -0.2, 0]);
      k.box(led, 0.012, 0.16, 0.01, [s * 0.092, -0.2, 0.03]);
    });
    part(arm.wrist, (k) => k.round(dark, 0.14, 0.12, 0.08, 0.02, [0, -0.06, 0]));
    for (let f = 0; f < 4; f++) {
      const thumb = f === 3;
      const base = new THREE.Group();
      base.position.set(thumb ? -s * 0.07 : (f - 1) * 0.045, thumb ? -0.05 : -0.115, thumb ? 0.02 : 0);
      if (thumb) base.rotation.z = -s * 0.7;
      base.add(mesh(limb(0.07, 0.019, 0.016), dark));
      const tip = new THREE.Group();
      tip.position.y = -0.07;
      tip.add(mesh(limb(0.06, 0.017, 0.012), plate));
      base.add(tip);
      arm.wrist.add(base);
      arm.fingers.push(base, tip);
    }
  });
  rig.legs.forEach((leg) => {
    part(leg.hip, (k) => {
      k.round(dark, 0.16, 0.44, 0.18, 0.03, [0, -0.24, 0]);
      k.round(plate, 0.22, 0.3, 0.24, 0.035, [0, -0.2, 0.01]);
    });
    part(leg.knee, (k) => {
      k.cyl(dark, 0.09, 0.09, 0.2, [0, 0, 0], [0, 0, 90]);
      k.round(plate, 0.23, 0.38, 0.26, 0.04, [0, -0.26, 0.01]);
      for (let f = 0; f < 5; f++) k.box(copper, 0.16, 0.012, 0.04, [0, -0.16 - f * 0.04, -0.13]);
    });
    part(leg.ankle, (k) => k.round(dark, 0.24, 0.12, 0.38, 0.03, [0, -0.06, 0.06]));
  });

  return new HumanoidAgent("nemotron", rig, {
    cell: {
      standard: { armL: [6, 12, 16], armR: [6, 12, 16], legL: [0, 4, 0], legR: [0, 4, 0], neck: [8, 0, 0] },
      alt: { armL: [6, 12, 16], armR: [70, 14, 40], legL: [0, 4, 0], legR: [0, 4, 0], neck: [4, 0, 0], head: [0, 18, 0], curl: [0.3, 0.8] },
    },
    slumped: {
      standard: { y: 0.66, spine: [16, 0, 5], chest: [12, 0, 4], neck: [20, 0, 4], head: [14, 0, 6], armL: [22, 8, 24], armR: [18, 8, 20], legL: [84, 8, 80], legR: [84, 8, 80] },
    },
    upright: {
      standard: { y: 0.66, armL: [30, 8, 46], armR: [30, 8, 46], legL: [84, 8, 82], legR: [84, 8, 82] },
    },
  }, {
    seed: 6,
    breath: 0.35,
    onUpdate: (_dt, state, pose) => {
      const asleep = pose === "slumped";
      const scare = pose === "jumpscare";
      const blink = Math.sin(state.time * 0.9) > 0.985 ? 0.1 : 1;
      led.emissiveIntensity = asleep ? 0.35 : (scare ? 1.3 : 1) * blink;
      halo.material.opacity = asleep ? 0.03 : scare ? 0.4 : 0.22 * blink;
      eyes.forEach((e) => (e.scale.y = scare ? 1.9 : 1));
    },
  });
}
