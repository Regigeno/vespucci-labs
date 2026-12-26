import * as THREE from "three";
import { clamp, damp } from "../../gfx/palette";
import type { AgentId } from "../../sim/types";
import { limb, loft, mesh, type Ring } from "../kit";
import { Rig, type Dims, type Pose } from "./rig";
import { breathCycle, twitchImpulse, type AgentModel, type AgentPose, type AgentState, type PoseVariant } from "./types";

export type PoseSet = Partial<Record<AgentPose, { standard: Pose; alt?: Pose }>>;

/** Shared body language. Each resident overrides what makes it itself. */
export const BASE_POSES: Record<AgentPose, { standard: Pose; alt?: Pose }> = {
  cell: {
    standard: { armL: [4, 7, 12], armR: [4, 7, 12] },
    alt: { armL: [4, 7, 12], armR: [4, 7, 12], neck: [0, 0, 16], head: [-6, 0, 10] },
  },
  spine: {
    standard: { spine: [6, 0, 0], armL: [-14, 10, 24], armR: [18, 8, 30], legL: [16, 2, 6], legR: [-12, 2, 14], head: [-8, 0, 0] },
    alt: { spine: [4, 10, 4], armL: [6, 6, 10], armR: [6, 6, 10], head: [-10, 0, -16] },
  },
  airlock: {
    standard: { spine: [14, 0, 0], chest: [10, 0, 0], armL: [16, 14, 34], armR: [16, 14, 34], neck: [-16, 0, 0], head: [-12, 0, 8] },
    alt: { armL: [0, 5, 6], armR: [0, 5, 6], head: [-4, 0, 0] },
  },
  jumpscare: {
    standard: { spine: [22, 0, 0], chest: [14, 0, 0], neck: [-18, 0, 0], head: [-14, 0, 0], armL: [92, 34, 88], armR: [104, 30, 80], handL: [-30, 0], handR: [-30, 0], curl: [0.45, 0.45], legL: [24, 4, 30], legR: [-14, 4, 20] },
  },
  slumped: {
    standard: { y: 0.56, hips: [-8, 0, 0], spine: [16, 0, 6], chest: [16, 0, 4], neck: [22, 0, 8], head: [16, 0, 10], armL: [18, 10, 34], armR: [14, 12, 28], legL: [82, 8, 78], legR: [82, 8, 78] },
  },
  upright: {
    standard: { y: 0.56, spine: [2, 0, 0], armL: [30, 10, 52], armR: [30, 10, 52], legL: [84, 6, 82], legR: [84, 6, 82], head: [0, 0, 0] },
  },
  lean: {
    standard: { spine: [26, 0, 0], chest: [18, 0, 0], neck: [-22, 0, 0], head: [-16, 0, 6], armL: [54, 16, 22], armR: [54, 16, 22], handL: [40, 0], handR: [40, 0], curl: [0.1, 0.1] },
  },
  peek: {
    standard: { spine: [0, 0, -12], chest: [0, 0, -10], neck: [0, 0, 12], head: [0, 0, 16], armL: [34, 34, 70], armR: [2, 6, 10], curl: [0.4, 0.25] },
  },
};

export interface BodyLook {
  shell: THREE.Material;
  /** Waist, neck and joints. */
  under: THREE.Material;
  dims: Dims;
  /** Limb thickness multiplier. */
  girth?: number;
  chest?: Ring[];
  /** Exposed ball joints, mannequin style. */
  balls?: THREE.Material;
  fingers?: number;
}

const fingerCache = new Map<number, THREE.BufferGeometry>();

function fingerGeometry(length: number): THREE.BufferGeometry {
  let g = fingerCache.get(length);
  if (!g) {
    g = limb(length, 0.0095, 0.0075, 0.0098);
    g.userData.shared = true;
    fingerCache.set(length, g);
  }
  return g;
}

