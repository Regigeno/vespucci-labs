import { loft, mesh } from "../kit";
import { mat } from "../materials";
import { HumanoidAgent, buildBody } from "./humanoid";

/** No face and no lights. Whatever you see in it is the room, and you. */
export function createMercury(): HumanoidAgent {
  const shell = mat({ color: "#e8eef2", rough: 0.035, metal: 1, env: 3.2 });
  const rig = buildBody({
    shell,
    under: shell,
    balls: shell,
    girth: 0.95,
    fingers: 1.6,
    dims: { thigh: 0.48, shin: 0.47, foot: 0.07, hipW: 0.088, waist: 0.19, chest: 0.34, neck: 0.12, shoulderW: 0.2, upperArm: 0.34, foreArm: 0.33 },
  });
  rig.head.add(
    mesh(loft([{ y: -0.03, x: 0.034, z: 0.04 }, { y: 0.03, x: 0.066, z: 0.08, cz: 0.008 }, { y: 0.13, x: 0.086, z: 0.104 }, { y: 0.22, x: 0.074, z: 0.092 }, { y: 0.265, x: 0.03, z: 0.04 }], 30, 5), shell),
  );
  return new HumanoidAgent("mercury", rig, {}, { seed: 8, breath: 0 });
}
