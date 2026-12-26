import * as THREE from "three";
import { PALETTE, clamp, damp } from "../../gfx/palette";
import { Kit, mesh, type V3 } from "../kit";
import { M, canvasTexture, glow, label, lightCone, mat, ownMat } from "../materials";
import { chair, crt, dustMotes, pipe, rack, sign, tubeFitting } from "./props";

export const DOOR = { x0: 0.75, x1: 2.25, h: 2.3 };
const SHUTTER_TRAVEL = 2.32;

export interface OfficeState {
  time: number;
  /** Hours into the shift, for the wall clock. */
  hours: number;
  sealShut: boolean;
  forcedOpen: boolean;
  heat: number;
  occupied: boolean;
  ringing: boolean;
  onCall: boolean;
  alert: boolean;
  /** Brightness of the ceiling tube, 0–1. */
  tube: number;
  power: boolean;
  fuses: { a: number; b: number; seated: "a" | "b" };
}

interface Fuse {
  slot: THREE.Group;
  fill: THREE.Mesh;
  liquid: THREE.MeshStandardMaterial;
  lamp: THREE.MeshStandardMaterial;
}

/** Monitoring Station 4: the desk, the seal, and the fuse wall behind the chair. */
export class Office {
  readonly root = new THREE.Group();
  readonly monitor = new THREE.Group();
  readonly phone = new THREE.Group();
  /** Props that only the story scenes put on the desk. */
  readonly recorder = new THREE.Group();
  readonly note: THREE.Group;
  /** Tape speed, 0 when stopped. */
  playing = 0;
  private readonly reels = [new THREE.Group(), new THREE.Group()];
  private readonly recLamp = ownMat({ color: "#1c0705", emissive: PALETTE.alertRed, glow: 0 });
  private readonly needle = new THREE.Group();
  readonly fuseA: THREE.Object3D;
  readonly fuseB: THREE.Object3D;
  private readonly shutter = new THREE.Group();
  private readonly shutterPaint: THREE.MeshStandardMaterial;
  private shut = 0;
  private readonly handset = new THREE.Group();
  private readonly phoneLamp = ownMat({ color: "#1a0805", emissive: PALETTE.ledAmber, glow: 0 });
  private readonly tube = ownMat({ color: "#20262a", emissive: "#dff2ff", glow: 2 });
  private readonly cone: THREE.Mesh;
  private readonly lampOpen = ownMat({ color: "#0a140c", emissive: PALETTE.ledGreen, glow: 0 });
  private readonly lampShut = ownMat({ color: "#1a0a08", emissive: PALETTE.alertRed, glow: 0 });
  private readonly beacon = ownMat({ color: "#260806", emissive: "#ff3320", glow: 0 });
  private readonly beaconGlow = glow("#ff3a22", 0.9, 0);
  private readonly hands: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly screen: THREE.MeshStandardMaterial;
  private readonly screenGlow = glow("#8fe6d0", 1.5, 0.05);
  private readonly motes = dustMotes(140, [-3, 0.4, 0.3], [3.2, 2.8, 5]);
  private readonly fuses: { a: Fuse; b: Fuse };

