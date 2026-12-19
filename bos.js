// Het bos van het voorstel: grijs bij het begin, kleur komt waar je tikt en blijft.
// Eigen vormen in code (three.js, MIT). Geen beelden van buiten.
// M0.25 (proef): na vijf seconden komt de kleur vanzelf, in kleine stippen; en in de kleur bloeien de geschilderde bloemen van de tuin van de app op.
// M0.26 (proef): geschilderde bomen van de app groeien waar kleur komt (struik, boompje, boom); het roodborstje vliegt rond; de mist van de app trekt op; een strook licht.
import * as THREE from './lib/three.min.js';

const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const FOG_G = hex(0x8f969a), FOG_C = hex(0xdfe7cf);
const MAXP = 16;

const KLEUR = `
uniform vec4 uP[${MAXP}]; uniform int uN; uniform float uT, uAll, uCover, uAuto, uDot;
float hsh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float stippen(vec3 w, float ver){
  float trap = pow(2.0, floor(log2(max(ver, 5.0) / 5.0)));
  vec3 g = w * uDot / trap; float h = hsh(floor(g) + trap);
  float k = clamp((uAuto - h * 0.86) / 0.14, 0.0, 1.0);
  float r = k * 0.92;
  return k <= 0.0 ? 0.0 : 1.0 - smoothstep(r - 0.1, r, length(fract(g) - 0.5));
}
float kleur(vec3 w, float ver, out float rand){
  float s = uAll; rand = 0.0;
  for (int i = 0; i < ${MAXP}; i++) {
    if (i >= uN) break;
    float age = max(0.0, uT - uP[i].w);
    float r = 11.0 * (1.0 - exp(-age * 0.5)) + age * 0.45;
    float d = distance(w.xz, uP[i].xz) + w.y * 0.8;
    float e = 1.0 - smoothstep(r - 3.0, r, d);
    rand = max(rand, (1.0 - smoothstep(0.0, 1.2, abs(d - r + 0.6))) * exp(-age * 0.25));
    s = max(s, e);
  }
  return max(s, stippen(w, ver));
}`;
// een geschilderd beeld (blad met frames) in dezelfde mist en dezelfde kleur
const BV = `
varying vec2 vUv; varying vec3 vW; varying float vD;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const BF = `
precision highp float;
${KLEUR}
uniform sampler2D uMap; uniform vec4 uCel; uniform float uEigen;
uniform vec3 uFogG, uFogC; uniform float uNear, uFar;
varying vec2 vUv; varying vec3 vW; varying float vD;
void main(){
  vec4 t = texture2D(uMap, uCel.xy + vUv * uCel.zw); if (t.a < 0.5) discard;
  float rand; float s = max(uEigen, kleur(vW, vD, rand));
  vec3 c = t.rgb; float g = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(g) * vec3(0.94, 0.98, 1.03) * 0.92 + 0.03, c, s);
  float f = smoothstep(uNear, uFar, vD);
  gl_FragColor = vec4(mix(c, mix(uFogG, uFogC, uCover), f * 0.96), 1.0);
}`;
const MV = `
varying vec3 vW; varying vec2 vUv;
void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MF = `
precision highp float;
uniform float uT, uCover, uDik; uniform vec3 uFogG, uFogC;
varying vec3 vW; varying vec2 vUv;
float hs2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float ruis(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs2(i),hs2(i+vec2(1.,0.)),f.x), mix(hs2(i+vec2(0.,1.)),hs2(i+vec2(1.,1.)),f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a*ruis(p); p = p*2.03 + vec2(1.7, 9.2); a *= .5; } return s; }
void main(){
  vec2 w = vec2(vW.x, vW.y * 2.2 + vW.z * 0.6); vec2 wind = vec2(1.0, 0.25);
  float n = fbm(w * 0.09 + uT * 0.05 * wind) + 0.35 * fbm(w * 0.26 - uT * 0.08 * wind.yx);
  float d = 0.18 + 1.9 * n * n;
  float rand = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
  float op = 1.0 - smoothstep(0.05, 0.95, uCover + (vUv.y - 0.5) * 0.5);
  float a = clamp(d * uDik * rand * (0.1 + 0.9 * op), 0.0, 0.92);
  vec3 k = mix(uFogG, uFogC, uCover) * (0.9 + 0.22 * fbm(w * 0.07 + uT * 0.04 + 5.3)) + 0.05;
  gl_FragColor = vec4(k, a);
}`;
const VERT = `
attribute vec3 aCol; attribute float aPh;
uniform float uT, uAmp, uAmpH;
varying vec3 vCol; varying vec3 vW; varying float vL; varying float vD;
void main(){
  #ifdef USE_INSTANCING
    mat4 m = modelMatrix * instanceMatrix;
  #else
    mat4 m = modelMatrix;
  #endif
  vec4 w = m * vec4(position, 1.0);
  float k = uAmp * mix(1.0, position.y, uAmpH);
  w.x += sin(uT * 0.9 + aPh + w.z * 0.35) * k;
  w.z += cos(uT * 0.7 + aPh * 1.7) * k * 0.6;
  vec3 n = normalize(mat3(m) * normal);
  vec3 L = normalize(vec3(0.35, 0.9, 0.3));
  float d = dot(n, L);
  vL = 0.62 + 0.38 * mix(abs(d), max(d, 0.0), 0.35);
  vCol = aCol; vW = w.xyz;
  vec4 mv = viewMatrix * w; vD = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
precision highp float;
${KLEUR}
uniform vec3 uFogG, uFogC; uniform float uNear, uFar;
varying vec3 vCol; varying vec3 vW; varying float vL; varying float vD;
void main(){
  float rand; float s = kleur(vW, vD, rand);
  vec3 c = vCol * vL;
  c *= mix(0.78, 1.12, smoothstep(0.0, 9.0, vW.y));
  float g = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 grijs = vec3(g) * vec3(0.94, 0.98, 1.03) * 0.92 + 0.03;
  c = mix(grijs, c * 1.06, s);
  c += rand * vec3(0.30, 0.28, 0.16);
  vec3 fog = mix(uFogG, uFogC, uCover);
  float f = smoothstep(uNear, uFar, vD);
  gl_FragColor = vec4(mix(c, fog, f * 0.96), 1.0);
}`;

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hoogte = (x, z) => Math.sin(x * 0.13) * 0.45 + Math.sin(z * 0.17 + 1.0) * 0.35 + Math.sin((x + z) * 0.05) * 0.7;