/** Dress a skeleton in smooth shells. The head is left for each resident to build. */
export function buildBody(look: BodyLook): Rig {
  const rig = new Rig(look.dims);
  const d = look.dims;
  const g = look.girth ?? 1;
  const { shell, under } = look;
  const ball = look.balls ?? under;
  const w = d.shoulderW;

  rig.hips.add(
    mesh(loft([{ y: -0.12, x: 0.05 * g, z: 0.05 * g }, { y: -0.07, x: d.hipW + 0.05 * g, z: 0.085 * g }, { y: 0.02, x: d.hipW + 0.062 * g, z: 0.1 * g }, { y: 0.09, x: 0.105 * g, z: 0.078 * g }]), shell),
  );
  rig.spine.add(mesh(loft([{ y: -0.03, x: 0.092 * g, z: 0.07 * g }, { y: d.waist * 0.5, x: 0.086 * g, z: 0.066 * g }, { y: d.waist + 0.04, x: 0.1 * g, z: 0.075 * g }]), under));
  rig.chest.add(
    mesh(
      loft(
        look.chest ?? [
          { y: -0.03, x: 0.112 * g, z: 0.084 * g },
          { y: d.chest * 0.3, x: w * 0.8, z: 0.108 * g, cz: 0.008 },
          { y: d.chest * 0.68, x: w * 0.97, z: 0.115 * g, cz: 0.006 },
          { y: d.chest * 0.9, x: w * 0.8, z: 0.09 * g },
          { y: d.chest + 0.02, x: 0.05 * g, z: 0.05 * g },
        ],
      ),
      shell,
    ),
  );
  rig.neck.add(mesh(loft([{ y: -0.04, x: 0.045 * g }, { y: d.neck * 0.5, x: 0.036 * g }, { y: d.neck + 0.03, x: 0.04 * g }]), under));

  rig.arms.forEach((arm, i) => {
    const side = i === 0 ? 1 : -1;
    arm.shoulder.add(mesh(new THREE.SphereGeometry(0.06 * g, 18, 14), look.balls ?? shell));
    arm.shoulder.add(mesh(limb(d.upperArm - 0.02, 0.046 * g, 0.036 * g), shell));
    arm.elbow.add(mesh(new THREE.SphereGeometry(0.037 * g, 14, 10), ball));
    arm.elbow.add(mesh(limb(d.foreArm - 0.02, 0.037 * g, 0.025 * g, 0.042 * g), shell));
    arm.wrist.add(mesh(new THREE.SphereGeometry(0.024 * g, 12, 8), ball));
    const k = look.fingers ?? 1;
    const palm = mesh(loft([{ y: -0.088, x: 0.03, z: 0.012 }, { y: -0.055, x: 0.041, z: 0.017 }, { y: -0.015, x: 0.03, z: 0.017 }, { y: 0.005, x: 0.018, z: 0.014 }], 12, 3), shell);
    arm.wrist.add(palm);
    const finger = (x: number, y: number, z: number, a: number, b: number, splay: number) => {
      const base = new THREE.Group();
      base.position.set(x, y, z);
      base.rotation.z = splay;
      base.add(mesh(fingerGeometry(a * k), shell));
      const tip = new THREE.Group();
      tip.position.y = -a * k;
      tip.add(mesh(fingerGeometry(b * k), shell));
      base.add(tip);
      arm.wrist.add(base);
      arm.fingers.push(base, tip);
    };
    for (let f = 0; f < 4; f++) finger((f - 1.5) * 0.0185, -0.085, 0, f === 0 || f === 3 ? 0.036 : 0.042, 0.032, (f - 1.5) * 0.09);
    finger(-side * 0.036, -0.035, 0.008, 0.034, 0.028, -side * 0.7);
  });

  rig.legs.forEach((leg) => {
    leg.hip.add(mesh(new THREE.SphereGeometry(0.066 * g, 16, 12), ball));
    leg.hip.add(mesh(limb(d.thigh - 0.03, 0.066 * g, 0.047 * g, 0.074 * g), shell));
    leg.knee.add(mesh(new THREE.SphereGeometry(0.048 * g, 14, 10), ball));
    leg.knee.add(mesh(limb(d.shin - 0.03, 0.046 * g, 0.03 * g, 0.054 * g), shell));
    leg.ankle.add(mesh(new THREE.SphereGeometry(0.032 * g, 12, 8), ball));
    const foot = loft([{ y: -d.foot, x: 0.04 * g, z: 0.105, cz: 0.05 }, { y: -d.foot + 0.018, x: 0.046 * g, z: 0.118, cz: 0.052 }, { y: -d.foot * 0.35, x: 0.034 * g, z: 0.06, cz: 0.012 }, { y: 0.005, x: 0.024 * g, z: 0.028 }], 16, 3);
    leg.ankle.add(mesh(foot, shell));
  });
  return rig;
}

