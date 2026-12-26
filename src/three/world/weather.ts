import * as THREE from "three";
import { hash1 } from "../../gfx/palette";

/** Rain, sky and fire. Everything moves in the shaders, so a storm costs one draw call. */

export class Rain {
  readonly root = new THREE.Group();
  private readonly streaks: THREE.ShaderMaterial;
  private readonly rings: THREE.ShaderMaterial;

  constructor(count = 1500, splashes = 260) {
    const shared = { uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uAmount: { value: 1 }, uColor: { value: new THREE.Color("#a9c4d2") } };
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds(count), 4));
    geometry.instanceCount = count;
    this.streaks = new THREE.ShaderMaterial({
      uniforms: shared,
      vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform vec3 uEye; uniform float uAmount; varying float vA; varying float vY;
        void main(){
          vec3 span = vec3(18.0, 11.0, 18.0);
          vec3 p = aSeed.xyz * span; p.y -= uTime * (12.0 + aSeed.w * 5.0); p.x += uTime * 0.9;
          p = mod(p - uEye + span*0.5, span) - span*0.5 + uEye;
          vec3 to = normalize(p - uEye); vec3 side = normalize(cross(vec3(0.0,1.0,0.0), to));
          float d = length(p - uEye);
          p += side * position.x * (0.0016 + d*0.00045) + vec3(0.03,0.42,0.0) * position.y;
          vA = step(aSeed.w, uAmount) * smoothstep(0.6, 2.2, d) * (1.0 - smoothstep(6.0, 9.0, d)); vY = position.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; varying float vY;
        void main(){ gl_FragColor = vec4(uColor * (0.34 * vA * sin(vY*3.1416)), 1.0); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const rain = new THREE.Mesh(geometry, this.streaks);
    rain.frustumCulled = false;

    const ground = new THREE.BufferGeometry();
    ground.setAttribute("position", new THREE.BufferAttribute(new Float32Array(splashes * 3), 3));
    ground.setAttribute("aSeed", new THREE.BufferAttribute(seeds(splashes), 4));
    this.rings = new THREE.ShaderMaterial({
      uniforms: { ...shared, uPixels: { value: 900 } },
      vertexShader: `attribute vec4 aSeed; uniform float uTime; uniform vec3 uEye; uniform float uAmount; uniform float uPixels; varying float vL;
        float h(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          float t = uTime * 2.6 + aSeed.z * 9.0; float turn = floor(t); vL = fract(t);
          vec2 p = vec2(h(aSeed.x*91.7 + turn), h(aSeed.y*57.3 + turn)) * 15.0 - 7.5 + uEye.xz;
          vec4 mv = viewMatrix * vec4(p.x, 0.02, p.y, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = step(aSeed.w, uAmount) * uPixels * (0.02 + vL*0.05) / max(0.4, -mv.z);
        }`,
      fragmentShader: `uniform vec3 uColor; varying float vL;
        void main(){ vec2 c = (gl_PointCoord - 0.5) * vec2(1.0, 3.2); float d = length(c)*2.0; float ring = smoothstep(0.55,0.85,d) * (1.0 - smoothstep(0.85,1.0,d)); gl_FragColor = vec4(uColor * ring * (1.0-vL) * 0.4, 1.0); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const points = new THREE.Points(ground, this.rings);
    points.frustumCulled = false;
    this.root.add(rain, points);
  }

  update(time: number, camera: THREE.PerspectiveCamera, amount: number): void {
    this.root.visible = amount > 0.01;
    const u = this.streaks.uniforms;
    u.uTime.value = time;
    u.uAmount.value = amount;
    (u.uEye.value as THREE.Vector3).copy(camera.position);
  }
}

function seeds(n: number): Float32Array {
  const a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = hash1(i * 1.37 + 5.1);
  return a;
}

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
  float fb(vec2 p){ return n2(p)*0.5 + n2(p*2.1+7.0)*0.27 + n2(p*4.3+3.0)*0.15 + n2(p*8.7)*0.08; }`;

/** `dawn` runs 0 to 1, `flash` lights the clouds from inside, `glow` is firelight under them. */
export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;

  constructor() {
    this.material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uFlash: { value: 0 }, uDawn: { value: 0 }, uGlow: { value: 0 } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec3 vP; uniform float uTime, uFlash, uDawn, uGlow; ${NOISE}
        void main(){
          vec3 d = normalize(vP); float up = max(0.0, d.y);
          vec2 q = d.xz / (up + 0.16) * 1.1 + vec2(uTime*0.012, uTime*0.004);
          float c = smoothstep(0.32, 0.78, fb(q));
          vec3 night = mix(vec3(0.020,0.028,0.036), vec3(0.006,0.009,0.014), smoothstep(0.0,0.6,up));
          night += vec3(0.030,0.038,0.044) * c + vec3(0.05,0.032,0.014) * exp(-up*9.0);
          float east = 0.5 + 0.5*dot(normalize(d.xz + 0.0001), normalize(vec2(-0.75,-1.0)));
          vec3 dawn = mix(vec3(0.78,0.42,0.22)*(0.35+0.85*east), vec3(0.17,0.24,0.33), smoothstep(0.0,0.45,up));
          dawn = mix(dawn, vec3(0.42,0.31,0.30)*(0.5+0.6*east), c*0.65);
          vec3 col = mix(night, dawn, uDawn);
          col += vec3(0.55,0.65,0.8) * uFlash * (0.15 + c) * (0.35 + 0.65*n2(q*0.7+3.0));
          col += vec3(0.9,0.28,0.06) * uGlow * (0.15 + c) * exp(-up*2.2) * 0.5;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), this.material);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  set(time: number, flash: number, dawn: number, glow: number, eye: THREE.Vector3): void {
    const u = this.material.uniforms;
    u.uTime.value = time;
    u.uFlash.value = flash;
    u.uDawn.value = dawn;
    u.uGlow.value = glow;
    this.mesh.position.copy(eye);
  }
}

/** A sheet of flame standing on its base, facing +Z. */
export function flame(w: number, h: number, seed: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime, uSeed; ${NOISE}
      void main(){
        vec2 p = vec2((vUv.x-0.5)*2.0, vUv.y);
        float n = fb(vec2(p.x*2.2 + uSeed*13.0, p.y*2.6 - uTime*1.9)); float m = fb(vec2(p.x*5.0 - uSeed*7.0, p.y*4.0 - uTime*3.1));
        float edge = 1.0 - abs(p.x + (n-0.5)*0.7*p.y);
        float body = edge * (1.0 - p.y) * 1.7 + (n-0.5)*0.9 + (m-0.5)*0.5 - p.y*0.32;
        float k = smoothstep(0.18, 0.85, body) * smoothstep(0.0, 0.03, vUv.y) ;
        vec3 col = mix(vec3(0.85,0.10,0.01), vec3(1.6,0.85,0.22), smoothstep(0.35,1.05,body));
        gl_FragColor = vec4(col*k*1.35, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), material);
  mesh.renderOrder = 6;
  return mesh;
}

/** A column of rolling smoke. */
export function smoke(w: number, h: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; ${NOISE}
      void main(){
        float lean = (vUv.y*vUv.y)*0.22; float x = (vUv.x - 0.42 - lean) / (0.10 + vUv.y*0.34);
        float n = fb(vec2(vUv.x*5.0, vUv.y*4.0 - uTime*0.35)); 
        float a = (1.0 - smoothstep(0.35,1.0,abs(x) + (n-0.5)*0.9)) * smoothstep(0.0,0.05,vUv.y) * (1.0 - smoothstep(0.55,1.0,vUv.y));
        vec3 col = mix(vec3(0.02,0.018,0.018), vec3(0.55,0.17,0.04), exp(-vUv.y*4.5) * (0.4+n));
        gl_FragColor = vec4(col, a*0.9);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), material);
  mesh.renderOrder = 4;
  return mesh;
}
