import {
  PALETTE,
  drawGlow,
  drawHazardStripes,
  drawLightCone,
  drawSurfaceGrain,
  hash1,
  roundRect,
} from "../palette2d";

export const OFFICE_W = 1904;
export const OFFICE_H = 1071;

export interface OfficeRoomDynamicState {
  time: number;
  /** Elapsed night seconds, used to drive the analog wall clock hands (12:00 AM – 6:00 AM). */
  elapsed: number;
  secondsPerHour: number;
  flicker: number;
  contactOpen: boolean;
  ringing: boolean;
  onCall: boolean;
  gptInAirlock: boolean;
  sealShut: boolean;
}

/**
 * Renders the stylized 2D Monitoring Station 4 office onto a 1904×1071 canvas.
 * Every landmark (CRT monitor, rotary phone, hazard doorway, wall control box
 * lamps, fluorescent tube) matches the exact percentage coordinates in OfficeView's SPOTS.
 */
export class OfficeRoomRenderer {
  private baseLayer: HTMLCanvasElement | null = null;

  render(ctx: CanvasRenderingContext2D, state: OfficeRoomDynamicState): void {
    const base = this.ensureBaseLayer();
    if (base) {
      ctx.drawImage(base, 0, 0);
    } else {
      this.drawStaticArchitecture(ctx, OFFICE_W, OFFICE_H);
    }
    this.drawDynamicDetails(ctx, state);
  }

  private ensureBaseLayer(): HTMLCanvasElement | null {
    if (this.baseLayer) return this.baseLayer;
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = OFFICE_W;
    c.height = OFFICE_H;
    const g = c.getContext("2d");
    if (!g) return null;
    this.drawStaticArchitecture(g, OFFICE_W, OFFICE_H);
    this.baseLayer = c;
    return c;
  }