export function maakBos(host) {
  const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { host.classList.add('geen3d'); return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000, 0);
  const cv = renderer.domElement; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(52, 1, 0.1, 160);
  const U = { uT: { value: 0 }, uAll: { value: 0 }, uCover: { value: 0 }, uN: { value: 0 }, uAuto: { value: 0 }, uDot: { value: 5.5 },
    uP: { value: Array.from({ length: MAXP }, () => new THREE.Vector4(0, 0, 0, -99)) },
    uFogG: { value: new THREE.Vector3(...FOG_G) }, uFogC: { value: new THREE.Vector3(...FOG_C) },
    uNear: { value: 7 }, uFar: { value: 62 } };
  const mat = (amp, ampH, side) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: side || THREE.FrontSide,
    uniforms: { ...U, uAmp: { value: rustig ? 0 : amp }, uAmpH: { value: ampH } } });

  const R = rng(20261218), rr = (a, b) => a + (b - a) * R();
  const kies = arr => arr[Math.floor(R() * arr.length)];
  const D = new THREE.Object3D();
  function inst(geo, material, n, vul) {
    const m = new THREE.InstancedMesh(geo, material, n);
    const col = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) { const c = vul(i, D); D.updateMatrix(); m.setMatrixAt(i, D.matrix); col.set(c, i * 3); ph[i] = R() * 6.283; }
    geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    m.frustumCulled = false; scene.add(m); return m;
  }
  const tint = (c, v) => { const k = 1 + (R() - 0.5) * v; return [c[0] * k, c[1] * k, c[2] * k]; };

  // grond
  {
    const g = new THREE.PlaneGeometry(150, 150, 70, 70); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const a = hex(0x5c5136), b = hex(0x5f7d3a), c = hex(0x86a548);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i); p.setY(i, hoogte(x, z));
      const n = 0.5 + 0.5 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2.0), n2 = R();
      const m1 = n * 0.8 + n2 * 0.2, k = n2 > 0.86 ? c : b;
      col.set([a[0] + (k[0] - a[0]) * m1, a[1] + (k[1] - a[1]) * m1, a[2] + (k[2] - a[2]) * m1], i * 3);
    }
    g.computeVertexNormals(); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPh', new THREE.BufferAttribute(new Float32Array(p.count), 1));
    scene.add(new THREE.Mesh(g, mat(0, 0)));
  }

  // bomen
  const bomen = [];
  for (let i = 0; i < 400 && bomen.length < 90; i++) {
    const z = rr(-78, 1), x = rr(-46, 46) * (0.45 + 0.55 * Math.min(1, (6 - z) / 40));
    if (Math.abs(x - Math.sin(z * 0.11) * 1.6) < 2.6 && z > -34) continue;
    if (x > 1 && x < 9 && z > -10 && z < 3) continue;
    if (bomen.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 9)) continue;
    bomen.push({ x, z, h: rr(9, 16), r: rr(0.2, 0.42), bloesem: R() < 0.13 });
  }
  const stam = [hex(0x4a3526), hex(0x5a4330), hex(0x3d2d22)];
  inst(new THREE.CylinderGeometry(0.55, 1, 1, 7, 1, true).translate(0, 0.5, 0), mat(0, 0), bomen.length, (i, d) => {
    const t = bomen[i]; d.position.set(t.x, hoogte(t.x, t.z) - 0.2, t.z); d.rotation.set(rr(-0.04, 0.04), R() * 6, rr(-0.04, 0.04)); d.scale.set(t.r, t.h, t.r); return tint(kies(stam), 0.25);
  });
  // takken
  inst(new THREE.CylinderGeometry(0.25, 0.6, 1, 5, 1, true).translate(0, 0.5, 0), mat(0, 0), bomen.length * 2, (i, d) => {
    const t = bomen[i >> 1]; const y = hoogte(t.x, t.z) + t.h * rr(0.55, 0.82);
    d.position.set(t.x, y, t.z); d.rotation.set(0, R() * 6.28, rr(0.7, 1.15) * (R() < 0.5 ? -1 : 1), 'YXZ'); d.scale.set(t.r * 0.42, rr(2.2, 4), t.r * 0.42); return tint(kies(stam), 0.25);
  });

  // blad
  const blad = new THREE.Shape(); blad.moveTo(-0.5, 0); blad.quadraticCurveTo(0, 0.24, 0.5, 0); blad.quadraticCurveTo(0, -0.24, -0.5, 0);
  const bladGeo = () => new THREE.ShapeGeometry(blad, 4);
  const groen = [hex(0x3f7a3a), hex(0x4f9140), hex(0x2f6336), hex(0x6aa544), hex(0x8dbb4a)];
  const roos = [hex(0xf3d9e2), hex(0xe9b6c9), hex(0xfaf2ee)];
  const PER = 300;
  inst(bladGeo(), mat(0.07, 0, THREE.DoubleSide), bomen.length * PER, (i, d) => {
    const t = bomen[Math.floor(i / PER)], k = Math.floor((i % PER) / (PER / 4));
    const top = hoogte(t.x, t.z) + t.h, a = k * 1.7 + t.x, sp = k === 0 ? 0 : 2.0;
    const cx = t.x + Math.cos(a) * sp, cz = t.z + Math.sin(a) * sp, cy = top - (k === 0 ? 0.6 : 1.2 + k * t.h * 0.13);
    const rad = Math.pow(R(), 0.6) * 2.6, th = R() * 6.283, ph = Math.acos(rr(-1, 1));
    d.position.set(cx + rad * Math.sin(ph) * Math.cos(th), cy + rad * Math.cos(ph) * 0.62, cz + rad * Math.sin(ph) * Math.sin(th));
    d.rotation.set(R() * 6.28, R() * 6.28, R() * 6.28); const s = rr(0.8, 1.5); d.scale.set(s, s, s);
    return tint(t.bloesem && R() < 0.75 ? kies(roos) : kies(groen), 0.3);
  });
  // takken dicht bij de kijker, als lijst om het beeld
  const lijst = [[-4.6, 5.4, 1.5, 170], [5.6, 6.2, 0.5, 150], [-1.5, 7.4, 3.2, 90]];
  const NL = lijst.reduce((n, l) => n + l[3], 0);
  let li = 0, lc = 0;
  inst(bladGeo(), mat(0.05, 0, THREE.DoubleSide), NL, (i, d) => {
    if (lc >= lijst[li][3]) { li++; lc = 0; } lc++;
    const [x, y, z] = lijst[li]; const rad = rr(0.3, 2.4), th = R() * 6.283;
    d.position.set(x + Math.cos(th) * rad * 1.3, y + rr(-0.9, 1.1), z + Math.sin(th) * rad);
    d.rotation.set(R() * 6.28, R() * 6.28, R() * 6.28); const s = rr(0.45, 0.85); d.scale.set(s, s, s);
    return tint(kies(groen), 0.3);
  });

  // gras, varens, bloemen
  const spriet = new THREE.BufferGeometry();
  spriet.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.035, 0, 0, 0.035, 0, 0, 0.01, 1, 0]), 3));
  spriet.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0.3, 1, 0, 0.3, 1, 0, 0.3, 1]), 3));
  const gras = [hex(0x5d8f3c), hex(0x7aa846), hex(0x4b7a36), hex(0x9cc152)];
  inst(spriet, mat(0.09, 1, THREE.DoubleSide), 11000, (i, d) => {
    const z = 4.6 - Math.pow(R(), 1.6) * 38, x = rr(-22, 22);
    d.position.set(x, hoogte(x, z) - 0.02, z); d.rotation.set(rr(-0.25, 0.25), R() * 6.28, rr(-0.25, 0.25)); const s = rr(0.35, 0.85); d.scale.set(s * 1.3, s, s);
    return tint(kies(gras), 0.3);
  });
  const varens = []; for (let i = 0; i < 150; i++) { const z = 2.5 - Math.pow(R(), 1.3) * 34, x = rr(-20, 20); varens.push([x, z, rr(0.7, 1.5)]); }
  const VB = 11;
  inst(bladGeo(), mat(0.03, 0, THREE.DoubleSide), varens.length * VB, (i, d) => {
    const [x, z, s] = varens[Math.floor(i / VB)], a = (i % VB) / VB * 6.283 + x;
    d.position.set(x + Math.cos(a) * 0.42 * s, hoogte(x, z) + 0.32 * s, z + Math.sin(a) * 0.42 * s);
    d.rotation.set(0, -a, 0.62, 'YXZ'); d.scale.set(1.15 * s, 0.6 * s, 0.6 * s);
    return tint(kies([hex(0x79b043), hex(0x9bcb4e), hex(0x5f9a3d)]), 0.25);
  });
  const bloem = [hex(0xfff6df), hex(0xf6d75a), hex(0xc9b6ee), hex(0xf08a6c), hex(0xffffff)];
  const bloemen = []; for (let i = 0; i < 520; i++) { const z = 1.5 - Math.pow(R(), 1.4) * 30, x = rr(-18, 18); bloemen.push([x, z, rr(0.3, 0.7), kies(bloem)]); }
  inst(new THREE.CircleGeometry(0.085, 9), mat(0.06, 0, THREE.DoubleSide), bloemen.length, (i, d) => {
    const [x, z, h, c] = bloemen[i]; d.position.set(x, hoogte(x, z) + h, z); d.rotation.set(rr(-1.3, -0.6), R() * 6.28, 0, 'YXZ'); const s = rr(0.7, 1.5); d.scale.set(s, s, s); return tint(c, 0.12);
  });
  inst(spriet.clone(), mat(0.06, 1, THREE.DoubleSide), bloemen.length, (i, d) => {
    const [x, z, h] = bloemen[i]; d.position.set(x, hoogte(x, z), z); d.rotation.set(0, R() * 6.28, 0); d.scale.set(0.5, h, 0.5); return tint(hex(0x4b7a36), 0.2);
  });

  // lichtbanen en stof
  const tex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 256); const v = x.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.25, 'rgba(0,0,0,0.0)'); v.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, 64, 256); return new THREE.CanvasTexture(c); })();
  const baanMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: 0xfff3cf });
  const banen = new THREE.Group();
  for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(rr(2.5, 5.5), 26), baanMat); m.position.set(rr(-16, 16), 10, rr(-34, -6)); m.rotation.set(0, rr(-0.3, 0.3), -0.42); banen.add(m); }
  scene.add(banen);
  const stip = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,250,225,.55)'); g.addColorStop(1, 'rgba(255,250,225,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const sp = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) sp.set([rr(-16, 16), rr(0.3, 8), rr(-28, 5)], i * 3);
  const stofG = new THREE.BufferGeometry(); stofG.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stof = new THREE.Points(stofG, new THREE.PointsMaterial({ map: stip, size: 0.16, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  scene.add(stof);
  const wenk = new THREE.Sprite(new THREE.SpriteMaterial({ map: stip, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(wenk);

  // geschilderde beelden uit de tuin van de app: bloemen die opengaan (16 frames), bomen die groeien en het roodborstje
  const laad = new THREE.TextureLoader(), BL = [], MAXB = 54;
  const bloemTex = laad.load(new URL('./img/wereld-bloem.webp', import.meta.url).href, () => start());
  const boomTex = laad.load(new URL('./img/wereld-bomen.webp', import.meta.url).href, () => start());
  const vogelTex = laad.load(new URL('./img/wereld-vogel.webp', import.meta.url).href, () => start());
  const beeldMat = (map, eigen) => new THREE.ShaderMaterial({ vertexShader: BV, fragmentShader: BF, side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: map }, uCel: { value: new THREE.Vector4(0, 0, 1, 1) }, uEigen: { value: eigen } } });
  // bomen die groeien: vier soorten (kolommen), drie stadia (rijen: struik, boompje, boom)
  const BM = [], MAXBM = 10, boomGeo = new THREE.PlaneGeometry(0.88, 1).translate(0, 0.5, 0);
  function groei(x, z, wacht) {
    z = Math.min(-5.5, Math.max(-30, z)); if (BM.length >= MAXBM || BM.some(b => (b.x - x) ** 2 + (b.z - z) ** 2 < 20)) return false;
    const m = new THREE.Mesh(boomGeo, beeldMat(boomTex, 1)); m.position.set(x, hoogte(x, z) - 0.25, z); m.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z); m.scale.setScalar(0.0001); scene.add(m);
    BM.push({ m, x, z, t: U.uT.value + wacht, h: 4.6 + Math.random() * 3.2, soort: Math.floor(Math.random() * 4) }); return true;
  }
  // roodborstjes: dertig beelden van één vleugelslag, op een rustige baan door het bos
  const VG = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1), beeldMat(vogelTex, 1)); m.visible = false; scene.add(m); return { m, f: i * 2.4, r: 0.8 + i * 0.25 }; });
  // de mist van de app: drie banken die drijven en optrekken als de kleur komt
  const mistMat = dik => new THREE.ShaderMaterial({ vertexShader: MV, fragmentShader: MF, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uT: U.uT, uCover: U.uCover, uFogG: U.uFogG, uFogC: U.uFogC, uDik: { value: dik } } });
  const MB = [[-3, 0.9, 62, 11], [-11, 0.75, 76, 13], [-21, 0.6, 90, 16]].map(([z, dik, b, h]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), mistMat(dik)); m.position.set(1, h * 0.42, z); m.renderOrder = 5; scene.add(m); return m; });
  // de strook licht: één brede baan die doorkomt als de mist optrekt
  const strookMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: 0xfff0c2 });
  const strook = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 34), strookMat); strook.position.set(5.5, 12, -13); strook.rotation.set(0, 0.2, -0.5); strook.renderOrder = 6; scene.add(strook);
  const bloemGeo = new THREE.PlaneGeometry(0.79, 1).translate(0, 0.5, 0);
  function bloei(x, z, wacht) {
    let b = BL.length < MAXB ? null : BL.shift();
    if (!b) { b = { m: new THREE.Mesh(bloemGeo, beeldMat(bloemTex, 1)) }; scene.add(b.m); }
    b.t = U.uT.value + wacht; b.s = rr2(0.75, 1.45); b.m.position.set(x, hoogte(x, z) - 0.03, z); b.m.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z); b.m.scale.setScalar(0.0001); BL.push(b);
  }
  const rr2 = (a, b) => a + (b - a) * Math.random();
  function tros(x, z, k) { for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.7; bloei(x + Math.cos(a) * r, Math.min(3.5, z + Math.sin(a) * r), 0.5 + i * 0.35 + Math.random() * 0.3); } }

  // kijker
  const kijk = { x: 0, y: 0, tx: 0, ty: 0 };
  let breed = false;
  function maat() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h; breed = w / h > 1.25;
    cam.fov = breed ? 50 : 58; if (breed) cam.clearViewOffset(); else cam.setViewOffset(w, h, 0, h * 0.24, w, h); cam.updateProjectionMatrix();
    wenk.position.set(breed ? 4.2 : 0.6, 1.0, breed ? -7 : -9);
    teken();
  }
  let n = 0, doel = 0, t0 = performance.now(), zicht = true, bezig = 0, volgende = 0, boomNa = 7;
  const WACHT = 5, DUUR = 34;
  function tik(cx, cy) {
    const r = cv.getBoundingClientRect(); const v = new THREE.Vector3((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, 0.5).unproject(cam);
    const d = v.sub(cam.position).normalize(); let t = d.y < -0.03 ? (0.3 - cam.position.y) / d.y : 18; t = Math.min(t, 34);
    const p = cam.position.clone().addScaledVector(d, t);
    U.uP.value[n % MAXP].set(p.x, 0, p.z, U.uT.value); n++; U.uN.value = Math.min(n, MAXP);
    doel = Math.max(doel, Math.min(1, n / 5)); wenk.visible = false; host.classList.add('getikt'); tros(p.x, p.z, 4); groei(p.x + (Math.random() - 0.5) * 3, p.z - 2 - Math.random() * 3, 0.8);
    host.dispatchEvent(new CustomEvent('kleur', { detail: { n } }));
    start();
  }
  let neer = null;
  cv.addEventListener('pointerdown', e => { neer = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => { if (neer && Math.hypot(e.clientX - neer[0], e.clientY - neer[1]) < 8) tik(e.clientX, e.clientY); neer = null; });
  host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); kijk.tx = (e.clientX - r.left) / r.width - 0.5; kijk.ty = (e.clientY - r.top) / r.height - 0.5; });

  function teken() {
    const t = (performance.now() - t0) / 1000; U.uT.value = t;
    // vanzelf: na vijf seconden komt de kleur in stippen, in ruim een halve minuut overal
    const au = Math.min(1, Math.max(0, (t - WACHT) / DUUR)); U.uAuto.value = au * au * (3 - 2 * au);
    if (au > 0) { doel = Math.max(doel, U.uAuto.value); if (wenk.visible && au > 0.15) wenk.visible = false;
      if (t > boomNa && BM.length < 7) { boomNa = t + 6.5; for (let k = 0; k < 6; k++) { const z = -7 - Math.random() * 20, x = (breed ? 2 : 0) + (Math.random() - 0.5) * (14 + -z * 0.8); if (groei(x, z, 0)) break; } }
      if (au < 1 && t > volgende) { volgende = t + 2.6; const z = -1 - Math.random() * 17, x = (breed ? 1.5 : 0) + (Math.random() - 0.5) * (10 + -z * 0.9); tros(x, z, 2); }
      if (au >= 1) U.uAll.value = Math.min(1, U.uAll.value + 0.004); }
    for (const b of BL) { const a = (t - b.t) / 2.6; if (a <= 0) continue; const k = Math.min(1, a), fr = Math.min(15, Math.floor(k * 16));
      const u = b.m.material.uniforms.uCel.value; u.set((fr % 8) / 8, 1 - (Math.floor(fr / 8) + 1) / 2, 1 / 8, 1 / 2);
      const e = 1 - Math.pow(1 - Math.min(1, a * 1.6), 3); b.m.scale.setScalar(b.s * (0.25 + 0.75 * e) * (rustig ? 1 : 1 + Math.sin(t * 1.3 + b.t) * 0.012)); }
    for (const b of BM) { const a = t - b.t; if (a <= 0) continue; const st = a < 4.5 ? 0 : a < 10 ? 1 : 2;
      b.m.material.uniforms.uCel.value.set(b.soort / 4, 1 - (st + 1) / 3, 1 / 4, 1 / 3);
      const k = Math.min(1, a / 14), e = 1 - Math.pow(1 - k, 2.2), pop = 1 - Math.pow(1 - Math.min(1, a / 1.2), 3);
      b.m.scale.setScalar(b.h * (0.12 + 0.88 * e) * pop * (rustig ? 1 : 1 + Math.sin(t * 0.8 + b.x) * 0.006)); }
    { const kv = U.uCover.value, zien = kv > 0.22 && !rustig;
      VG.forEach((v, i) => { v.m.visible = zien; if (!zien) return; const a = t * 0.23 * v.r + v.f, ox = breed ? 2.5 : 0;
        const x = ox + Math.sin(a) * 9.5, y = 4.6 + Math.sin(a * 2.3 + i) * 1.3, z = -11 + Math.cos(a * 0.8 + i) * 5.5, dx = Math.cos(a);
        v.m.position.set(x, y, z); v.m.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z); const s = 1.25 * Math.min(1, (kv - 0.22) * 4); v.m.scale.set(dx >= 0 ? s : -s, s, s);
        const fr = Math.floor(t * 22 + i * 7) % 30; v.m.material.uniforms.uCel.value.set((fr % 6) / 6, 1 - (Math.floor(fr / 6) + 1) / 5, 1 / 6, 1 / 5); });
      MB.forEach((m, i) => { m.position.y = m.geometry.parameters.height * 0.42 + kv * (2.5 + i * 1.5); });
      strookMat.opacity = 0.42 * Math.max(0, Math.min(1, (kv - 0.3) / 0.55)); strook.rotation.z = -0.5 + (rustig ? 0 : Math.sin(t * 0.07) * 0.03); }
    U.uCover.value += (doel - U.uCover.value) * 0.02;
    if (n >= 9) U.uAll.value = Math.min(1, U.uAll.value + 0.0025);
    kijk.x += (kijk.tx - kijk.x) * 0.04; kijk.y += (kijk.ty - kijk.y) * 0.04;
    const zw = rustig ? 0 : 1;
    const ox = breed ? -2.6 : 0;
    cam.position.set(ox + Math.sin(t * 0.11) * 0.25 * zw + kijk.x * 0.5, 1.75 + Math.sin(t * 0.17) * 0.06 * zw, 6.5);
    cam.lookAt(ox + 1.2 + kijk.x * 1.4, (breed ? 4.6 : 5.6) - kijk.y * 1.0, -16);
    const k = U.uCover.value; baanMat.opacity = 0.07 + 0.22 * k; stof.material.opacity = 0.25 + 0.45 * k;
    stof.rotation.y = Math.sin(t * 0.05) * 0.06; stof.position.y = Math.sin(t * 0.2) * 0.15;
    if (wenk.visible) { const s = 1.0 + Math.sin(t * 2.2) * 0.25; wenk.scale.set(s, s, s); wenk.material.opacity = 0.75 + Math.sin(t * 2.2) * 0.2; }
    const f = FOG_G.map((g, i) => Math.round((g + (FOG_C[i] - g) * k) * 255));
    host.style.backgroundColor = `rgb(${f[0]},${f[1]},${f[2]})`;
    renderer.render(scene, cam);
  }
  function lus() { bezig = 0; if (!zicht || document.hidden) return; teken(); bezig = requestAnimationFrame(lus); }
  function start() { if (!bezig && zicht && !document.hidden) bezig = requestAnimationFrame(lus); }
  new ResizeObserver(maat).observe(host);
  new IntersectionObserver(es => { zicht = es[0].isIntersecting; start(); }).observe(host);
  document.addEventListener('visibilitychange', start);
  maat(); start();
  return { tik, opnieuw() { n = 0; doel = 0; t0 = performance.now(); volgende = 0; U.uN.value = 0; U.uAll.value = 0; U.uCover.value = 0; U.uAuto.value = 0; for (const b of BL) scene.remove(b.m); BL.length = 0; for (const b of BM) scene.remove(b.m); BM.length = 0; boomNa = 7; wenk.visible = true; host.classList.remove('getikt'); start(); },
    vooruit(s) { t0 -= s * 1000; start(); }, get aantal() { return n; }, teken };
}
