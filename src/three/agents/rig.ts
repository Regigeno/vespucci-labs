import * as THREE from "three";
import { deg, type V3 } from "../kit";

export interface Dims {
  thigh: number;
  shin: number;
  foot: number;
  hipW: number;
  /** Hips to chest joint. */
  waist: number;
  /** Chest joint to neck base. */
  chest: number;
  neck: number;
  shoulderW: number;
  upperArm: number;
  foreArm: number;
}

/** Joint angles in degrees. Forward and outward are positive for both sides. */
export interface Pose {
  /** Hip height. Omit to stand with the lower foot on the ground. */
  y?: number;
  x?: number;
  z?: number;
  hips?: V3;
  spine?: V3;
  chest?: V3;
  neck?: V3;
  head?: V3;
  /** [forward, outward, elbow bend, twist] */
  armL?: [number, number, number, number?];
  armR?: [number, number, number, number?];
  /** [bend, side] */
  handL?: [number, number];
  handR?: [number, number];
  /** Finger curl 0–1 for left and right. */
  curl?: [number, number];
  /** [forward, outward, knee bend] */
  legL?: V3;
  legR?: V3;
}

interface Arm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  fingers: THREE.Group[];
}

interface Leg {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
}

const joint = (parent: THREE.Object3D, x: number, y: number, z = 0): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

/** Humanoid skeleton. Meshes hang off the joints; poses are blended targets. */
export class Rig {
  readonly root = new THREE.Group();
  readonly hips: THREE.Group;
  readonly spine: THREE.Group;
  readonly chest: THREE.Group;
  readonly neck: THREE.Group;
  readonly head: THREE.Group;
  readonly arms: [Arm, Arm];
  readonly legs: [Leg, Leg];
  private readonly goals = new Map<THREE.Group, { from: THREE.Vector3; to: THREE.Vector3 }>();
  private readonly hipGoal = new THREE.Vector3();
  private readonly curlGoal: [number, number] = [0.25, 0.25];
  private readonly curl: [number, number] = [0.25, 0.25];

  constructor(readonly dims: Dims) {
    const d = dims;
    this.hips = joint(this.root, 0, d.thigh + d.shin + d.foot);
    this.spine = joint(this.hips, 0, 0.06);
    this.chest = joint(this.spine, 0, d.waist);
    this.neck = joint(this.chest, 0, d.chest);
    this.head = joint(this.neck, 0, d.neck);
    const arm = (side: 1 | -1): Arm => {
      const shoulder = joint(this.chest, side * d.shoulderW, d.chest - 0.06);
      const elbow = joint(shoulder, 0, -d.upperArm);
      const wrist = joint(elbow, 0, -d.foreArm);
      return { shoulder, elbow, wrist, fingers: [] };
    };
    const leg = (side: 1 | -1): Leg => {
      const hip = joint(this.hips, side * d.hipW, -0.02);
      const knee = joint(hip, 0, -d.thigh);
      const ankle = joint(knee, 0, -d.shin);
      return { hip, knee, ankle };
    };
    this.arms = [arm(1), arm(-1)];
    this.legs = [leg(1), leg(-1)];
    this.setPose({}, true);
  }

  setPose(p: Pose, snap = false): void {
    const goal = (node: THREE.Group, x: number, y: number, z: number) => {
      const to = new THREE.Vector3(deg(x), deg(y), deg(z));
      const known = this.goals.get(node);
      if (known) known.to = to;
      else this.goals.set(node, { from: to.clone(), to });
    };
    const plain = (node: THREE.Group, v: V3 | undefined) => goal(node, v?.[0] ?? 0, v?.[1] ?? 0, v?.[2] ?? 0);
    plain(this.hips, p.hips);
    plain(this.spine, p.spine);
    plain(this.chest, p.chest);
    plain(this.neck, p.neck);
    plain(this.head, p.head);
    const drop: number[] = [];
    ([p.armL, p.armR] as const).forEach((a, i) => {
      const side = i === 0 ? 1 : -1;
      const arm = this.arms[i];
      const [fwd, out, bend, twist] = a ?? [2, 7, 10, 0];
      goal(arm.shoulder, -fwd, (twist ?? 0) * side, out * side);
      goal(arm.elbow, -bend, 0, 0);
      const hand = (i === 0 ? p.handL : p.handR) ?? [0, 0];
      goal(arm.wrist, -hand[0], 0, hand[1] * side);
    });
    ([p.legL, p.legR] as const).forEach((l, i) => {
      const side = i === 0 ? 1 : -1;
      const leg = this.legs[i];
      const [fwd, out, bend] = l ?? [0, 2, 0];
      goal(leg.hip, -fwd, 0, out * side);
      goal(leg.knee, bend, 0, 0);
      goal(leg.ankle, fwd - bend, 0, -out * side);
      drop.push(this.dims.thigh * Math.cos(deg(fwd)) + this.dims.shin * Math.cos(deg(fwd - bend)));
    });
    this.hipGoal.set(p.x ?? 0, p.y ?? Math.max(...drop) + this.dims.foot + 0.02, p.z ?? 0);
    this.curlGoal[0] = p.curl?.[0] ?? 0.25;
    this.curlGoal[1] = p.curl?.[1] ?? 0.25;
    if (snap) this.blend(1);
  }

  /** Move toward the current pose by a 0–1 factor. Rotations added on top afterwards last one frame. */
  blend(k: number): void {
    for (const [node, { from, to }] of this.goals) {
      from.lerp(to, k);
      node.rotation.set(from.x, from.y, from.z);
    }
    this.hips.position.lerp(this.hipGoal, k);
    for (const i of [0, 1] as const) {
      this.curl[i] += (this.curlGoal[i] - this.curl[i]) * k;
      this.arms[i].fingers.forEach((f, n) => {
        const bend = -this.curl[i] * 1.5;
        f.rotation.x = n % 2 === 0 ? bend * 0.75 : bend;
      });
    }
  }
}
