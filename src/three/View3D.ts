import * as THREE from "three";
import { STAGE_H, STAGE_W } from "../constants";
import type { V3 } from "./kit";
import { setReflections } from "./materials";

const MAX_W = 1920;
const MIN_QUALITY = 0.35;

/**
 * The one WebGL renderer. It sits under the DOM HUD and draws whichever scene is
 * active. CCTV feeds are drawn into a corner of the same canvas and copied out,
 * before the main view is drawn over them.
 */
export class View3D {
  readonly canvas: HTMLCanvasElement;
  readonly supported: boolean;
  /** Software rendering: skip multisampling and start at a lower resolution. */
  readonly lowPower: boolean;
  private readonly renderer: THREE.WebGLRenderer | null;
  private environment: THREE.Texture | null = null;
  private quality: number;
  private readonly fixedQuality: boolean;
  private stageScale = 1;
  private slow = 0;
  private fast = 0;
  private frames = 0;
  private raises = 0;

  constructor(quality: number | null) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "view3d";
    this.lowPower = isSoftwareRenderer();
    this.fixedQuality = quality !== null;
    this.quality = quality ?? (this.lowPower ? 0.5 : 1);
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !this.lowPower, powerPreference: "high-performance" });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.setPixelRatio(1);
    } catch {
      renderer = null;
    }
    this.renderer = renderer;
    this.supported = renderer !== null;
    if (renderer) {
      this.environment = buildEnvironment(renderer);
      setReflections(this.environment);
    }
    this.applySize();
  }

  setStageScale(scale: number): void {
    this.stageScale = scale * Math.min(2, window.devicePixelRatio || 1);
    this.applySize();
  }

  show(on: boolean): void {
    this.canvas.style.display = on ? "" : "none";
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, exposure = 1): void {
    const r = this.renderer;
    if (!r) return;
    this.prepare(scene, camera, STAGE_W / STAGE_H);
    r.setScissorTest(false);
    r.setViewport(0, 0, this.canvas.width, this.canvas.height);
    r.toneMappingExposure = exposure;
    r.render(scene, camera);
  }

  /** Render into a 2D canvas. Call before `render` in the same frame. */
  capture(ctx: CanvasRenderingContext2D, scene: THREE.Scene, camera: THREE.PerspectiveCamera, exposure = 1): void {
    const r = this.renderer;
    if (!r) return;
    const { width, height } = ctx.canvas;
    const fit = Math.min(1, this.canvas.width / width, this.canvas.height / height, this.quality < 1 ? this.quality * 1.15 : 1);
    const w = Math.max(16, Math.floor(width * fit));
    const h = Math.max(16, Math.floor(height * fit));
    this.prepare(scene, camera, width / height);
    r.setScissorTest(true);
    r.setViewport(0, 0, w, h);
    r.setScissor(0, 0, w, h);
    r.toneMappingExposure = exposure;
    r.render(scene, camera);
    r.setScissorTest(false);
    ctx.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, width, height);
  }

  /** Render to a texture that another scene can show, such as a bank of monitors. */
  renderTo(target: THREE.WebGLRenderTarget, scene: THREE.Scene, camera: THREE.PerspectiveCamera, exposure = 1): void {
    const r = this.renderer;
    if (!r) return;
    this.prepare(scene, camera, target.width / target.height);
    r.toneMappingExposure = exposure;
    r.setRenderTarget(target);
    r.render(scene, camera);
    r.setRenderTarget(null);
  }

  compile(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    this.prepare(scene, camera, STAGE_W / STAGE_H);
    this.renderer?.compile(scene, camera);
  }

  /** Lower the resolution when frames run long, and raise it again when there is room. */
  tune(seconds: number): void {
    if (this.fixedQuality || document.hidden) return;
    this.frames += 1;
    if (seconds > 1 / 38) this.slow += 1;
    else if (seconds < 1 / 55) this.fast += 1;
    if (this.frames < 50) return;
    if (this.slow > 32 && this.quality > MIN_QUALITY) {
      this.quality = Math.max(MIN_QUALITY, this.quality * 0.84);
      this.applySize();
    } else if (this.fast > 46 && this.quality < 1 && this.raises < 3) {
      this.raises += 1;
      this.quality = Math.min(1, this.quality * 1.15);
      this.applySize();
    }
    this.frames = this.slow = this.fast = 0;
  }

  private prepare(scene: THREE.Scene, camera: THREE.PerspectiveCamera, aspect: number): void {
    if (scene.environment !== this.environment) scene.environment = this.environment;
    if (Math.abs(camera.aspect - aspect) > 0.001) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }

  private applySize(): void {
    if (!this.renderer) return;
    const w = Math.round(Math.min(MAX_W, STAGE_W * this.stageScale) * this.quality);
    const width = Math.max(320, w);
    const height = Math.round((width * STAGE_H) / STAGE_W);
    if (width !== this.canvas.width || height !== this.canvas.height) this.renderer.setSize(width, height, false);
  }
}

