import * as THREE from "three";
import { disposeTree, type V3 } from "../kit";
import { LightRig, type LightPreset } from "../lights";
import { makeCamera } from "../View3D";

/** A room built for one scene and freed when the scene ends. */
export class RoomSet {
  readonly scene = new THREE.Scene();
  readonly lights: LightRig;
  readonly camera: THREE.PerspectiveCamera;

  constructor(preset: LightPreset, fov: number, pos: V3, look: V3, shadowSize = 1024) {
    this.lights = new LightRig(this.scene, shadowSize);
    this.lights.apply(preset);
    this.camera = makeCamera(fov, pos, look);
  }

  frame(pos: V3, look: V3, fov = this.camera.fov): void {
    this.camera.fov = fov;
    this.camera.position.set(...pos);
    this.camera.lookAt(...look);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  dispose(): void {
    disposeTree(this.scene);
    this.lights.key.shadow.map?.dispose();
  }
}
