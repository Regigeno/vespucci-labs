import * as THREE from "three";
import { PALETTE } from "../../gfx/palette";
import { loft, mesh } from "../kit";
import { mat, ownMat } from "../materials";
import { HumanoidAgent, buildBody } from "./humanoid";

/** An ivory artist's mannequin. Her hands never quite stop playing. */
export function createMuse(): HumanoidAgent {
  const shell = mat({ color: PALETTE.museIvory, rough: 0.36, tex: "clay", env: 0.9 });
  const joints = mat({ color: PALETTE.museDeep, rough: 0.5, metal: 0.3 });
  const socket = mat({ color: "#050403", rough: 0.9, env: 0.1 });
  const pin = ownMat({ color: "#000000", emissive: "#f4e2b8", glow: 0 });
  const rig = buildBody({
    shell,
    under: joints,
    balls: joints,
    girth: 0.82,
    fingers: 1.25,
    dims: { thigh: 0.44, shin: 0.43, foot: 0.07, hipW: 0.085, waist: 0.18, chest: 0.3, neck: 0.12, shoulderW: 0.165, upperArm: 0.29, foreArm: 0.28 },
  });
  rig.head.add(
    mesh(loft([{ y: -0.025, x: 0.03, z: 0.038, cz: 0.022 }, { y: 0.02, x: 0.054, z: 0.07, cz: 0.012 }, { y: 0.1, x: 0.077, z: 0.094 }, { y: 0.18, x: 0.076, z: 0.096, cz: -0.006 }, { y: 0.225, x: 0.034, z: 0.046, cz: -0.008 }], 26), shell),
    mesh(loft([{ y: 0.06, x: 0.009, z: 0.012 }, { y: 0.075, x: 0.013, z: 0.018 }, { y: 0.115, x: 0.007, z: 0.01 }], 12), shell, [0, 0, 0.09]),
  );
  for (const side of [1, -1]) {
    const eye = mesh(new THREE.SphereGeometry(0.021, 16, 12), socket, [side * 0.031, 0.112, 0.081]);
    eye.scale.set(1.05, 0.82, 0.55);
    const dot = mesh(new THREE.SphereGeometry(0.0035, 8, 6), pin, [side * 0.031, 0.112, 0.0935]);
    rig.head.add(eye, dot);
  }
  rig.head.add(mesh(new THREE.BoxGeometry(0.036, 0.0035, 0.01), socket, [0, 0.04, 0.078]));
  for (const side of [1, -1]) rig.head.add(mesh(new THREE.BoxGeometry(0.0025, 0.05, 0.008), socket, [side * 0.021, 0.017, 0.074]));

  return new HumanoidAgent("muse", rig, {
    cell: {
      standard: { y: 0.55, spine: [8, 0, 0], neck: [10, 0, 0], armL: [44, 10, 48], armR: [44, 10, 48], handL: [8, 0], handR: [8, 0], curl: [0.35, 0.35], legL: [82, 6, 80], legR: [78, 6, 70] },
      alt: { y: 0.55, spine: [2, 0, 0], neck: [0, 34, 0], head: [0, 44, 10], armL: [44, 10, 48], armR: [44, 10, 48], handL: [8, 0], handR: [8, 0], legL: [82, 6, 80], legR: [78, 6, 70] },
    },
  }, {
    seed: 5,
    reach: 1.6,
    onUpdate: (_dt, state, pose) => {
      const scare = pose === "jumpscare";
      pin.emissiveIntensity = scare ? 3 : (state.tension ?? 0) > 0.5 ? 2 : 0.7;
      if (pose !== "cell") return;
      rig.arms.forEach((arm, side) => {
        arm.wrist.rotation.x += Math.sin(state.time * 2.2 + side * 1.7) * 0.09;
        arm.fingers.forEach((f, n) => {
          if (n % 2 === 0) f.rotation.x -= Math.max(0, Math.sin(state.time * 5 + n * 1.9 + side)) * 0.35;
        });
      });
    },
  });
}