  private drawStaticArchitecture(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Concrete bunker room walls (left angled wall + back wall + right alcove)
    const wallGrad = ctx.createLinearGradient(0, 0, w, h);
    wallGrad.addColorStop(0, "#1c2328");
    wallGrad.addColorStop(0.45, "#262f35");
    wallGrad.addColorStop(0.75, "#1f272c");
    wallGrad.addColorStop(1, "#12171b");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Ceiling acoustic tile perspective plane
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, 165);
    ceilGrad.addColorStop(0, "#13191d");
    ceilGrad.addColorStop(1, "#1e262c");
    ctx.fillStyle = ceilGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, 128);
    ctx.lineTo(940, 168);
    ctx.lineTo(0, 90);
    ctx.closePath();
    ctx.fill();

    // Subtle ceiling tile seams
    ctx.strokeStyle = "rgba(8, 12, 16, 0.45)";
    ctx.lineWidth = 2;
    for (let x = 180; x < w; x += 220) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (x - 950) * 0.14, 150);
      ctx.stroke();
    }

    // Wall dado band & concrete seams
    ctx.fillStyle = "rgba(14, 19, 22, 0.42)";
    ctx.fillRect(0, 560, w, 460);
    ctx.strokeStyle = "rgba(10, 14, 18, 0.4)";
    ctx.lineWidth = 3;
    for (const wx of [340, 610, 930, 1110, 1660]) {
      ctx.beginPath();
      ctx.moveTo(wx, 110);
      ctx.lineTo(wx, 850);
      ctx.stroke();
    }

    // Left recessed server rack cabinet (x: 16..270, y: 200..820)
    ctx.save();
    ctx.fillStyle = "#0b0f12";
    ctx.strokeStyle = "#222c33";
    ctx.lineWidth = 6;
    ctx.fillRect(18, 215, 250, 620);
    ctx.strokeRect(18, 215, 250, 620);
    for (let y = 245; y < 810; y += 34) {
      ctx.fillStyle = "#141b20";
      ctx.fillRect(32, y, 222, 22);
    }
    ctx.restore();

    // Analog wall clock frame (center 378, 152, radius 64)
    ctx.save();
    ctx.fillStyle = "#161c20";
    ctx.strokeStyle = "#3c464d";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(378, 152, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b7beb9";
    ctx.beginPath();
    ctx.arc(378, 152, 58, 0, Math.PI * 2);
    ctx.fill();
    // Hour tick marks
    ctx.strokeStyle = "#232a2e";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.lineWidth = i % 3 === 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(378 + Math.cos(a) * 44, 152 + Math.sin(a) * 44);
      ctx.lineTo(378 + Math.cos(a) * 53, 152 + Math.sin(a) * 53);
      ctx.stroke();
    }
    ctx.restore();

    // Framed facility containment poster (x: 405..558, y: 268..540)
    ctx.save();
    ctx.fillStyle = "#12171a";
    ctx.fillRect(402, 265, 160, 276);
    ctx.fillStyle = "#8a918a";
    ctx.fillRect(412, 275, 140, 256);
    ctx.fillStyle = "#1d2226";
    ctx.fillRect(422, 286, 120, 14);
    // Stylized silhouette motif on poster
    ctx.beginPath();
    ctx.arc(482, 368, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(454, 404, 56, 70);
    ctx.fillStyle = "rgba(30, 36, 40, 0.65)";
    for (let row = 0; row < 4; row++) ctx.fillRect(426, 488 + row * 9, 112 - (row % 2) * 24, 4);
    ctx.restore();

    // Overhead fluorescent tube fixture aligned with SPOTS.tube (left: 47.4%, w: 25%) -> x: 902..1378
    ctx.save();
    ctx.fillStyle = "#242d33";
    ctx.beginPath();
    ctx.moveTo(905, 42);
    ctx.lineTo(1375, 0);
    ctx.lineTo(1386, 22);
    ctx.lineTo(914, 66);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e8f6fc";
    ctx.beginPath();
    ctx.moveTo(915, 54);
    ctx.lineTo(1370, 10);
    ctx.lineTo(1374, 24);
    ctx.lineTo(919, 68);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // ---- Airlock doorway & dark receding corridor behind it ----
    // SPOTS.doorway: left 64.2% (1222), top 21% (225), width 17.6% (335), height 68.4% (732)
    const dx = 1222;
    const dy = 225;
    const dw = 335;
    const dh = 732;

    // Thick steel bulkhead frame around doorway
    ctx.save();
    ctx.fillStyle = "#252e34";
    ctx.strokeStyle = "#0e1316";
    ctx.lineWidth = 4;
    ctx.fillRect(dx - 78, dy - 78, dw + 156, dh + 100);
    ctx.strokeRect(dx - 78, dy - 78, dw + 156, dh + 100);

    // Hazard warning bands framing the blast door opening
    drawHazardStripes(ctx, dx - 38, dy - 42, dw + 76, 36, 18);
    drawHazardStripes(ctx, dx - 38, dy - 6, 32, dh + 20, 18);
    drawHazardStripes(ctx, dx + dw + 6, dy - 6, 32, dh + 20, 18);

    // Rivets along outer steel frame
    ctx.fillStyle = "#48555e";
    for (let ry = dy - 56; ry < dy + dh; ry += 64) {
      ctx.beginPath();
      ctx.arc(dx - 58, ry, 5, 0, Math.PI * 2);
      ctx.arc(dx + dw + 58, ry, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark receding airlock passage inside doorway
    const hallGrad = ctx.createLinearGradient(dx, dy, dx, dy + dh);
    hallGrad.addColorStop(0, "#080b0d");
    hallGrad.addColorStop(0.65, "#0d1215");
    hallGrad.addColorStop(1, "#182126");
    ctx.fillStyle = hallGrad;
    ctx.fillRect(dx, dy, dw, dh);

    // Faint perspective floor sheen inside doorway
    const sheen = ctx.createLinearGradient(dx + dw * 0.5, dy + dh * 0.55, dx + dw * 0.5, dy + dh);
    sheen.addColorStop(0, "rgba(155, 190, 200, 0.02)");
    sheen.addColorStop(1, "rgba(155, 190, 200, 0.14)");
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(dx + dw * 0.35, dy + dh * 0.58);
    ctx.lineTo(dx + dw * 0.65, dy + dh * 0.58);
    ctx.lineTo(dx + dw * 0.92, dy + dh);
    ctx.lineTo(dx + dw * 0.08, dy + dh);
    ctx.closePath();
    ctx.fill();

    // Inner jamb depth shadows
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(dx, dy, 26, dh);
    ctx.fillRect(dx + dw - 26, dy, 26, dh);
    ctx.restore();

    // ---- Wall-mounted Seal Control Panel on right ----
    // SPOTS lamps: lampAirlock (1770, 253), lampShut (1754, 395), lampOpen (1757, 469)
    ctx.save();
    // Conduit pipes running down from ceiling
    ctx.strokeStyle = "#2b353c";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(1752, 0);
    ctx.lineTo(1752, 330);
    ctx.moveTo(1788, 0);
    ctx.lineTo(1788, 330);
    ctx.stroke();

    // Top siren dome cage at (1770, 253)
    ctx.fillStyle = "#1e252a";
    roundRect(ctx, 1742, 224, 56, 62, 16);
    ctx.fill();
    ctx.fillStyle = "#481c1a";
    ctx.beginPath();
    ctx.arc(1770, 253, 18, 0, Math.PI * 2);
    ctx.fill();

    // Steel control box enclosure
    ctx.fillStyle = "#2d363c";
    ctx.strokeStyle = "#101518";
    ctx.lineWidth = 4;
    roundRect(ctx, 1692, 326, 168, 286, 6);
    ctx.fill();
    ctx.stroke();

    // Indicator sockets (aligned with lampShut at 1754,395 and lampOpen at 1757,469)
    ctx.fillStyle = "#3f1c1a";
    ctx.strokeStyle = "#14181b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1754, 395, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1a3c24";
    ctx.beginPath();
    ctx.arc(1757, 469, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Toggle switches on lower control panel
    ctx.fillStyle = "#1b2126";
    ctx.fillRect(1724, 526, 36, 52);
    ctx.fillRect(1780, 526, 36, 52);
    ctx.restore();

    // ---- Foreground Operator Desk ----
    ctx.save();
    const deskGrad = ctx.createLinearGradient(0, 720, 0, h);
    deskGrad.addColorStop(0, "#3d3f3d");
    deskGrad.addColorStop(0.45, "#292d2e");
    deskGrad.addColorStop(1, "#14181b");
    ctx.fillStyle = deskGrad;
    ctx.strokeStyle = "#0e1215";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 818);
    ctx.lineTo(1060, 745);
    ctx.lineTo(1440, 825);
    ctx.lineTo(1260, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Desk front apron / drawers
    ctx.fillStyle = "#181e22";
    ctx.beginPath();
    ctx.moveTo(1260, h);
    ctx.lineTo(1440, 825);
    ctx.lineTo(1440, h);
    ctx.closePath();
    ctx.fill();

    // Papers & metal clipboard on desk
    ctx.fillStyle = "#a8a397";
    ctx.strokeStyle = "#48453d";
    ctx.lineWidth = 2;
    ctx.save();
    ctx.translate(970, 945);
    ctx.rotate(-0.14);
    ctx.fillRect(-130, -68, 255, 138);
    ctx.strokeRect(-130, -68, 255, 138);
    // Clipboard clip
    ctx.fillStyle = "#5a636a";
    ctx.fillRect(-36, -74, 72, 18);
    ctx.restore();

    // Ceramic coffee mug
    ctx.fillStyle = "#7b766c";
    ctx.strokeStyle = "#222424";
    ctx.lineWidth = 3;
    roundRect(ctx, 524, 812, 108, 126, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1c1612";
    ctx.beginPath();
    ctx.ellipse(578, 820, 48, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6c685f";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(634, 876, 28, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();

    // Keyboard in front of CRT monitor
    ctx.fillStyle = "#1a2025";
    ctx.strokeStyle = "#0b0e11";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(705, 815);
    ctx.lineTo(1062, 760);
    ctx.lineTo(1118, 818);
    ctx.lineTo(748, 882);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // ---- Desk CRT Monitor aligned with SPOTS.monitor (x: 670..935, y: 508..730) ----
    ctx.save();
    // Monitor stand base
    ctx.fillStyle = "#171c20";
    ctx.fillRect(682, 742, 232, 34);

    // CRT boxy chassis housing (depth side on left, bezel around screen)
    const housingGrad = ctx.createLinearGradient(520, 468, 968, 765);
    housingGrad.addColorStop(0, "#242b30");
    housingGrad.addColorStop(0.5, "#1a2025");
    housingGrad.addColorStop(1, "#0f1418");
    ctx.fillStyle = housingGrad;
    ctx.strokeStyle = "#080b0d";
    ctx.lineWidth = 4;
    roundRect(ctx, 540, 466, 424, 294, 18);
    ctx.fill();
    ctx.stroke();

    // Recessed bezel framing the screen right over SPOTS.monitor (670..935, 508..730)
    ctx.fillStyle = "#11161a";
    roundRect(ctx, 662, 498, 282, 240, 14);
    ctx.fill();
    ctx.restore();

    // ---- Beige Rotary Desk Phone aligned with SPOTS.phone (x: 133..476, y: 712..937) ----
    ctx.save();
    const phoneGrad = ctx.createLinearGradient(155, 725, 430, 945);
    phoneGrad.addColorStop(0, "#9f9989");
    phoneGrad.addColorStop(0.6, "#787366");
    phoneGrad.addColorStop(1, "#45423a");
    ctx.fillStyle = phoneGrad;
    ctx.strokeStyle = "#181815";
    ctx.lineWidth = 3.5;

    // Phone trapezoid body
    ctx.beginPath();
    ctx.moveTo(192, 766);
    ctx.lineTo(392, 766);
    ctx.lineTo(442, 916);
    ctx.lineTo(164, 916);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Handset resting across top cradle
    ctx.fillStyle = "#918c7d";
    roundRect(ctx, 162, 718, 258, 56, 26);
    ctx.fill();
    ctx.stroke();

    // Rotary dial wheel
    ctx.fillStyle = "#3a3832";
    ctx.beginPath();
    ctx.arc(320, 845, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c9c4b4";
    ctx.beginPath();
    ctx.arc(320, 845, 22, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = -0.6 + i * 0.48;
      ctx.fillStyle = "#1d1c19";
      ctx.beginPath();
      ctx.arc(320 + Math.cos(a) * 34, 845 + Math.sin(a) * 34, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coiled cord on left
    ctx.strokeStyle = "#5c584e";
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      ctx.arc(146 + i * 10, 918, 12, Math.PI * 0.2, Math.PI * 1.6);
    }
    ctx.stroke();
    ctx.restore();

    // Subtle painterly surface grain baked into base office architecture
    drawSurfaceGrain(ctx, w, h, 0.24);
  }

  private drawDynamicDetails(ctx: CanvasRenderingContext2D, s: OfficeRoomDynamicState): void {
    // 1. Overhead fluorescent volumetric light cone responding to flicker
    drawLightCone(
      ctx,
      1130,
      46,
      230,
      OFFICE_H,
      780,
      `rgba(182, 222, 238, ${0.09 + s.flicker * 0.08})`,
    );

    // 2. Live analog wall clock hands (12:00 AM -> 6:00 AM)
    const totalMinutes = (s.elapsed / Math.max(1, s.secondsPerHour)) * 60;
    const minAngle = ((totalMinutes % 60) / 60) * Math.PI * 2 - Math.PI / 2;
    const hrAngle = (((totalMinutes / 60) % 12) / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.strokeStyle = "#181d20";
    ctx.lineCap = "round";
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(378, 152);
    ctx.lineTo(378 + Math.cos(hrAngle) * 32, 152 + Math.sin(hrAngle) * 32);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(378, 152);
    ctx.lineTo(378 + Math.cos(minAngle) * 46, 152 + Math.sin(minAngle) * 46);
    ctx.stroke();
    ctx.fillStyle = "#222";
    ctx.beginPath();
    ctx.arc(378, 152, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. Left server rack blinking LEDs
    ctx.save();
    for (let row = 0; row < 16; row++) {
      const y = 252 + row * 34;
      for (let col = 0; col < 7; col++) {
        const hVal = hash1(row * 17 + col * 11 + 3);
        if (hVal < 0.35) continue;
        const on = Math.sin(s.time * (1.8 + hVal * 5) + row + col * 2) > -0.2;
        if (!on) continue;
        ctx.fillStyle = hVal > 0.86 ? PALETTE.alertRed : hVal > 0.7 ? PALETTE.ledAmber : PALETTE.ledGreen;
        ctx.fillRect(42 + col * 28, y, 6, 4);
      }
    }
    ctx.restore();

    // 4. Live CRT monitor screen (x: 672..934, y: 508..728)
    ctx.save();
    roundRect(ctx, 672, 508, 262, 220, 12);
    const scrGrad = ctx.createRadialGradient(803, 610, 12, 803, 618, 165);
    if (s.contactOpen) {
      const pulse = 0.72 + 0.28 * Math.sin(s.time * 6.5);
      scrGrad.addColorStop(0, `rgba(110, 175, 195, ${0.42 * pulse})`);
      scrGrad.addColorStop(1, "#16242c");
    } else {
      scrGrad.addColorStop(0, "#2f4a56");
      scrGrad.addColorStop(1, "#131f26");
    }
    ctx.fillStyle = scrGrad;
    ctx.fill();
    ctx.clip();

    // Terminal UI miniature wireframe lines & scrolling telemetry
    ctx.fillStyle = s.contactOpen ? "rgba(255, 194, 96, 0.45)" : "rgba(170, 232, 212, 0.28)";
    ctx.fillRect(688, 526, 230, 10);
    for (let i = 0; i < 6; i++) {
      const lineW = 75 + hash1(i * 7 + Math.floor(s.time * 0.8)) * 130;
      ctx.fillStyle = "rgba(166, 224, 206, 0.18)";
      ctx.fillRect(688, 554 + i * 24, lineW, 8);
    }

    // Animated horizontal scanline bar rolling down CRT glass
    const barY = 508 + ((s.time * 48) % 220);
    ctx.fillStyle = "rgba(210, 245, 255, 0.08)";
    ctx.fillRect(672, barY, 262, 22);
    ctx.restore();

    // Subtle CRT screen bounce onto desk
    drawGlow(ctx, 803, 650, 210, s.contactOpen ? "rgba(255, 184, 88, 0.11)" : "rgba(128, 210, 228, 0.09)");

    // 5. Phone ringing visual vibration glow
    if (s.ringing) {
      const ringPulse = 0.5 + 0.5 * Math.sin(s.time * 16);
      drawGlow(ctx, 300, 825, 145, `rgba(255, 190, 96, ${0.22 * ringPulse})`);
    } else if (s.onCall) {
      drawGlow(ctx, 300, 825, 110, "rgba(100, 220, 145, 0.1)");
    }

    // 6. Faint eerie airlock doorway spill when GPT is waiting in open airlock
    if (s.gptInAirlock && !s.sealShut) {
      const pulse = 0.55 + 0.45 * Math.sin(s.time * 2.4);
      drawGlow(ctx, 1390, 560, 220, `rgba(210, 230, 240, ${0.08 * pulse})`);
    }
  }
}
