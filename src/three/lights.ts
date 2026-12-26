import * as THREE from "three";
import type { V3 } from "./kit";

export interface PointSpec {
  pos: V3;
  color: string;
  power: number;
  range?: number;
}

export interface LightPreset {
  sky: string;
  ground: string;
  ambient: number;
  /** The one shadow-casting lamp. */
  key: { pos: V3; target: V3; color: string; power: number; angle?: number; soft?: number };
  points: PointSpec[];
  fog: string;
  fogDensity: number;
  exposure?: number;
  /** Reflection strength. */
  env?: number;
}

const POINTS = 3;

/**
 * Every scene uses exactly these lights. A constant light count keeps one set of
 * compiled shaders for the whole game, so cutting between cameras never stalls.
 */
export class LightRig {
  readonly hemi = new THREE.HemisphereLight("#ffffff", "#000000", 0);
  readonly key = new THREE.SpotLight("#ffffff", 0, 0, 0.8, 0.6, 2);
  readonly points: THREE.PointLight[] = [];
  exposure = 1;
  private base: LightPreset | null = null;

  constructor(
    private readonly scene: THREE.Scene,
    shadowSize = 1024,
  ) {
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(shadowSize);
    this.key.shadow.bias = -0.0012;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.camera.near = 0.2;
    this.key.shadow.camera.far = 40;
    scene.add(this.hemi, this.key, this.key.target);
    for (let i = 0; i < POINTS; i++) {
      const light = new THREE.PointLight("#ffffff", 0, 0, 2);
      this.points.push(light);
      scene.add(light);
    }
    scene.fog = new THREE.FogExp2("#000000", 0.02);
    scene.background = new THREE.Color("#000000");
  }

  apply(preset: LightPreset, frame?: THREE.Matrix4): void {
    this.base = preset;
    const place = (target: THREE.Vector3, pos: V3) => {
      target.set(...pos);
      if (frame) target.applyMatrix4(frame);
    };
    this.hemi.color.set(preset.sky);
    this.hemi.groundColor.set(preset.ground);
    this.hemi.intensity = preset.ambient;
    place(this.key.position, preset.key.pos);
    place(this.key.target.position, preset.key.target);
    this.key.color.set(preset.key.color);
    this.key.intensity = preset.key.power;
    this.key.angle = preset.key.angle ?? 0.9;
    this.key.penumbra = preset.key.soft ?? 0.7;
    this.points.forEach((light, i) => {
      const spec = preset.points[i];
      light.intensity = spec ? spec.power : 0;
      if (!spec) return;
      place(light.position, spec.pos);
      light.color.set(spec.color);
      light.distance = spec.range ?? 0;
    });
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.set(preset.fog);
    fog.density = preset.fogDensity;
    (this.scene.background as THREE.Color).set(preset.fog);
    this.scene.environmentIntensity = preset.env ?? 0.35;
    this.exposure = preset.exposure ?? 1;
  }

  /** Scale the lamps of the current preset, for flicker and blackouts. */
  dim(key: number, points: number | number[] = key, ambient = 1): void {
    const base = this.base;
    if (!base) return;
    this.key.intensity = base.key.power * key;
    this.hemi.intensity = base.ambient * ambient;
    this.scene.environmentIntensity = (base.env ?? 0.35) * Math.max(0.12, ambient);
    this.points.forEach((light, i) => {
      const k = Array.isArray(points) ? (points[i] ?? 1) : points;
      light.intensity = (base.points[i]?.power ?? 0) * k;
    });
  }
}
