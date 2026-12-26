import * as THREE from "three";
import { PALETTE } from "../../gfx/palette";
import { loft, mesh } from "../kit";
import { glow, mat, ownMat } from "../materials";
import { HumanoidAgent, buildBody } from "./humanoid";

/** Wet black, far too tall, one violet eye. The coils on its back move on their own. */
export function createInkling(): HumanoidAgent {
  const shell = mat({ color: PALETTE.inkBlack, rough: 0.12, metal: 0.35, env: 2.6 });
  const under = mat({ color: PALETTE.inkGloss, rough: 0.25, metal: 0.3, env: 1.8 });
  const iris = ownMat({ color: "#0a0410", emissive: PALETTE.inkViolet, glow: 3.4 });
  const rig = buildBody({
    shell,
    under,
    girth: 0.72,
    fingers: 2.5,
    dims: { thigh: 0.6, shin: 0.6, foot: 0.07, hipW: 0.08, waist: 0.26, chest: 0.36, neck: 0.16, shoulderW: 0.18, upperArm: 0.44, foreArm: 0.46 },
  });
  rig.head.add(
    mesh(loft([{ y: -0.03, x: 0.03, z: 0.036 }, { y: 0.03, x: 0.06, z: 0.066, cz: 0.012 }, { y: 0.12, x: 0.082, z: 0.1 }, { y: 0.22, x: 0.07, z: 0.11, cz: -0.03 }, { y: 0.3, x: 0.03, z: 0.05, cz: -0.075 }], 26), shell),
  );
  const ball = mesh(new THREE.SphereGeometry(0.036, 22, 16), iris, [0, 0.115, 0.093]);
  ball.scale.z = 0.62;
  const pupil = mesh(new THREE.SphereGeometry(0.0145, 14, 10), mat({ color: "#020103", rough: 0.1 }), [0, 0.115, 0.116]);
  pupil.scale.set(0.55, 1.25, 0.5);
  const halo = glow(PALETTE.inkViolet, 0.5, 0.45);
  halo.position.set(0, 0.115, 0.16);
  rig.head.add(ball, pupil, halo);

  const coils: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const level = Math.floor(i / 2);
    const points = [0, 1, 2, 3, 4].map((k) => new THREE.Vector3(side * (0.04 + k * 0.1 + Math.sin(k * 1.4 + i) * 0.05), k * (0.13 - level * 0.09) + Math.sin(k * 1.1) * 0.05, -0.05 - k * 0.055));
    const coil = new THREE.Group();
    coil.position.set(side * 0.05, 0.12 + level * 0.09, -0.06);
    coil.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 22, 0.0125, 7), shell));
    coil.add(mesh(new THREE.SphereGeometry(0.0125, 8, 6), shell, points[4].toArray() as [number, number, number]));
    rig.chest.add(coil);
    coils.push(coil);
  }

  return new HumanoidAgent("inkling", rig, {
    cell: {
      standard: { spine: [10, 0, 0], chest: [14, 0, 0], neck: [-4, 0, 0], armL: [10, 8, 16], armR: [10, 8, 16], curl: [0.15, 0.15], legL: [6, 3, 14], legR: [2, 3, 10] },
      alt: { spine: [20, 0, 6], chest: [22, 0, 8], neck: [-20, 0, 18], head: [-10, 0, 26], armL: [36, 10, 20], armR: [18, 20, 30], curl: [0.1, 0.3], legL: [26, 4, 46], legR: [16, 4, 36] },
    },
    airlock: {
      standard: { spine: [24, 0, 0], chest: [22, 0, 0], neck: [-24, 0, 0], head: [-16, 0, 10], armL: [30, 14, 24], armR: [30, 14, 24], curl: [0.1, 0.1], legL: [30, 4, 56], legR: [20, 4, 46] },
      alt: { spine: [8, 0, 0], chest: [16, 0, 0], head: [-14, 0, -22], armL: [6, 8, 12], armR: [6, 8, 12], legL: [18, 4, 34], legR: [18, 4, 34] },
    },
  }, {
    seed: 7,
    reach: 1.5,
    breath: 0.7,
    onUpdate: (_dt, state, pose) => {
      const hot = pose === "jumpscare" ? 1 : (state.tension ?? 0);
      iris.emissiveIntensity = 1.3 + hot * 0.6 + Math.sin(state.time * 2.3) * 0.25;
      halo.material.opacity = 0.25 + hot * 0.2;
      pupil.scale.set(0.55 - hot * 0.3, 1.25 + hot * 0.3, 0.5);
      coils.forEach((coil, i) => {
        const s = 0.16 + hot * 0.32;
        coil.rotation.set(Math.sin(state.time * (0.8 + hot * 5) + i * 1.9) * s, Math.cos(state.time * 0.6 + i) * s, Math.sin(state.time * 0.9 + i * 2.6) * s * 0.7);
      });
    },
  });
}
