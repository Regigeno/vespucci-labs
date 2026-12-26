import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CAMERAS, agentsAtNode, cameraZone } from "../src/night/cameras";
import { ROSTER, homeCell, type AgentId, type NodeId } from "../src/sim/types";
import { ALL_CAMERA_ZONES, ALL_POSES, createAgent, placeFace, rollPoseVariant } from "../src/three/agents";

/** Joint positions, so two poses can be compared. */
function silhouette(root: THREE.Object3D): number[] {
  root.updateWorldMatrix(true, true);
  const out: number[] = [];
  const p = new THREE.Vector3();
  root.traverse((o) => out.push(...o.getWorldPosition(p).toArray()));
  return out;
}

const furthest = (a: number[], b: number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

describe("3D residents", () => {
  it.each(ROSTER)("%s holds every pose in both variants without breaking", (id) => {
    const model = createAgent(id);
    expect(model.id).toBe(id);
    for (const pose of ALL_POSES) {
      for (const variant of ["standard", "alt"] as const) {
        model.setPose(pose, variant, true);
        for (let i = 0; i < 10; i++) model.update(0.1, { time: i * 0.1, tension: 0.7, lookAt: new THREE.Vector3(0, 1.4, 3) });
        const box = new THREE.Box3().setFromObject(model.root);
        const size = box.getSize(new THREE.Vector3());
        expect(size.toArray().every(Number.isFinite), `${pose} ${variant}`).toBe(true);
        expect(size.y, `${pose} ${variant}`).toBeGreaterThan(0.4);
        expect(size.y, `${pose} ${variant}`).toBeLessThan(4);
      }
    }
  });

  it.each(ROSTER)("%s stands differently in the cell, the spine and the airlock", (id) => {
    const shapes = ALL_CAMERA_ZONES.map((zone) => {
      const model = createAgent(id);
      model.setPose(zone, "standard", true);
      model.update(0, { time: 0 });
      return silhouette(model.root);
    });
    expect(furthest(shapes[0], shapes[1])).toBeGreaterThan(0.05);
    expect(furthest(shapes[1], shapes[2])).toBeGreaterThan(0.05);
  });

  it("puts a jumpscare's face exactly where the camera is looking", () => {
    const target = new THREE.Vector3(0.2, 1.5, -0.6);
    for (const id of ROSTER) {
      const model = createAgent(id);
      model.setPose("jumpscare", "standard", true);
      placeFace(model, target);
      model.root.updateWorldMatrix(true, true);
      expect(model.face.getWorldPosition(new THREE.Vector3()).distanceTo(target)).toBeLessThan(1e-6);
    }
  });

  it("rolls both the standard and the rare alternate pose", () => {
    const variants = new Set(Array.from({ length: 40 }, (_, i) => rollPoseVariant(i + 1)));
    expect(variants).toEqual(new Set(["standard", "alt"]));
  });
});

describe("cameras", () => {
  it("covers ten rooms, with CAM 10 on Mercury and dead", () => {
    expect(ROSTER).toHaveLength(8);
    expect(CAMERAS).toHaveLength(10);
    for (const cam of CAMERAS) expect(cameraZone(cam.node)).toBe(cam.node === "airlock" || cam.node === "spine" ? cam.node : "cell");
    expect(CAMERAS.find((c) => c.node === "cell_mercury")).toMatchObject({ code: "10", label: "Mercury", noSignal: true });
  });

  it("reports everyone in a room", () => {
    const locations = Object.fromEntries(ROSTER.map((a) => [a, homeCell(a)])) as Record<AgentId, NodeId>;
    locations.gpt = "spine";
    locations.gemini = "spine";
    expect(agentsAtNode("spine", locations)).toEqual(["gpt", "gemini"]);
    expect(agentsAtNode("cell_gpt", locations)).toEqual([]);
  });
});