function isSoftwareRenderer(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return false;
  }
}

/** A dark room with a few strip lights, so chrome and glass have something to reflect. */
function buildEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const shell = new THREE.Mesh(new THREE.BoxGeometry(10, 6, 10), new THREE.MeshBasicMaterial({ color: "#11161a", side: THREE.BackSide }));
  scene.add(shell);
  const strip = (color: string, power: number, size: V3, pos: V3) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    m.position.set(...pos);
    scene.add(m);
  };
  strip("#dcefff", 9, [5, 0.1, 0.5], [0, 2.9, -1.5]);
  strip("#dcefff", 6, [5, 0.1, 0.4], [0, 2.9, 2.5]);
  strip("#8fc4d8", 1.6, [0.1, 3, 1.2], [-4.9, 0, 0]);
  strip("#ffcf94", 1.8, [0.1, 1.6, 0.8], [4.9, 0.4, -2]);
  strip("#1d262c", 1, [10, 0.1, 10], [0, -2.95, 0]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  return target.texture;
}

export function makeCamera(fov: number, pos: V3 = [0, 1.6, 0], look: V3 = [0, 1.6, -1]): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(fov, STAGE_W / STAGE_H, 0.04, 160);
  camera.position.set(...pos);
  camera.lookAt(...look);
  return camera;
}

/** Stage-pixel rectangle that encloses an object, for laying DOM hotspots over it. Null when off screen. */
export function stageRect(
  object: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  pad = 0,
): { left: number; top: number; width: number; height: number } | null {
  BOX.setFromObject(object);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 8; i++) {
    POINT.set(i & 1 ? BOX.max.x : BOX.min.x, i & 2 ? BOX.max.y : BOX.min.y, i & 4 ? BOX.max.z : BOX.min.z);
    LOCAL.copy(POINT).applyMatrix4(camera.matrixWorldInverse);
    if (LOCAL.z > -camera.near) return null;
    POINT.project(camera);
    const x = (POINT.x * 0.5 + 0.5) * STAGE_W;
    const y = (0.5 - POINT.y * 0.5) * STAGE_H;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  if (maxX < 0 || minX > STAGE_W || maxY < 0 || minY > STAGE_H) return null;
  return { left: minX - pad, top: minY - pad, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 };
}

const BOX = new THREE.Box3();
const POINT = new THREE.Vector3();
const LOCAL = new THREE.Vector3();

/** Pointer in stage pixels to a pick ray. */
export function pickRay(x: number, y: number, camera: THREE.PerspectiveCamera): THREE.Raycaster {
  RAY.setFromCamera(new THREE.Vector2((x / STAGE_W) * 2 - 1, 1 - (y / STAGE_H) * 2), camera);
  return RAY;
}

const RAY = new THREE.Raycaster();