  constructor() {
    this.buildShell();
    this.buildDesk();
    this.screen = this.buildMonitor();
    this.buildPhone();
    this.buildRecorder();
    this.note = this.buildNote();
    this.shutterPaint = this.buildShutter();
    this.buildWallPieces();
    this.fuses = { a: this.buildFuse("A", -0.45 + 0.38), b: this.buildFuse("B", -0.45 - 0.38) };
    this.fuseA = this.fuses.a.slot;
    this.fuseB = this.fuses.b.slot;
    this.buildFuseCabinet();

    const lamp = new THREE.Group();
    lamp.position.set(0.1, 2.72, 2.3);
    for (const z of [-0.05, 0.05]) lamp.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.3, 8), this.tube, [0, 0, z], [0, 0, 90]));
    lamp.children.forEach((c) => (c.castShadow = false));
    this.cone = lightCone("#cfe8f6", 0.5, 2.1, 2.3, 0.05);
    lamp.add(this.cone);
    this.root.add(lamp, this.motes);
  }

  private buildShell(): void {
    const k = new Kit();
    const wall = M.concrete();
    // Front wall with the seal opening. The header is hollow so the shutter can rise into it.
    k.box(wall, 3.95, 2.9, 0.2, [-1.225, 1.45, -0.1]);
    k.box(wall, 1.15, 2.9, 0.2, [2.825, 1.45, -0.1]);
    k.box(wall, 1.5, 0.6, 0.05, [1.5, 2.6, -0.025]);
    k.box(wall, 1.5, 0.6, 0.05, [1.5, 2.6, -0.175]);
    k.box(wall, 0.2, 2.9, 5.6, [-3.3, 1.45, 2.7]);
    k.box(wall, 0.2, 2.9, 5.6, [3.5, 1.45, 2.7]);
    k.box(wall, 6.6, 2.9, 0.2, [0.1, 1.45, 5.5]);
    k.box(M.floor(), 6.8, 0.1, 5.8, [0.1, -0.05, 2.7]);
    k.box(M.ceiling(), 6.8, 0.1, 5.8, [0.1, 2.95, 2.7]);
    k.box(M.concreteDark(), 6.6, 0.14, 0.03, [0.1, 0.07, 5.39]);
    k.box(M.concreteDark(), 3.95, 0.14, 0.03, [-1.225, 0.07, 0.015]);

    // Door frame, hazard sill, and the track the seal runs in.
    for (const x of [DOOR.x0 - 0.07, DOOR.x1 + 0.07]) {
      k.box(M.steelDark(), 0.14, DOOR.h + 0.1, 0.12, [x, (DOOR.h + 0.1) / 2, 0.05]);
      k.box(M.hazard(), 0.05, DOOR.h, 0.02, [x, DOOR.h / 2, 0.118]);
    }
    k.box(M.steelDark(), 1.78, 0.16, 0.14, [1.5, DOOR.h + 0.12, 0.06]);
    k.box(M.hazard(), 1.5, 0.012, 0.22, [1.5, 0.006, -0.08]);

    // Services overhead.
    k.box(M.steelDark(), 6.6, 0.04, 0.34, [0.1, 2.66, 0.55]);
    for (let i = 0; i < 5; i++) k.tube(M.rubber(), [[-3.1, 2.7, 0.44 + i * 0.05], [-1, 2.695, 0.46 + i * 0.045], [1.2, 2.7, 0.43 + i * 0.055], [3.3, 2.7, 0.45 + i * 0.05]], 0.016);
    pipe(k, [-3.1, 2.55, 0.16], [3.3, 2.55, 0.16], 0.045, M.steelLight());
    pipe(k, [3.32, 0, 0.42], [3.32, 2.9, 0.42], 0.06, M.steel());
    pipe(k, [-3.12, 0, 0.6], [-3.12, 2.9, 0.6], 0.04, M.steelLight());
    tubeFitting(k, [0.1, 2.77, 2.3], 0, 1.3, false);

    // Left wall: racks and a filing cabinet. Right wall: shelf and lockers.
    rack(k, [-2.86, 0, 1.5], 90, 11);
    rack(k, [-2.86, 0, 2.28], 90, 12);
    k.round(M.steel(), 0.5, 1.28, 0.6, 0.015, [-2.92, 0.64, 3.3]);
    for (let i = 0; i < 4; i++) k.box(M.steelLight(), 0.02, 0.02, 0.16, [-2.655, 0.28 + i * 0.3, 3.3]);
    for (let i = 0; i < 3; i++) {
      k.round(mat({ color: "#46535a", rough: 0.6, metal: 0.4, tex: "metal" }), 0.5, 1.9, 0.46, 0.015, [3.14, 0.95, 2.5 + i * 0.48]);
      for (let v = 0; v < 4; v++) k.box(M.black(), 0.008, 0.012, 0.2, [2.886, 1.6 + v * 0.04, 2.5 + i * 0.48]);
      k.box(M.steelLight(), 0.02, 0.12, 0.02, [2.88, 1, 2.68 + i * 0.48]);
    }
    k.box(M.woodDark(), 0.4, 0.04, 1.3, [3.2, 1.45, 1.35]);
    for (let i = 0; i < 9; i++) k.box(mat({ color: ["#39474f", "#6d3b2f", "#4c5a3f", "#8a7b55"][i % 4], rough: 0.8 }), 0.26, 0.3, 0.07, [3.24, 1.62, 0.86 + i * 0.085], [0, 0, i === 8 ? 12 : 0]);
    chair(k, [2.3, 0, 4.2], 205);
    k.box(M.beige(), 0.42, 0.34, 0.32, [2.1, 0.17, 0.55], [0, 12, 0]);
    k.box(M.beige(), 0.36, 0.26, 0.3, [2.62, 0.13, 0.4], [0, -16, 0]);
    this.root.add(k.build());
  }

  private buildDesk(): void {
    const k = new Kit();
    k.round(M.woodDark(), 2.5, 0.045, 0.86, 0.012, [-0.62, 0.738, 1.52]);
    k.box(M.steelDark(), 2.4, 0.5, 0.03, [-0.62, 0.48, 1.13]);
    for (const x of [-1.8, 0.56]) k.box(M.steelDark(), 0.05, 0.72, 0.76, [x, 0.36, 1.52]);
    k.round(M.steelDark(), 0.42, 0.6, 0.6, 0.01, [0.3, 0.41, 1.54]);
    // Keyboard, papers, mug, ashtray, reading lamp.
    k.round(M.beige(), 0.46, 0.028, 0.17, 0.008, [-0.74, 0.776, 1.74], [3, 2, 0]);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) k.box(M.plastic(), 0.026, 0.012, 0.027, [-0.945 + c * 0.032, 0.796 + r * -0.0015, 1.69 + r * 0.033], [3, 2, 0]);
    k.box(M.paper(), 0.21, 0.003, 0.29, [0.02, 0.763, 1.74], [0, 14, 0]);
    k.box(M.paper(), 0.21, 0.003, 0.29, [0.05, 0.767, 1.7], [0, -7, 0]);
    k.box(M.wood(), 0.24, 0.006, 0.33, [0.36, 0.764, 1.62], [0, -22, 0]);
    k.box(M.paper(), 0.21, 0.004, 0.29, [0.36, 0.77, 1.63], [0, -22, 0]);
    k.box(M.steelLight(), 0.08, 0.012, 0.03, [0.31, 0.776, 1.5], [0, -22, 0]);
    k.cyl(mat({ color: "#7c2d22", rough: 0.35 }), 0.04, 0.036, 0.095, [-1.02, 0.81, 1.79]);
    k.cyl(mat({ color: "#140c07", rough: 0.1 }), 0.034, 0.034, 0.004, [-1.02, 0.85, 1.79]);
    k.add(new THREE.TorusGeometry(0.026, 0.007, 8, 16), mat({ color: "#7c2d22", rough: 0.35 }), [-1.066, 0.812, 1.79]);
    k.cyl(M.steelDark(), 0.08, 0.09, 0.025, [-1.66, 0.773, 1.34]);
    pipe(k, [-1.66, 0.78, 1.34], [-1.76, 1.08, 1.3], 0.008, M.steelLight());
    pipe(k, [-1.76, 1.08, 1.3], [-1.54, 1.26, 1.4], 0.008, M.steelLight());
    k.cyl(M.steelDark(), 0.03, 0.085, 0.1, [-1.515, 1.235, 1.425], [24, 0, 24]);
    k.tube(M.rubber(), [[-0.75, 0.8, 1.05], [-0.6, 0.5, 0.95], [-0.2, 0.04, 0.8], [0.3, 0.02, 0.4], [0.5, 0.05, 0.08]], 0.011);
    this.root.add(k.build());

    const note = label(0.13, 0.13, (ctx, w, h) => {
      ctx.fillStyle = "#d9c25c";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#2a2413";
      ctx.font = `italic 600 ${h * 0.2}px Georgia, serif`;
      ctx.fillText("don't", w * 0.14, h * 0.34);
      ctx.fillText("wait for", w * 0.14, h * 0.58);
      ctx.fillText("the phone", w * 0.14, h * 0.82);
    }, { px: 128 });
    note.position.set(-0.46, 1.0, 1.492);
    note.rotation.z = -0.08;
    this.root.add(note);
  }

  private buildMonitor(): THREE.MeshStandardMaterial {
    const k = new Kit();
    crt(k, [0, 0, 0], 0, 0.56);
    this.monitor.add(k.build());
    const texture = canvasTexture(512, 384, (ctx, w, h) => {
      ctx.fillStyle = "#04110d";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#7fe6bd";
      ctx.textAlign = "center";
      ctx.font = `600 ${h * 0.085}px monospace`;
      ctx.fillText("VESPUCCI LABS", w / 2, h * 0.27);
      ctx.font = `500 ${h * 0.055}px monospace`;
      ctx.fillText("CONTAINMENT TERMINAL", w / 2, h * 0.37);
      ctx.strokeStyle = "#7fe6bd";
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.2, h * 0.5, w * 0.6, h * 0.2);
      ctx.font = `600 ${h * 0.07}px monospace`;
      ctx.fillText("CLICK / SPACE", w / 2, h * 0.625);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 2);
    });
    const screen = ownMat({ color: "#04110d", rough: 0.15, emissive: "#ffffff", glow: 0.9 });
    screen.emissiveMap = texture;
    const glass = mesh(new THREE.PlaneGeometry(0.43, 0.305), screen, [0, 0.278, 0.163]);
    glass.castShadow = false;
    this.screenGlow.position.set(0, 0.28, 0.24);
    this.monitor.add(glass, this.screenGlow);
    this.monitor.position.set(-0.75, 0.76, 1.36);
    this.monitor.rotation.y = 0.06;
    this.root.add(this.monitor);
    return screen;
  }

  private buildPhone(): void {
    const k = new Kit();
    const body = mat({ color: "#5c1f18", rough: 0.3 });
    k.round(body, 0.2, 0.06, 0.22, 0.02, [0, 0.03, 0]);
    k.round(body, 0.15, 0.05, 0.1, 0.018, [0, 0.075, -0.045]);
    for (const x of [-0.055, 0.055]) k.round(body, 0.026, 0.04, 0.06, 0.008, [x, 0.108, -0.045]);
    k.cyl(M.steelLight(), 0.052, 0.052, 0.008, [0, 0.066, 0.05], [8, 0, 0]);
    for (let i = 0; i < 10; i++) {
      const a = 0.6 + (i / 10) * Math.PI * 1.7;
      k.cyl(M.black(), 0.0075, 0.0075, 0.004, [Math.cos(a) * 0.037, 0.0715, 0.05 + Math.sin(a) * 0.037], [8, 0, 0], 10);
    }
    this.phone.add(k.build());
    const h = new Kit();
    h.round(body, 0.23, 0.03, 0.036, 0.014, [0, 0.026, 0]);
    for (const x of [-0.095, 0.095]) h.cyl(body, 0.027, 0.031, 0.036, [x, 0.004, 0]);
    this.handset.add(h.build());
    this.handset.position.set(0, 0.137, -0.045);
    const lamp = mesh(new THREE.SphereGeometry(0.008, 10, 8), this.phoneLamp, [0.075, 0.066, 0.085]);
    this.phone.add(this.handset, lamp);
    this.phone.position.set(-0.24, 0.76, 1.4);
    this.phone.rotation.y = -0.12;
    this.root.add(this.phone);
  }

  private buildRecorder(): void {
    const k = new Kit();
    const shell = mat({ color: "#2b2f31", rough: 0.45, metal: 0.3 });
    k.round(shell, 0.36, 0.075, 0.27, 0.014, [0, 0.0375, 0]);
    k.box(M.steelLight(), 0.345, 0.004, 0.165, [0, 0.0755, -0.04]);
    k.box(M.black(), 0.13, 0.02, 0.03, [0, 0.085, 0.022]);
    for (const x of [-0.05, 0.05]) k.cyl(M.steelLight(), 0.006, 0.006, 0.022, [x, 0.087, 0.004], [0, 0, 0], 12);
    for (let i = 0; i < 5; i++) k.round(i === 1 ? mat({ color: "#8d2a1e", rough: 0.4 }) : M.beige(), 0.034, 0.016, 0.03, 0.004, [-0.13 + i * 0.041, 0.082, 0.095], [i === 2 ? 8 : 0, 0, 0]);
    k.box(M.paper(), 0.085, 0.004, 0.044, [0.118, 0.077, 0.093]);
    this.recorder.add(k.build());
    this.reels.forEach((reel, i) => {
      const r = new Kit();
      const flange = mat({ color: "#aeb6b9", rough: 0.3, metal: 0.8 });
      const tape = mat({ color: "#2c1a12", rough: 0.5 });
      r.cyl(tape, i ? 0.046 : 0.062, i ? 0.046 : 0.062, 0.009, [0, 0, 0], [0, 0, 0], 30);
      r.cyl(flange, 0.02, 0.02, 0.014, [0, 0.001, 0]);
      for (let a = 0; a < 3; a++) r.box(flange, 0.148, 0.002, 0.016, [0, 0.0065, 0], [0, a * 60, 0]);
      r.add(new THREE.TorusGeometry(0.073, 0.003, 6, 36), flange, [0, 0.006, 0], [90, 0, 0]);
      reel.add(r.build());
      reel.position.set(i ? 0.086 : -0.086, 0.084, -0.052);
      this.recorder.add(reel);
    });
    this.needle.add(mesh(new THREE.BoxGeometry(0.0016, 0.001, 0.03), M.led("#ff4a30"), [0, 0, -0.015]));
    this.needle.position.set(0.118, 0.0805, 0.11);
    const lamp = mesh(new THREE.SphereGeometry(0.006, 10, 8), this.recLamp, [0.045, 0.079, 0.095]);
    this.recorder.add(this.needle, lamp);
    this.recorder.position.set(0.05, 0.768, 1.68);
    this.recorder.rotation.y = -0.16;
    this.recorder.visible = false;
    this.root.add(this.recorder);
  }

  private buildNote(): THREE.Group {
    const note = new THREE.Group();
    const page = label(0.2, 0.25, (ctx, w, h) => {
      ctx.fillStyle = "#e6dcc2";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(90,70,40,0.12)";
      ctx.fillRect(0, h * 0.49, w, h * 0.012);
      ctx.fillStyle = "#232026";
      ctx.font = `italic 600 ${h * 0.088}px Georgia, serif`;
      ["Stay at the", "station until", "seven.", "", "Be very sure."].forEach((line, i) => ctx.fillText(line, w * 0.12, h * (0.2 + i * 0.13)));
    }, { px: 420 });
    page.rotation.x = -Math.PI / 2;
    page.receiveShadow = true;
    note.add(page);
    note.position.set(0.04, 0.772, 1.7);
    note.rotation.y = 0.1;
    note.visible = false;
    this.root.add(note);
    return note;
  }

  private buildShutter(): THREE.MeshStandardMaterial {
    const paint = ownMat({ color: "#5b666d", rough: 0.42, metal: 0.7, tex: "metal", bump: 0.4, emissive: "#d8340a", glow: 0 });
    const k = new Kit();
    const w = DOOR.x1 - DOOR.x0;
    k.box(paint, w, DOOR.h, 0.05, [0, DOOR.h / 2, 0]);
    for (let i = 0; i < 6; i++) k.box(paint, w, 0.06, 0.075, [0, 0.36 + i * 0.36, 0]);
    k.box(M.hazard(), w, 0.2, 0.062, [0, 0.12, 0]);
    k.box(M.rubber(), w, 0.03, 0.08, [0, 0.015, 0]);
    this.shutter.add(k.build());
    const stencil = label(0.9, 0.34, (ctx, W, H) => {
      ctx.fillStyle = "#59646b";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#c9c0a5";
      ctx.textAlign = "center";
      ctx.font = `700 ${H * 0.52}px "Helvetica Neue", Arial, sans-serif`;
      ctx.fillText("B2-07", W / 2, H * 0.56);
      ctx.font = `600 ${H * 0.16}px "Helvetica Neue", Arial, sans-serif`;
      ctx.fillText("KEEP CLEAR OF SEAL", W / 2, H * 0.84);
    }, { px: 384 });
    stencil.position.set(0, 1.62, 0.042);
    this.shutter.add(stencil);
    this.shutter.position.set(1.5, SHUTTER_TRAVEL, -0.1);
    this.root.add(this.shutter);
    return paint;
  }

  private buildWallPieces(): void {
    const k = new Kit();
    // Seal control box beside the door.
    k.round(M.steel(), 0.26, 0.42, 0.09, 0.012, [2.66, 1.42, 0.045]);
    k.cyl(M.black(), 0.03, 0.03, 0.03, [2.66, 1.3, 0.1], [90, 0, 0]);
    pipe(k, [2.66, 1.63, 0.03], [2.66, 2.55, 0.03], 0.014, M.steelDark());
    k.cyl(M.black(), 0.06, 0.07, 0.04, [2.66, 1.94, 0.05], [90, 0, 0]);
    this.root.add(k.build());
    const lampAt = (material: THREE.Material, x: number, y: number) => {
      const m = mesh(new THREE.SphereGeometry(0.024, 14, 10), material, [x, y, 0.094]);
      m.castShadow = false;
      this.root.add(m);
    };
    lampAt(this.lampOpen, 2.6, 1.52);
    lampAt(this.lampShut, 2.72, 1.52);
    this.root.add(mesh(new THREE.SphereGeometry(0.052, 16, 12), this.beacon, [2.66, 1.94, 0.1]));
    this.beaconGlow.position.set(2.66, 1.94, 0.2);
    this.root.add(this.beaconGlow);

    const warn = sign("CLOSE SEAL", 0.62, 0.24, { bg: "#a8842c", sub: "WHEN AIRLOCK BEACON IS LIT", size: 0.42 });
    warn.position.set(0.22, 1.9, 0.004);
    const poster = label(0.62, 0.86, drawPoster, { px: 384 });
    poster.position.set(-0.75, 1.93, 0.004);
    poster.rotation.z = 0.012;
    const map = label(0.86, 0.6, drawPlan, { px: 512 });
    map.position.set(-1.78, 1.92, 0.004);
    this.root.add(warn, poster, map);

    const face = label(0.3, 0.3, (ctx, w) => {
      ctx.fillStyle = "#d9d4c5";
      ctx.fillRect(0, 0, w, w);
      ctx.translate(w / 2, w / 2);
      ctx.fillStyle = "#1c1f21";
      for (let i = 0; i < 60; i++) {
        ctx.save();
        ctx.rotate((i / 60) * Math.PI * 2);
        const major = i % 5 === 0;
        ctx.fillRect(-w * (major ? 0.009 : 0.004), -w * 0.44, w * (major ? 0.018 : 0.008), w * (major ? 0.07 : 0.03));
        ctx.restore();
      }
    }, { px: 256 });
    face.geometry = new THREE.CircleGeometry(0.15, 36);
    const clock = new THREE.Group();
    clock.position.set(0.22, 2.34, 0.03);
    clock.add(mesh(new THREE.TorusGeometry(0.152, 0.014, 10, 40), M.black()), face);
    const ink = M.black();
    this.hands[0].add(mesh(new THREE.BoxGeometry(0.01, 0.08, 0.004), ink, [0, 0.032, 0.006]));
    this.hands[1].add(mesh(new THREE.BoxGeometry(0.006, 0.12, 0.004), ink, [0, 0.05, 0.01]));
    clock.add(...this.hands);
    this.root.add(clock);
  }

  private buildFuse(name: string, x: number): Fuse {
    const slot = new THREE.Group();
    slot.position.set(x, 1.34, 5.3);
    slot.rotation.y = Math.PI;
    const k = new Kit();
    for (const y of [-0.34, 0.34]) {
      k.cyl(M.brass(), 0.098, 0.098, 0.07, [0, y, 0]);
      k.cyl(M.steelDark(), 0.07, 0.07, 0.05, [0, y + Math.sign(y) * 0.055, 0]);
      k.box(M.steelDark(), 0.09, 0.05, 0.12, [0, y + Math.sign(y) * 0.04, -0.07]);
    }
    slot.add(k.build());
    const liquid = ownMat({ color: "#3a2208", rough: 0.4, emissive: "#ffa02e", glow: 1 });
    const fill = mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.6, 22).translate(0, 0.3, 0), liquid, [0, -0.3, 0]);
    fill.castShadow = false;
    const glass = mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.62, 26, 1, true), M.glass());
    const lamp = ownMat({ color: "#0b120c", emissive: PALETTE.ledGreen, glow: 0 });
    const plate = sign(`FUSE ${name}`, 0.24, 0.075, { size: 0.56 });
    plate.position.set(0, -0.52, -0.012);
    slot.add(fill, glass, mesh(new THREE.SphereGeometry(0.018, 12, 8), lamp, [0, 0.49, 0]), plate);
    this.root.add(slot);
    return { slot, fill, liquid, lamp };
  }

  private buildFuseCabinet(): void {
    const k = new Kit();
    const at: V3 = [-0.45, 0, 5.4];
    k.at(at, 180, () => {
      k.round(M.steelDark(), 1.5, 1.42, 0.1, 0.02, [0, 1.36, 0.03]);
      k.box(M.black(), 1.36, 1.28, 0.02, [0, 1.36, 0.085]);
      for (const x of [-0.72, 0.72]) k.box(M.hazard(), 0.05, 1.42, 0.02, [x, 1.36, 0.09]);
      for (const s of [-1, 1]) {
        k.tube(M.rubber(), [[s * 0.38, 1.76, 0.02], [s * 0.36, 2.2, 0.04], [s * 0.5, 2.5, 0.06], [s * 0.7, 2.88, 0.06]], 0.028);
        k.tube(M.rubber(), [[s * 0.38, 0.92, 0.04], [s * 0.4, 0.6, 0.06], [s * 0.6, 0.3, 0.06], [s * 0.9, 0.02, 0.1]], 0.028);
      }
      // Knife switch between the tubes.
      k.box(M.steelLight(), 0.1, 0.34, 0.02, [0, 1.34, 0.1]);
      k.box(M.brass(), 0.02, 0.26, 0.03, [0, 1.36, 0.13], [18, 0, 0]);
      k.ball(M.rubber(), 0.026, [0, 1.48, 0.17]);
      pipe(k, [-2.4, 0.4, 0.06], [-2.4, 2.9, 0.06], 0.05, M.steelLight());
      pipe(k, [2.2, 0, 0.06], [2.2, 2.9, 0.06], 0.06, M.steel());
      k.round(M.steel(), 0.6, 0.8, 0.16, 0.02, [1.55, 1.3, 0.08]);
      for (let i = 0; i < 10; i++) k.box(M.black(), 0.09, 0.03, 0.02, [1.44 + (i % 2) * 0.2, 1.02 + Math.floor(i / 2) * 0.13, 0.165]);
      rack(k, [-1.75, 0, 0.36], 0, 23, 1.9);
    });
    this.root.add(k.build());
    const plate = sign("STATION POWER", 0.62, 0.12, { size: 0.5, bg: "#a8842c" });
    plate.position.set(-0.45, 2.0, 5.29);
    plate.rotation.y = Math.PI;
    this.root.add(plate);
  }

  /** True once the shutter has fully dropped. */
  get sealed(): boolean {
    return this.shut > 0.98;
  }

  update(dt: number, s: OfficeState): void {
    const target = s.sealShut ? 1 : 0;
    this.shut = clamp(this.shut + Math.sign(target - this.shut) * dt * (s.sealShut ? 2.6 : 1.5), 0, 1);
    const drop = this.shut * this.shut;
    this.shutter.position.y = SHUTTER_TRAVEL * (1 - drop);
    this.shutterPaint.emissiveIntensity = this.shut * Math.max(0, (s.heat - 35) / 65) ** 1.8 * 0.42;

    const on = s.power ? 1 : 0;
    const blink = Math.sin(s.time * 12) > 0 ? 1 : 0;
    this.tube.emissiveIntensity = 2 * s.tube * on;
    (this.cone.material as THREE.ShaderMaterial).uniforms.uStrength.value = 0.05 * s.tube * on;
    this.lampOpen.emissiveIntensity = on * (s.forcedOpen ? 0 : s.sealShut ? 0 : 1.7);
    this.lampShut.emissiveIntensity = on * (s.sealShut ? 1.8 : s.forcedOpen ? blink * 1.8 : 0);
    const beat = s.occupied ? 0.55 + 0.45 * Math.sin(s.time * 5.7) : 0;
    this.beacon.emissiveIntensity = beat * 2.4;
    this.beaconGlow.material.opacity = beat * 0.55;

    this.hands[0].rotation.z = -(s.hours / 12) * Math.PI * 2;
    this.hands[1].rotation.z = -(s.hours % 1) * Math.PI * 2;

    const flash = s.alert && Math.sin(s.time * 7) > 0;
    this.screen.emissive.set(flash ? "#ff7a68" : "#ffffff");
    this.screen.emissiveIntensity = on * (0.86 + Math.sin(s.time * 47) * 0.03);
    this.screenGlow.material.opacity = on * 0.05;
    this.screenGlow.material.color.set(flash ? "#ff5a46" : "#8fe6d0");

    const ring = s.ringing && (s.time % 2.4) < 1.5;
    this.handset.position.set(0, 0.137 + (ring ? Math.abs(Math.sin(s.time * 62)) * 0.007 : 0), -0.045);
    this.handset.rotation.z = ring ? Math.sin(s.time * 71) * 0.035 : 0;
    if (s.onCall) {
      this.handset.position.set(0.26, 0.02, 0.05);
      this.handset.rotation.z = 0;
    }
    this.handset.rotation.y = s.onCall ? 1.1 : 0;
    this.phoneLamp.emissiveIntensity = s.onCall ? 1.4 : s.ringing ? blink * 2 : 0;

    for (const key of ["a", "b"] as const) {
      const fuse = this.fuses[key];
      const charge = clamp(s.fuses[key] / 100, 0, 1);
      const seated = s.fuses.seated === key;
      fuse.fill.scale.y = Math.max(0.004, charge);
      fuse.liquid.emissive.set(charge < 0.25 ? "#ff4a24" : "#ffa02e");
      fuse.liquid.emissiveIntensity = (seated ? 0.95 : 0.4) + (seated ? Math.sin(s.time * 9) * 0.08 : 0);
      fuse.lamp.emissiveIntensity = seated && s.power ? 1.6 : 0;
      const seat = seated ? 0 : 0.055;
      fuse.slot.position.z += (5.23 - seat - fuse.slot.position.z) * damp(10, dt);
    }

    if (this.recorder.visible) {
      this.reels[0].rotation.y -= dt * this.playing * 2.1;
      this.reels[1].rotation.y -= dt * this.playing * 2.7;
      this.needle.rotation.y = 0.7 - this.playing * (0.7 + 0.5 * Math.sin(s.time * 13) * Math.sin(s.time * 4.3));
      this.recLamp.emissiveIntensity = this.playing * 1.8;
    }

    const p = this.motes.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      p.setY(i, p.getY(i) - dt * 0.012);
      p.setX(i, p.getX(i) + Math.sin(s.time * 0.3 + i) * dt * 0.012);
      if (p.getY(i) < 0.3) p.setY(i, 2.8);
    }
    p.needsUpdate = true;
  }
}

