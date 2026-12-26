import * as THREE from "three";
import { PALETTE } from "../../gfx/palette";
import { loft, mesh } from "../kit";
import { glow, mat, ownMat } from "../materials";
import { HumanoidAgent, buildBody } from "./humanoid";

/** White gloss shell, no features: a black glass oval with a lit rim where a face would be. */
export function createGpt(): HumanoidAgent {
  const shell = mat({ color: PALETTE.gptShell, rough: 0.22, metal: 0.05, env: 1.5 });
  const under = mat({ color: "#23282d", rough: 0.5, metal: 0.3 });
  const rim = ownMat({ color: "#0c0f12", emissive: PALETTE.gptRim, glow: 2.2 });
  const rig = buildBody({
    shell,
    under,
    dims: { thigh: 0.45, shin: 0.44, foot: 0.07, hipW: 0.09, waist: 0.17, chest: 0.33, neck: 0.1, shoulderW: 0.195, upperArm: 0.3, foreArm: 0.28 },
    girth: 0.98,
  });
  rig.head.add(
    mesh(loft([{ y: -0.02, x: 0.045, z: 0.05 }, { y: 0.03, x: 0.072, z: 0.085, cz: 0.006 }, { y: 0.12, x: 0.088, z: 0.106 }, { y: 0.2, x: 0.08, z: 0.098 }, { y: 0.245, x: 0.035, z: 0.045 }], 26), shell),
  );
  const glass = mesh(faceGlass(), mat({ color: PALETTE.gptFace, rough: 0.05, metal: 0.4, env: 2 }));
  const ring = mesh(faceRim(), rim);
  ring.castShadow = false;
  const halo = glow(PALETTE.gptRim, 0.42, 0.18);
  halo.position.set(0, 0.118, 0.12);
  rig.head.add(glass, ring, halo);
  const chestLight = mesh(new THREE.TorusGeometry(0.02, 0.0035, 8, 24), rim, [0, 0.2, 0.121]);
  rig.chest.add(chestLight);

  return new HumanoidAgent("gpt", rig, {
    cell: {
      standard: { armL: [2, 6, 8], armR: [2, 6, 8] },
      alt: { armL: [96, 12, 66], armR: [2, 6, 8], handL: [-50, 0], curl: [0.02, 0.25], head: [0, 0, 7], spine: [4, 0, 0] },
    },
  }, {
    seed: 1,
    breath: 0.5,
    onUpdate: (_dt, state, pose) => {
      const hot = pose === "jumpscare" ? 1 : (state.tension ?? 0);
      const pulse = 1.25 + Math.sin(state.time * (1.6 + hot * 7)) * 0.25 + hot * 1.1;
      rim.emissiveIntensity = pulse;
      rim.emissive.set(PALETTE.gptRim).lerp(RED, hot > 0.9 ? 0.85 : 0);
      halo.material.opacity = 0.08 + pulse * 0.06;
      halo.material.color.copy(rim.emissive);
    },
  });
}

const FACE_W = 0.062;
const FACE_H = 0.088;
const FACE_Y = 0.122;

/** Depth of the skull at a point on the face, so the glass and its rim hug the curve. */
const skull = (x: number, y: number): number => 0.108 * Math.sqrt(Math.max(0, 1 - (x / 0.092) ** 2 - ((y - 0.125) / 0.16) ** 2));

function faceGlass(): THREE.BufferGeometry {
  const g = new THREE.RingGeometry(0.001, 1, 44, 8);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * FACE_W;
    const y = FACE_Y + p.getY(i) * FACE_H;
    p.setXYZ(i, x, y, skull(x, y) + 0.009);
  }
  g.computeVertexNormals();
  return g;
}

function faceRim(): THREE.BufferGeometry {
  const points = Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const x = Math.cos(a) * FACE_W;
    const y = FACE_Y + Math.sin(a) * FACE_H;
    return new THREE.Vector3(x, y, skull(x, y) + 0.008);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 80, 0.0036, 8, true);
}

const RED = new THREE.Color("#ff3a24");