const HEAD = new THREE.Vector3();
const QUAT = new THREE.Quaternion();

/** Drives a rig: pose blending, breathing, sudden twitches, and a head that follows the lens. */
export class HumanoidAgent implements AgentModel {
  readonly root: THREE.Group;
  readonly face: THREE.Object3D;
  private yaw = 0;
  private pitch = 0;
  protected pose: AgentPose = "cell";
  protected variant: PoseVariant = "standard";

  constructor(
    readonly id: AgentId,
    readonly rig: Rig,
    private readonly poses: PoseSet,
    private readonly opts: {
      seed: number;
      breath?: number;
      /** How far the head may turn, in radians. */
      reach?: number;
      onUpdate?: (dt: number, state: AgentState, pose: AgentPose, variant: PoseVariant) => void;
    },
  ) {
    this.root = rig.root;
    this.face = rig.head;
    this.setPose("cell", "standard", true);
  }

  setPose(pose: AgentPose, variant: PoseVariant = "standard", snap = true): void {
    this.pose = pose;
    this.variant = variant;
    const set = this.poses[pose] ?? BASE_POSES[pose];
    this.rig.setPose(variant === "alt" ? (set.alt ?? set.standard) : set.standard, snap);
  }

  update(dt: number, state: AgentState): void {
    const { rig, opts } = this;
    const scare = this.pose === "jumpscare";
    const tension = state.tension ?? 0;
    rig.blend(damp(scare ? 26 : 7, dt));

    const breath = breathCycle(state.time, 1.1 + tension * 0.9, opts.seed) * (opts.breath ?? 1);
    const twitch = twitchImpulse(state.time, opts.seed, 5.2 - tension * 2.4, 0.42 + tension * 0.3);
    rig.chest.rotation.x += breath * 0.022;
    rig.chest.scale.setScalar(1 + breath * 0.006);
    rig.neck.rotation.z += twitch * 0.34;
    rig.arms[0].shoulder.rotation.x += twitch * 0.16;

    let yaw = 0;
    let pitch = 0;
    if (state.lookAt) {
      rig.neck.updateWorldMatrix(true, false);
      HEAD.copy(state.lookAt);
      rig.neck.worldToLocal(HEAD);
      HEAD.y -= rig.dims.neck + 0.1;
      const reach = opts.reach ?? 1.15;
      yaw = clamp(Math.atan2(HEAD.x, HEAD.z), -reach, reach);
      pitch = clamp(-Math.atan2(HEAD.y, Math.hypot(HEAD.x, HEAD.z)), -0.75, 0.6);
    }
    const k = damp(scare ? 30 : 3.2, dt);
    this.yaw += (yaw - this.yaw) * k;
    this.pitch += (pitch - this.pitch) * k;
    QUAT.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, "YXZ"));
    rig.head.quaternion.premultiply(QUAT);

    if (scare) {
      rig.head.rotation.z += Math.sin(state.time * 47) * 0.14;
      rig.arms[0].shoulder.rotation.x += Math.sin(state.time * 39) * 0.16;
      rig.arms[1].shoulder.rotation.x += Math.cos(state.time * 43) * 0.16;
    }
    opts.onUpdate?.(dt, state, this.pose, this.variant);
  }
}
