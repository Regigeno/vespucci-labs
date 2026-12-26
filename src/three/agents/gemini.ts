import * as THREE from "three";
import { PALETTE } from "../../gfx/palette";
import { loft, mesh } from "../kit";
import { glow, mat, ownMat } from "../materials";
import { HumanoidAgent, buildBody } from "./humanoid";

/** Brushed chrome body carrying two heads. The visors are how you tell the real one from its double. */
export function createGemini(): HumanoidAgent {
  const shell = mat({ color: PALETTE.geminiChrome, rough: 0.2, metal: 0.92, env: 2.2 });
  const under = mat({ color: "#1b2228", rough: 0.45, metal: 0.5 });
  const visor = ownMat({ color: "#05090c", rough: 0.1, emissive: PALETTE.geminiCyan, glow: 3 });
  const seam = ownMat({ color: "#05090c", emissive: PALETTE.geminiCyan, glow: 1.6 });
  const rig = buildBody({
    shell,
    under,
    dims: { thigh: 0.44, shin: 0.43, foot: 0.07, hipW: 0.092, waist: 0.17, chest: 0.35, neck: 0.06, shoulderW: 0.225, upperArm: 0.3, foreArm: 0.28 },
  });
  for (const part of rig.neck.children) if (part !== rig.head) part.visible = false;
  const halos: THREE.Sprite[] = [];
  const heads = ([1, -1] as const).map((side) => {
    const head = new THREE.Group();
    head.position.set(side * 0.032, -0.02, 0);
    head.rotation.z = -side * 0.34;
    head.add(mesh(loft([{ y: -0.03, x: 0.034 }, { y: 0.03, x: 0.03 }, { y: 0.1, x: 0.033 }], 14), under));
    head.add(
      mesh(loft([{ y: 0.07, x: 0.035, z: 0.045 }, { y: 0.11, x: 0.062, z: 0.078, cz: 0.006 }, { y: 0.19, x: 0.075, z: 0.09 }, { y: 0.26, x: 0.066, z: 0.08 }, { y: 0.3, x: 0.026, z: 0.034 }], 24), shell),
    );
    const band = mesh(new THREE.CylinderGeometry(0.0785, 0.0785, 0.03, 28, 1, true, -1.05, 2.1), visor, [0, 0.195, 0.0065]);
    band.scale.z = 1.17;
    const halo = glow(PALETTE.geminiCyan, 0.3, 0.4);
    halo.position.set(0, 0.195, 0.13);
    halos.push(halo);
    head.add(band, halo);
    rig.head.add(head);
    return head;
  });
  rig.chest.add(mesh(new THREE.BoxGeometry(0.008, 0.2, 0.01), seam, [0, 0.17, 0.117]));

  return new HumanoidAgent("gemini", rig, {
    cell: {
      standard: { armL: [6, 12, 20], armR: [6, 12, 20], legL: [0, 5, 0], legR: [0, 5, 0] },
      alt: { armL: [6, 14, 24], armR: [58, 18, 74], handR: [20, 0], legL: [0, 5, 0], legR: [0, 5, 0], spine: [0, 8, 0] },
    },
  }, {
    seed: 2,
    onUpdate: (_dt, state, pose) => {
      const lit = state.unlit ? 0 : 1;
      const scare = pose === "jumpscare";
      const flicker = lit * (scare ? 1.6 : 1.2 + Math.sin(state.time * 3.1) * 0.2);
      visor.emissiveIntensity = flicker;
      seam.emissiveIntensity = lit * 1.1;
      halos.forEach((h) => (h.material.opacity = lit * (scare ? 0.4 : 0.26)));
      heads.forEach((head, i) => {
        const side = i === 0 ? 1 : -1;
        head.rotation.y = Math.sin(state.time * 0.6 + i * 2.4) * 0.26 * lit;
        head.rotation.z = -side * (0.34 + (scare ? Math.abs(Math.sin(state.time * 21 + i)) * 0.28 : 0));
      });
    },
  });
}
