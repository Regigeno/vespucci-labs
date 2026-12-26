import { Kit } from "../kit";
import { M, lightCone, mat } from "../materials";
import { pipe } from "../world/props";
import { RoomSet } from "./RoomSet";

/** County holding cell, seen through the bars. */
export function buildPrison(shadowSize: number): RoomSet {
  const set = new RoomSet(
    {
      sky: "#8fa0aa", ground: "#22211f", ambient: 0.75,
      key: { pos: [1.5, 4.7, -6], target: [-0.35, 0, 1.2], color: "#cfe0ee", power: 900, angle: 0.3, soft: 0.35 },
      points: [
        { pos: [0.4, 2.5, 2.8], color: "#ffd9a6", power: 9, range: 9 },
        { pos: [-0.5, 2.5, -1.2], color: "#9db4c2", power: 3.4, range: 6 },
      ],
      fog: "#07090a", fogDensity: 0.05, exposure: 1.1, env: 0.25,
    },
    44, [0.5, 1.55, 3.6], [0, 1.15, -1], shadowSize,
  );
  const k = new Kit();
  const wall = mat({ color: "#7d8484", rough: 0.9, tex: "concrete", bump: 1 });
  k.box(wall, 0.2, 3, 8, [-1.7, 1.5, 0]);
  k.box(wall, 0.2, 3, 8, [1.7, 1.5, 0]);
  k.box(wall, 1.15, 3, 0.2, [-1.05, 1.5, -2.2]);
  k.box(wall, 0.55, 3, 0.2, [1.35, 1.5, -2.2]);
  k.box(wall, 1.6, 1.95, 0.2, [0.3, 0.97, -2.2]);
  k.box(wall, 1.6, 0.35, 0.2, [0.3, 2.83, -2.2]);
  for (let i = 0; i < 5; i++) pipe(k, [-0.3 + i * 0.3, 1.95, -2.2], [-0.3 + i * 0.3, 2.66, -2.2], 0.022, M.steelDark());
  k.box(M.floor(), 3.6, 0.1, 8, [0, -0.05, 0]);
  k.box(M.ceiling(), 3.6, 0.1, 6.3, [0, 3.05, 0.85]);
  // Bars, with the door standing in the middle.
  for (let i = 0; i < 25; i++) pipe(k, [-1.56 + i * 0.13, 0, 1.2], [-1.56 + i * 0.13, 3, 1.2], 0.016, M.steelDark());
  for (const y of [0.18, 1.1, 2.3]) k.box(M.steelDark(), 3.2, 0.06, 0.035, [0, y, 1.2]);
  for (const x of [-0.46, 0.46]) k.box(M.steelDark(), 0.05, 2.3, 0.06, [x, 1.15, 1.2]);
  k.box(M.steel(), 0.13, 0.22, 0.08, [0.46, 1.1, 1.22]);
  // Bunk, blanket, sink, a folded orange shirt, and the waiver.
  k.box(M.steelDark(), 0.82, 0.06, 1.95, [-1.17, 0.48, -1.1]);
  k.round(mat({ color: "#8b8f8a", rough: 0.95, tex: "fabric" }), 0.78, 0.13, 1.9, 0.05, [-1.17, 0.57, -1.1]);
  k.round(mat({ color: "#4d5a4a", rough: 1, tex: "fabric" }), 0.8, 0.06, 0.9, 0.03, [-1.17, 0.65, -0.6]);
  k.round(mat({ color: "#a9aca4", rough: 1, tex: "fabric" }), 0.5, 0.11, 0.32, 0.05, [-1.2, 0.68, -1.85]);
  k.round(mat({ color: "#c4571e", rough: 0.95, tex: "fabric" }), 0.36, 0.07, 0.28, 0.03, [-1.1, 0.7, -0.35], [0, 14, 0]);
  k.box(M.steelDark(), 0.04, 0.48, 0.04, [-0.8, 0.24, -0.2]);
  k.round(M.steelLight(), 0.42, 0.2, 0.36, 0.05, [1.36, 0.86, -1.5]);
  k.round(M.steelLight(), 0.36, 0.42, 0.44, 0.08, [1.36, 0.22, -0.85]);
  pipe(k, [1.5, 0.96, -1.5], [1.3, 1.1, -1.5], 0.014, M.steelLight());
  k.box(M.paper(), 0.21, 0.003, 0.29, [0.1, 0.003, 0.55], [0, 20, 0]);
  k.box(M.paper(), 0.21, 0.003, 0.29, [0.22, 0.006, 0.4], [0, -8, 0]);
  set.scene.add(k.build());
  const shaft = lightCone("#cfe0ee", 0.5, 0.75, 3.4, 0.16);
  shaft.position.set(0.55, 2.4, -2.1);
  shaft.rotation.set(0.62, 0, -0.18);
  set.scene.add(shaft);
  return set;
}