function drawPoster(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = "#1f3a42";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#d9cfb4";
  ctx.fillRect(w * 0.05, h * 0.035, w * 0.9, h * 0.93);
  ctx.fillStyle = "#1f3a42";
  ctx.fillRect(w * 0.1, h * 0.07, w * 0.8, h * 0.52);
  ctx.strokeStyle = "#d9cfb4";
  ctx.lineWidth = w * 0.03;
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.33, w * 0.17, h * 0.17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#c2502f";
  ctx.fillRect(w * 0.1, h * 0.31, w * 0.8, h * 0.035);
  ctx.fillStyle = "#1b1d1e";
  ctx.textAlign = "center";
  ctx.font = `800 ${h * 0.085}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText("THEY DO NOT", w / 2, h * 0.71);
  ctx.fillText("NEED YOU", w / 2, h * 0.8);
  ctx.font = `500 ${h * 0.036}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText("Answer. Do not converse.", w / 2, h * 0.88);
}

function drawPlan(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = "#17303f";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#a9cfe0";
  ctx.fillStyle = "#a9cfe0";
  ctx.lineWidth = 2;
  ctx.font = `600 ${h * 0.06}px monospace`;
  ctx.fillText("SECTOR B2", w * 0.05, h * 0.11);
  ctx.strokeRect(w * 0.12, h * 0.44, w * 0.62, h * 0.12);
  ctx.strokeRect(w * 0.74, h * 0.42, w * 0.08, h * 0.16);
  ctx.strokeRect(w * 0.82, h * 0.38, w * 0.13, h * 0.24);
  for (let i = 0; i < 4; i++) {
    ctx.strokeRect(w * (0.12 + i * 0.155), h * 0.2, w * 0.145, h * 0.24);
    ctx.strokeRect(w * (0.12 + i * 0.155), h * 0.56, w * 0.145, h * 0.24);
    ctx.fillText(String(3 + i).padStart(2, "0"), w * (0.17 + i * 0.155), h * 0.34);
    ctx.fillText(String(7 + i).padStart(2, "0"), w * (0.17 + i * 0.155), h * 0.7);
  }
  ctx.strokeStyle = "#c2502f";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.59, h * 0.58);
  ctx.lineTo(w * 0.72, h * 0.78);
  ctx.moveTo(w * 0.72, h * 0.58);
  ctx.lineTo(w * 0.59, h * 0.78);
  ctx.stroke();
}
