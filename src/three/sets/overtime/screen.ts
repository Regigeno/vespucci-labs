import * as THREE from "three";

/** What a CRT shows: a live texture, with scanlines, roll and as much static as you ask for. */
export class CrtScreen {
  readonly material: THREE.ShaderMaterial;

  constructor(texture: THREE.Texture | null, opts: { gain?: number; mono?: number; tint?: string } = {}) {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: texture },
        uTime: { value: 0 },
        uStatic: { value: 0 },
        uGain: { value: opts.gain ?? 1 },
        uMono: { value: opts.mono ?? 0 },
        uTint: { value: new THREE.Color(opts.tint ?? "#ffffff") },
        uSeed: { value: Math.random() * 10 },
      },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec2 vUv; uniform sampler2D uMap; uniform float uTime,uStatic,uGain,uMono,uSeed; uniform vec3 uTint;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          vec2 c = vUv - 0.5; vec2 uv = 0.5 + c * (1.0 + dot(c,c)*0.12);
          float roll = smoothstep(0.03, 0.0, abs(fract(uv.y + uTime*0.11 + uSeed) - 0.5));
          uv.x += roll*0.006 + (h(vec2(floor(uv.y*140.0), floor(uTime*24.0)))-0.5) * (0.003 + uStatic*0.10);
          vec3 col = texture2D(uMap, uv).rgb * uGain; float l = dot(col, vec3(0.3,0.59,0.11));
          col = mix(col, vec3(l), uMono) * uTint;
          float n = h(floor(vUv*vec2(260.0,190.0)) + floor(uTime*24.0)*0.137 + uSeed);
          col = mix(col, vec3(n*n*0.55), clamp(uStatic, 0.0, 1.0)) + n*0.012;
          col *= 0.84 + 0.16*sin(vUv.y*620.0); col += uTint*(0.012 + roll*0.03);
          col *= 1.0 - smoothstep(0.32, 0.75, length(c*vec2(1.0,1.1)))*0.7;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      fog: false,
    });
  }

  set texture(value: THREE.Texture | null) {
    this.material.uniforms.uMap.value = value;
  }

  update(time: number, noise: number): void {
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uStatic.value = noise;
  }
}

/** Off-screen picture for a CRT. Half floats keep the dark ones from banding. */
export function screenTarget(w: number, h: number): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
}

/** Oscilloscope trace into a canvas. `level` 0 is a flat line. */
export function drawWave(c: CanvasRenderingContext2D, w: number, h: number, time: number, level: number, color = "#7dffb0"): void {
  c.fillStyle = "#03110a";
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "rgba(90,170,120,0.22)";
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 0; x <= w; x += w / 10) {
    c.moveTo(x, 0);
    c.lineTo(x, h);
  }
  for (let y = 0; y <= h; y += h / 6) {
    c.moveTo(0, y);
    c.lineTo(w, y);
  }
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 3;
  c.beginPath();
  for (let x = 0; x <= w; x += 3) {
    const u = x / w;
    const env = Math.sin(u * Math.PI);
    const y = h / 2 + (Math.sin(u * 61 + time * 23) * 0.55 + Math.sin(u * 137 - time * 41) * 0.3 + (Math.random() - 0.5) * 0.5) * env * h * 0.42 * level + (Math.random() - 0.5) * 2;
    if (x === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
}
