import * as THREE from "three";
import { PALETTE } from "../../gfx/palette";
import { loft, mesh } from "../kit";
import { glow, mat, ownMat } from "../materials";
import { HumanoidAgent, buildBody } from "./humanoid";

/** Hand-pressed terracotta. Heavy, patient, and lit from inside through one slit. */
export function createClaude(): HumanoidAgent {
  const shell = mat({ color: PALETTE.claudeClay, rough: 0.88, tex: "clay", bump: 2.4, env: 0.5 });
  const joints = mat({ color: PALETTE.claudeShade, rough: 0.8, tex: "clay", bump: 1.6, env: 0.5 });
  const slit = ownMat({ color: PALETTE.claudeDeep, emissive: PALETTE.claudeVisor, glow: 2.6 });
  const g = 1.42;
  const rig = buildBody({
    shell,
    under: joints,
    balls: joints,
    girth: g,
    dims: { thigh: 0.41, shin: 0.4, foot: 0.08, hipW: 0.115, waist: 0.17, chest: 0.36, neck: 0.07, shoulderW: 0.265, upperArm: 0.3, foreArm: 0.27 },
  });
  rig.head.add(
    mesh(loft([{ y: -0.04, x: 0.07, z: 0.075 }, { y: 0.02, x: 0.118, z: 0.122 }, { y: 0.11, x: 0.136, z: 0.138 }, { y: 0.2, x: 0.118, z: 0.122 }, { y: 0.25, x: 0.05, z: 0.055 }], 26), shell),
  );
  const cut = mesh(new THREE.CylinderGeometry(0.139, 0.139, 0.026, 30, 1, true, -0.85, 1.7), slit, [0, 0.125, 0.002]);
  const brow = mesh(new THREE.TorusGeometry(0.139, 0.011, 8, 30, 1.9), joints, [0, 0.147, 0.002], [90, 0, 0]);
  brow.rotation.z = Math.PI / 2 - 0.95 - Math.PI;
  const halo = glow(PALETTE.claudeVisor, 0.44, 0.3);
  halo.position.set(0, 0.125, 0.18);
  rig.head.add(cut, brow, halo);
  const crack = (points: Array<[number, number]>, z: number) => {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, z - Math.abs(x) * 0.28)));
    rig.chest.add(mesh(new THREE.TubeGeometry(curve, 16, 0.0028, 5), slit));
  };
  crack([[0.02, 0.3], [0.05, 0.24], [0.035, 0.18], [0.08, 0.11]], 0.176);

  return new HumanoidAgent("claude", rig, {
    cell: {
      standard: { y: 0.56, spine: [14, 0, 0], chest: [8, 0, 0], neck: [8, 0, 0], armL: [40, 4, 40], armR: [40, 4, 40], handL: [-10, 0], handR: [-10, 0], legL: [80, 10, 80], legR: [80, 10, 80] },
      alt: { y: 0.56, spine: [4, -14, 0], armL: [40, 4, 40], armR: [96, 16, 40], handR: [-10, 0], curl: [0.25, 0.7], legL: [80, 10, 80], legR: [80, 10, 80] },
    },
  }, {
    seed: 3,
    breath: 1.5,
    onUpdate: (_dt, state, pose) => {
      const hot = pose === "jumpscare" ? 1 : (state.tension ?? 0);
      slit.emissiveIntensity = 1.3 + Math.sin(state.time * 1.1) * 0.3 + hot * 1.2;
      halo.material.opacity = 0.18 + slit.emissiveIntensity * 0.05;
    },
  });
}
