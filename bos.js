// Het bos van het voorstel: grijs bij het begin, kleur komt waar je tikt en blijft.
// Eigen vormen in code (three.js, MIT). Geen beelden van buiten.
// M0.25 (proef): na vijf seconden komt de kleur vanzelf, in kleine stippen; en in de kleur bloeien de geschilderde bloemen van de tuin van de app op.
// M0.26 (proef): het roodborstje vliegt rond; de mist van de app trekt op; een strook licht.
// M0.37: een lucht achter het bos (laag en hoog, zon, sterren) uit dezelfde dagtabel als de tuin; de camera houdt op elk scherm dezelfde breedte in beeld, de horizon op de gulden snede.
// M0.34: het dagritme van de tuin (ochtend, middag, avond, nacht) volgt de klok van de bezoeker, met de tabel van de app (src/wereld).
// M0.32: de eerste drie bomen die vanzelf groeien en een op de vier bloemen zijn de hybride beelden uit Grok (stijl van de tuin en het bos samen).
// M0.31: de bomen die groeien zijn bomen van het bos zelf (stam, takken, blad), in één beweging; hooguit vijf, drie vanzelf, geplaatst met de gulden hoek.
import * as THREE from './lib/three.min.js';

const hex = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const FOG_G = hex(0x8f969a), FOG_C = hex(0xdfe7cf);
const MAXP = 16;

// de lucht: een koepel achter het bos, van de horizon naar boven; de zon als zachte gloed; sterren alleen in de nacht; onderaan de mist van het bos
const SV = `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SF = `
uniform vec3 uLaag, uHoog, uZonK, uZon, uFogG, uFogC; uniform float uCover, uSter, uT, uMist;
varying vec3 vD;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec3 d = normalize(vD); float e = d.y;
  vec3 c = mix(uLaag, uHoog, smoothstep(-0.02, 0.6, e));
  float s = max(dot(d, uZon), 0.0);
  c += uZonK * (pow(s, 5.0) * (0.3 - 0.16 * smoothstep(0.2, 0.7, uZon.y)) + pow(s, 48.0) * 0.45 + smoothstep(0.9985, 0.9993, s) * 0.9 * (1.0 - uSter));
  vec2 g = vec2(atan(d.x, -d.z), asin(clamp(e, -1.0, 1.0))) * 70.0, ci = floor(g), f = fract(g) - 0.5; float hh = h2(ci);
  float st = step(0.972, hh) * smoothstep(0.17, 0.0, length(f + (vec2(h2(ci + 3.1), h2(ci + 7.7)) - 0.5) * 0.5)) * (0.65 + 0.35 * sin(uT * (0.8 + hh * 2.5) + hh * 40.0));
  c += vec3(0.92, 0.94, 1.0) * st * uSter * smoothstep(0.04, 0.22, e);
  c = mix(c, mix(uFogG, uFogC, uCover), uMist * (1.0 - smoothstep(0.0, 0.45, e)));
  float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 0.35 + 0.65 * uCover);
  gl_FragColor = vec4(c, 1.0); }`;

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
uniform vec3 uFogG, uFogC, uLicht; uniform float uNear, uFar;
varying vec2 vUv; varying vec3 vW; varying float vD;
void main(){
  vec4 t = texture2D(uMap, uCel.xy + vUv * uCel.zw); if (t.a < 0.5) discard;
  float rand; float s = max(uEigen, kleur(vW, vD, rand));
  vec3 c = t.rgb; float g = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(g) * vec3(0.94, 0.98, 1.03) * 0.92 + 0.03, c, s) * uLicht;
  float f = smoothstep(uNear, uFar, vD);
  gl_FragColor = vec4(mix(c, mix(uFogG, uFogC, uCover), f * 0.96), 1.0);
}`;
// losse delen (bladeren, bloesems): elk deel zijn eigen vak in het beeldblad, groeit van de voet naar de punten en wiegt apart
const DV = `
attribute vec4 aCel; attribute float aD; attribute float aPh;
uniform float uGroei, uT, uWind;
varying vec2 vUv; varying vec3 vW; varying float vD; varying vec4 vCel;
void main(){ vUv = uv; vCel = aCel;
  float s = smoothstep(aD, aD + 0.14, uGroei), w = sin(uT * 1.3 + aPh) * 0.1 * uWind;
  vec3 p = position * s; p.xy = mat2(cos(w), sin(w), -sin(w), cos(w)) * p.xy;
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = wp.xyz; vec4 mv = viewMatrix * wp; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const DF = BF.replace('uniform vec4 uCel;', 'varying vec4 vCel;').replace('uCel.xy + vUv * uCel.zw', 'vCel.xy + vUv * vCel.zw');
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
uniform vec3 uFogG, uFogC, uLicht; uniform float uNear, uFar;
varying vec3 vCol; varying vec3 vW; varying float vL; varying float vD;
void main(){
  float rand; float s = kleur(vW, vD, rand);
  vec3 c = vCol * vL;
  c *= mix(0.78, 1.12, smoothstep(0.0, 9.0, vW.y));
  float g = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 grijs = vec3(g) * vec3(0.94, 0.98, 1.03) * 0.92 + 0.03;
  c = mix(grijs, c * 1.06, s);
  c += rand * vec3(0.30, 0.28, 0.16);
  c *= uLicht;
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
    uFogG: { value: new THREE.Vector3(...FOG_G) }, uFogC: { value: new THREE.Vector3(...FOG_C) }, uLicht: { value: new THREE.Vector3(1, 1, 1) },
    uNear: { value: 7 }, uFar: { value: 62 } };
  // het licht volgt de klok, zoals in de tuin van de app: uur, licht, nevel, lichtbanen, nacht
  const DAG = [[0, [.34, .42, .68], [.09, .13, .25], 0, 1], [5, [.38, .44, .68], [.12, .15, .27], 0, 1], [7, [1, .84, .74], [.99, .82, .72], 1, 0],
    [12, [1.05, 1.03, .98], [.84, .92, .98], .45, 0], [17, [1.04, .95, .8], [.97, .88, .7], .8, 0], [19.5, [1, .74, .52], [1, .72, .48], 1, .05],
    [21.5, [.46, .48, .7], [.2, .2, .36], 0, .8], [24, [.34, .42, .68], [.09, .13, .25], 0, 1]];
  // de lucht uit dezelfde tabel van de app: lucht laag, lucht hoog, zon, sterren
  const LUCHT = [[[.10, .14, .28], [.02, .04, .12], [.75, .82, 1], 1], [[.14, .16, .30], [.03, .05, .14], [.75, .82, 1], 1], [[1, .72, .58], [.46, .58, .82], [1, .78, .6], 0],
    [[.80, .90, 1], [.30, .56, .92], [1, .97, .88], 0], [[.96, .86, .66], [.40, .60, .88], [1, .86, .6], 0], [[1, .62, .36], [.36, .40, .68], [1, .6, .3], .05],
    [[.24, .22, .40], [.05, .07, .18], [.8, .7, .9], .8], [[.10, .14, .28], [.02, .04, .12], [.75, .82, 1], 1]];
  const LU = { uLaag: { value: new THREE.Vector3() }, uHoog: { value: new THREE.Vector3() }, uZonK: { value: new THREE.Vector3(1, 1, 1) }, uZon: { value: new THREE.Vector3(0, .5, -1) },
    uSter: { value: 0 }, uMist: { value: 0.85 } };
  const MIDDAG = DAG[3][2], dagS = { uur: 12, vast: null, bundel: .45, nacht: 0, schemer: 0 };
  function dagritme() {
    const d = new Date(), uur = dagS.vast != null ? dagS.vast : d.getHours() + d.getMinutes() / 60;
    let i = 0; while (i < DAG.length - 2 && uur >= DAG[i + 1][0]) i++;
    const a = DAG[i], b = DAG[i + 1], k = Math.min(1, Math.max(0, (uur - a[0]) / (b[0] - a[0]))), m = (x, y) => x + (y - x) * k;
    const l = [0, 1, 2].map(j => m(a[1][j], b[1][j])), nv = [0, 1, 2].map(j => m(a[2][j], b[2][j]) / MIDDAG[j]);
    U.uLicht.value.set(...l); U.uFogG.value.set(...FOG_G.map((g, j) => g * nv[j])); U.uFogC.value.set(...FOG_C.map((g, j) => g * nv[j]));
    const la = LUCHT[i], lb = LUCHT[i + 1];
    LU.uLaag.value.set(...[0, 1, 2].map(j => m(la[0][j], lb[0][j]))); LU.uHoog.value.set(...[0, 1, 2].map(j => m(la[1][j], lb[1][j])));
    LU.uZonK.value.set(...[0, 1, 2].map(j => m(la[2][j], lb[2][j]))); LU.uSter.value = m(la[3], lb[3]);
    const dg = Math.min(1, Math.max(0, (uur - 6) / 14)), el = Math.sin(dg * Math.PI), nt = m(a[4], b[4]);
    LU.uZon.value.set(Math.cos(dg * Math.PI) * -0.9, nt > 0.5 ? 0.55 : 0.06 + el * 0.8, -1).normalize();
    dagS.uur = uur; dagS.bundel = m(a[3], b[3]); dagS.nacht = m(a[4], b[4]); dagS.schemer = Math.min(1, Math.max(dagS.nacht, 1 - Math.abs(uur - 20) / 1.6));
  }
  dagritme();
  const lucht = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 24), new THREE.ShaderMaterial({ vertexShader: SV, fragmentShader: SF, side: THREE.BackSide, depthWrite: false,
    uniforms: { ...LU, uT: U.uT, uCover: U.uCover, uFogG: U.uFogG, uFogC: U.uFogC } }));
  lucht.renderOrder = -10; lucht.frustumCulled = false; scene.add(lucht);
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
  // de hybride stijl in losse delen (Grok, ontwikkelsessie 0.34.19): drie stammen met wijde takken, bladeren, bloesems, stengels en bloemkoppen
  const delenTex = laad.load(new URL('./img/wereld-delen.webp', import.meta.url).href, () => start());
  const DL = {"stam":[{"c":[0.0,0.625,0.25488,0.375],"a":0.6788},{"c":[0.25684,0.625,0.24219,0.375],"a":0.6462},{"c":[0.50098,0.625,0.26953,0.375],"a":0.7192}],"blad":[[[0.41309,0.56055,0.04004,0.0625],[0.45508,0.56055,0.04004,0.0625],[0.49707,0.56055,0.04004,0.0625],[0.53906,0.56055,0.04004,0.0625],[0.58105,0.56055,0.03906,0.0625],[0.62207,0.56055,0.04004,0.0625],[0.66406,0.56055,0.03906,0.0625],[0.70508,0.56055,0.04004,0.0625]],[[0.74707,0.56055,0.02832,0.0625],[0.77734,0.56055,0.02832,0.0625],[0.80762,0.56055,0.02832,0.0625],[0.83789,0.56055,0.02734,0.0625],[0.86719,0.56055,0.02734,0.0625],[0.89648,0.56055,0.02734,0.0625],[0.92578,0.56055,0.02734,0.0625],[0.95508,0.56055,0.02734,0.0625]],[[0.0,0.37109,0.03613,0.0625],[0.03809,0.37109,0.03516,0.0625],[0.0752,0.37109,0.03613,0.0625],[0.11328,0.37109,0.03516,0.0625],[0.15039,0.37109,0.03418,0.0625],[0.18652,0.37109,0.03516,0.0625],[0.22363,0.37109,0.03516,0.0625],[0.26074,0.37109,0.03516,0.0625]]],"bloesem":[[0.29785,0.37891,0.04297,0.05469],[0.34277,0.37891,0.04297,0.05469],[0.3877,0.37891,0.04297,0.05469],[0.43262,0.37891,0.04297,0.05469]],"bloem":[{"s":[0.77246,0.8125,0.1582,0.1875],"sa":0.8452,"top":[0.495,0.004],"k":[0.12207,0.49805,0.16504,0.125],"ka":1.3208},{"s":[0.0,0.43555,0.12012,0.1875],"sa":0.6405,"top":[0.498,0.004],"k":[0.28906,0.49805,0.12207,0.125],"ka":0.9786}],"lay":[[[0.516,0.679,0.318,37,7,0],[0.479,0.671,0.327,-49,2,0],[0.544,0.658,0.343,35,7,0],[0.493,0.631,0.365,-6,5,0],[0.436,0.635,0.37,-31,4,0],[0.581,0.61,0.392,17,2,0],[0.405,0.61,0.396,-42,4,0],[0.632,0.606,0.415,59,3,0],[0.493,0.581,0.415,0,3,0],[0.363,0.596,0.425,-68,7,0],[0.601,0.569,0.433,22,2,0],[0.385,0.567,0.439,-27,1,0],[0.49,0.548,0.448,-6,1,0],[0.314,0.583,0.458,-73,7,0],[0.697,0.579,0.464,58,1,0],[0.734,0.583,0.485,84,5,0],[0.275,0.583,0.485,-84,5,0],[0.64,0.521,0.487,49,1,0],[0.493,0.508,0.489,0,6,0],[0.329,0.51,0.501,-39,6,0],[0.363,0.504,0.503,-11,1,0],[0.246,0.546,0.509,-55,6,0],[0.768,0.579,0.509,79,0,0],[0.428,0.492,0.513,-31,5,0],[0.615,0.487,0.517,6,3,0],[0.734,0.523,0.52,17,4,0],[0.782,0.523,0.532,51,4,0],[0.207,0.538,0.536,-79,6,0],[0.354,0.471,0.536,-11,2,0],[0.201,0.598,0.538,-128,6,0],[0.694,0.471,0.54,22,3,0],[0.822,0.569,0.548,61,7,0],[0.524,0.456,0.548,52,2,0],[0.632,0.458,0.548,34,0,0],[0.303,0.46,0.552,-11,5,0],[0.813,0.504,0.554,48,5,0],[0.399,0.45,0.559,-37,2,0],[0.164,0.575,0.561,-79,7,0],[0.181,0.502,0.563,-45,5,0],[0.717,0.448,0.563,31,2,0],[0.609,0.435,0.569,-6,7,0],[0.238,0.465,0.577,-73,7,0],[0.649,0.429,0.577,22,4,0],[0.493,0.415,0.583,0,3,0],[0.292,0.427,0.585,-17,2,0],[0.878,0.54,0.587,55,5,0],[0.38,0.423,0.587,-22,7,0],[0.836,0.465,0.593,22,3,0],[0.125,0.527,0.593,-79,3,0],[0.564,0.412,0.593,35,4,0],[0.751,0.419,0.596,48,4,0],[0.227,0.427,0.598,-39,2,0],[0.901,0.585,0.6,96,2,0],[0.722,0.404,0.608,6,3,0],[0.915,0.529,0.612,63,5,0],[0.411,0.394,0.612,-6,5,0],[0.278,0.398,0.614,-17,2,0],[0.113,0.462,0.614,-59,3,0],[0.184,0.448,0.614,-59,5,0],[0.36,0.394,0.616,-27,3,0],[0.901,0.471,0.616,63,4,0],[0.085,0.533,0.62,-112,1,0],[0.493,0.375,0.624,0,2,0],[0.204,0.402,0.624,-27,1,0],[0.782,0.39,0.626,39,3,0],[0.629,0.385,0.637,51,6,0],[0.079,0.452,0.637,-63,2,0],[0.575,0.365,0.639,6,2,0],[0.929,0.448,0.639,45,4,0],[0.326,0.371,0.643,-39,4,0],[0.728,0.362,0.651,6,6,0],[0.807,0.365,0.653,29,4,0],[0.955,0.471,0.653,84,3,0],[0.099,0.415,0.653,-27,1,0],[0.87,0.406,0.653,22,1,0],[0.034,0.5,0.657,-68,4,0],[0.195,0.369,0.657,-17,3,0],[0.3,0.346,0.669,-35,6,0],[0.136,0.371,0.669,-55,7,0],[0.034,0.431,0.669,-51,0,0],[0.671,0.356,0.671,42,0,0],[0.465,0.335,0.671,-52,6,0],[0.368,0.338,0.673,17,6,0],[0.618,0.337,0.673,31,3,0],[0.983,0.417,0.678,51,4,0],[0.861,0.363,0.68,68,7,0],[0.836,0.337,0.682,35,0,0],[0.493,0.317,0.682,0,2,0],[0.102,0.344,0.698,-39,4,0],[0.442,0.304,0.702,-27,6,0],[0.261,0.308,0.708,-35,0,0],[0.317,0.306,0.708,-22,3,0],[0.377,0.3,0.712,11,6,0],[0.589,0.29,0.715,11,6,0],[0.867,0.304,0.715,31,3,0],[0.071,0.325,0.719,-48,3,0],[0.918,0.348,0.719,73,2,0],[0.649,0.288,0.721,22,1,0],[0.054,0.362,0.725,-84,7,0],[0.739,0.308,0.727,59,6,0],[0.212,0.3,0.735,-59,5,0],[0.89,0.281,0.739,31,4,0],[0.493,0.26,0.741,0,1,0],[0.405,0.267,0.743,-32,6,0],[0.306,0.271,0.743,-6,3,0],[0.241,0.273,0.743,-22,6,0],[0.535,0.26,0.745,22,2,0],[0.949,0.312,0.75,42,4,0],[0.68,0.256,0.758,45,6,0],[0.734,0.263,0.764,17,7,0],[0.796,0.29,0.766,79,7,0],[0.159,0.273,0.778,-45,0,0],[0.552,0.223,0.782,17,6,0],[0.657,0.227,0.784,6,2,0],[0.354,0.223,0.789,-35,5,0],[0.833,0.277,0.791,63,0,0],[0.484,0.208,0.793,-11,6,0],[0.127,0.283,0.793,-84,7,0],[0.72,0.217,0.797,35,1,0],[0.584,0.215,0.797,59,0,0],[0.212,0.217,0.799,-11,4,0],[0.119,0.242,0.809,-42,3,0],[0.796,0.231,0.811,17,2,0],[0.411,0.192,0.815,-6,3,0],[0.326,0.206,0.815,-41,5,0],[0.091,0.283,0.819,-90,1,0],[0.748,0.196,0.819,42,7,0],[0.674,0.192,0.821,29,3,0],[0.558,0.185,0.821,6,7,0],[0.49,0.173,0.828,0,0,0],[0.456,0.175,0.83,-22,5,0],[0.348,0.181,0.832,-11,5,0],[0.198,0.181,0.836,-11,6,0],[0.286,0.206,0.836,-63,7,0],[0.643,0.169,0.842,-11,3,0],[0.805,0.2,0.842,11,2,0],[0.578,0.15,0.86,32,6,0],[0.697,0.152,0.862,22,1,0],[0.49,0.138,0.864,0,5,0],[0.343,0.144,0.869,-6,0,0],[0.431,0.131,0.875,-22,4,0],[0.258,0.137,0.885,-31,4,0],[0.623,0.112,0.899,39,6,0],[0.388,0.102,0.91,-55,6,0],[0.575,0.092,0.914,11,0,0],[0.49,0.085,0.918,0,0,0],[0.414,0.06,0.947,-6,1,0],[0.533,0.052,0.955,31,6,0],[0.49,0.044,0.959,0,6,0],[0.49,0.006,0.998,6,5,0]],[[0.5,0.665,0.324,0,3,0],[0.53,0.65,0.348,56,3,0],[0.476,0.64,0.356,-45,7,0],[0.5,0.617,0.373,0,1,0],[0.449,0.621,0.379,-38,2,0],[0.568,0.61,0.391,31,5,0],[0.426,0.598,0.403,-31,6,0],[0.497,0.583,0.409,0,5,0],[0.595,0.579,0.422,31,3,0],[0.402,0.575,0.426,-31,7,0],[0.497,0.544,0.448,0,6,0],[0.616,0.552,0.45,27,4,0],[0.652,0.546,0.468,59,1,0],[0.369,0.535,0.468,-11,3,0],[0.336,0.54,0.473,-63,2,0],[0.628,0.521,0.481,17,3,0],[0.497,0.51,0.483,0,1,0],[0.682,0.531,0.487,51,3,0],[0.345,0.504,0.499,-27,4,0],[0.295,0.519,0.501,-51,1,0],[0.461,0.488,0.511,-37,3,0],[0.717,0.517,0.511,63,4,0],[0.53,0.485,0.513,45,7,0],[0.497,0.473,0.521,0,3,0],[0.64,0.481,0.523,6,7,0],[0.318,0.481,0.525,-38,3,0],[0.25,0.494,0.538,-31,1,0],[0.238,0.525,0.538,-121,1,0],[0.753,0.494,0.54,52,6,0],[0.443,0.46,0.54,-22,1,0],[0.771,0.521,0.546,90,7,0],[0.664,0.456,0.548,17,2,0],[0.28,0.45,0.556,-39,1,0],[0.557,0.438,0.56,22,1,0],[0.205,0.533,0.56,-107,6,0],[0.22,0.473,0.56,-42,3,0],[0.497,0.431,0.564,0,1,0],[0.75,0.462,0.568,17,0,1],[0.81,0.519,0.572,90,0,0],[0.423,0.429,0.572,-17,0,0],[0.185,0.506,0.574,-84,3,0],[0.628,0.431,0.574,-6,1,0],[0.39,0.433,0.58,-63,6,0],[0.188,0.452,0.582,-45,1,0],[0.685,0.421,0.583,22,3,0],[0.821,0.462,0.587,48,5,0],[0.854,0.515,0.601,79,2,1],[0.143,0.494,0.601,-63,0,0],[0.408,0.4,0.601,-22,1,0],[0.494,0.394,0.601,0,5,0],[0.759,0.427,0.603,6,0,0],[0.354,0.413,0.603,-51,5,0],[0.854,0.452,0.609,68,2,1],[0.792,0.425,0.609,35,1,0],[0.729,0.402,0.613,51,1,1],[0.173,0.415,0.619,0,3,0],[0.568,0.381,0.619,-6,0,0],[0.881,0.537,0.619,112,7,0],[0.676,0.385,0.621,-6,0,1],[0.11,0.512,0.623,-101,1,0],[0.324,0.396,0.627,-45,2,0],[0.116,0.429,0.631,-68,2,1],[0.759,0.387,0.633,51,6,0],[0.39,0.369,0.633,-17,4,0],[0.851,0.415,0.635,22,4,0],[0.902,0.45,0.64,90,0,0],[0.083,0.477,0.64,-68,1,1],[0.122,0.392,0.642,-35,7,0],[0.717,0.362,0.644,22,0,0],[0.295,0.381,0.646,-51,3,1],[0.494,0.344,0.652,0,2,0],[0.932,0.504,0.652,73,7,0],[0.786,0.367,0.652,42,1,0],[0.607,0.35,0.654,34,3,0],[0.56,0.342,0.658,-6,2,0],[0.074,0.404,0.66,-51,0,0],[0.372,0.34,0.662,-17,5,0],[0.875,0.387,0.664,27,5,0],[0.262,0.369,0.668,-59,6,0],[0.458,0.331,0.67,-27,5,0],[0.946,0.448,0.67,84,3,1],[0.943,0.406,0.674,48,0,0],[0.238,0.392,0.68,-63,0,0],[0.042,0.387,0.682,-48,2,0],[0.768,0.331,0.682,45,4,0],[0.833,0.346,0.684,63,2,1],[0.646,0.325,0.684,39,2,0],[0.491,0.31,0.688,0,0,0],[0.03,0.423,0.688,-84,1,0],[0.253,0.337,0.69,-42,6,0],[0.741,0.313,0.694,17,1,0],[0.351,0.312,0.694,-34,4,0],[0.223,0.354,0.694,-59,3,0],[0.286,0.329,0.695,-6,2,0],[0.976,0.385,0.695,45,4,0],[0.438,0.302,0.699,-27,5,0],[0.009,0.371,0.703,-51,3,0],[0.554,0.298,0.703,-6,6,0],[0.673,0.304,0.705,39,5,0],[0.613,0.29,0.713,11,7,0],[0.19,0.34,0.715,-59,3,0],[0.223,0.312,0.715,-39,5,0],[0.866,0.304,0.721,45,1,1],[0.708,0.296,0.727,63,3,1],[0.33,0.279,0.727,-22,6,0],[0.905,0.319,0.731,59,4,0],[0.28,0.292,0.733,-6,1,0],[0.491,0.263,0.735,-6,2,1],[0.182,0.298,0.743,-55,5,0],[0.89,0.281,0.745,35,1,1],[0.637,0.258,0.749,34,1,0],[0.384,0.256,0.749,11,4,0],[0.14,0.325,0.749,-73,7,0],[0.524,0.248,0.752,17,6,0],[0.199,0.269,0.758,-22,1,0],[0.848,0.265,0.758,6,5,0],[0.31,0.248,0.758,-22,4,0],[0.351,0.242,0.762,-22,0,0],[0.467,0.237,0.764,-38,4,0],[0.765,0.271,0.764,55,0,0],[0.116,0.294,0.77,-39,6,0],[0.735,0.242,0.774,45,4,0],[0.277,0.24,0.776,-59,1,0],[0.616,0.225,0.78,0,0,1],[0.545,0.219,0.782,27,0,0],[0.667,0.223,0.784,31,2,1],[0.083,0.317,0.786,-79,0,0],[0.39,0.219,0.786,6,0,1],[0.298,0.215,0.792,-17,0,0],[0.443,0.208,0.794,-27,5,0],[0.244,0.225,0.798,-55,0,0],[0.768,0.217,0.802,35,6,0],[0.077,0.263,0.802,-39,5,0],[0.488,0.198,0.802,0,3,1],[0.42,0.183,0.819,-31,1,0],[0.815,0.223,0.827,68,5,0],[0.738,0.185,0.827,17,6,0],[0.571,0.167,0.835,17,7,0],[0.488,0.16,0.841,0,0,0],[0.199,0.183,0.841,-39,5,0],[0.815,0.179,0.841,39,2,1],[0.274,0.167,0.841,-17,0,1],[0.405,0.154,0.849,-17,1,1],[0.363,0.156,0.859,-51,1,0],[0.747,0.154,0.859,11,5,0],[0.616,0.15,0.861,45,2,0],[0.256,0.135,0.874,-22,5,0],[0.649,0.129,0.882,45,4,0],[0.405,0.113,0.89,-6,7,0],[0.512,0.11,0.894,17,4,0],[0.592,0.108,0.896,17,7,0],[0.363,0.108,0.896,-27,5,0],[0.464,0.075,0.929,-34,4,0],[0.539,0.067,0.937,22,0,1],[0.44,0.04,0.965,-22,1,0],[0.485,0.029,0.974,0,5,0]],[[0.489,0.698,0.297,0,4,0],[0.489,0.665,0.33,0,1,0],[0.527,0.665,0.344,68,3,0],[0.433,0.642,0.367,-35,0,0],[0.489,0.623,0.373,0,1,0],[0.559,0.635,0.375,39,4,0],[0.401,0.612,0.398,-35,0,0],[0.586,0.608,0.402,35,4,0],[0.489,0.585,0.412,0,2,0],[0.62,0.583,0.432,48,5,0],[0.364,0.581,0.432,-42,5,0],[0.658,0.577,0.459,73,2,0],[0.307,0.575,0.469,-68,2,0],[0.655,0.531,0.482,31,5,0],[0.489,0.515,0.482,-6,4,0],[0.329,0.527,0.486,-22,5,0],[0.706,0.569,0.494,84,5,0],[0.251,0.56,0.512,-61,2,0],[0.684,0.502,0.516,48,1,0],[0.294,0.506,0.516,-42,3,0],[0.489,0.477,0.521,0,2,0],[0.326,0.492,0.521,-11,4,0],[0.543,0.483,0.523,27,6,0],[0.746,0.552,0.525,68,0,0],[0.439,0.475,0.531,-31,3,0],[0.759,0.583,0.535,101,3,0],[0.658,0.477,0.537,0,3,0],[0.257,0.475,0.547,-39,6,0],[0.778,0.542,0.549,63,5,0],[0.193,0.592,0.553,-107,3,0],[0.73,0.471,0.555,59,7,0],[0.564,0.45,0.557,27,4,0],[0.19,0.544,0.557,-73,0,0],[0.489,0.433,0.566,0,0,0],[0.409,0.438,0.568,-31,1,0],[0.227,0.46,0.568,-55,6,0],[0.807,0.596,0.574,117,5,0],[0.329,0.437,0.578,17,3,0],[0.746,0.44,0.582,35,4,0],[0.826,0.529,0.584,68,0,0],[0.586,0.419,0.588,31,7,0],[0.144,0.548,0.59,-90,7,0],[0.195,0.452,0.592,-68,7,0],[0.286,0.423,0.594,-31,1,0],[0.388,0.413,0.594,-31,1,0],[0.845,0.612,0.602,117,7,0],[0.682,0.415,0.605,45,7,0],[0.126,0.517,0.605,-59,1,0],[0.861,0.521,0.609,79,6,0],[0.492,0.388,0.611,6,1,0],[0.807,0.454,0.611,68,7,0],[0.195,0.412,0.613,-35,7,0],[0.762,0.41,0.613,17,2,0],[0.872,0.579,0.617,84,3,0],[0.366,0.387,0.621,-31,6,0],[0.094,0.546,0.627,-84,7,0],[0.709,0.394,0.627,42,0,0],[0.259,0.388,0.629,-31,1,0],[0.794,0.398,0.631,48,3,0],[0.099,0.496,0.631,-38,1,0],[0.615,0.375,0.633,27,4,0],[0.893,0.515,0.633,73,5,0],[0.842,0.44,0.637,63,7,0],[0.128,0.431,0.641,-63,7,0],[0.901,0.479,0.645,48,3,0],[0.767,0.377,0.646,11,5,0],[0.337,0.369,0.646,-56,0,0],[0.163,0.375,0.65,-31,1,0],[0.524,0.354,0.652,17,3,0],[0.061,0.5,0.652,-73,7,0],[0.928,0.51,0.658,79,3,0],[0.484,0.34,0.66,-11,6,0],[0.874,0.429,0.66,63,1,0],[0.091,0.427,0.668,-79,0,0],[0.615,0.337,0.672,11,6,0],[0.666,0.34,0.674,39,0,0],[0.834,0.348,0.682,17,3,0],[0.021,0.487,0.682,-63,2,0],[0.286,0.335,0.684,-45,5,0],[0.545,0.323,0.684,27,3,0],[0.912,0.427,0.688,84,1,0],[0.358,0.319,0.689,-6,1,0],[0.139,0.333,0.693,-6,7,0],[0.976,0.492,0.693,63,4,0],[0.869,0.346,0.695,55,7,0],[0.489,0.302,0.699,0,7,0],[0.048,0.419,0.699,-73,2,0],[0.051,0.371,0.703,-45,1,0],[0.928,0.388,0.705,45,7,0],[0.706,0.327,0.707,79,5,0],[0.439,0.298,0.709,-27,1,0],[0.259,0.31,0.711,-34,3,0],[0.088,0.325,0.713,-51,4,0],[0.642,0.294,0.715,27,5,0],[0.898,0.331,0.717,55,1,0],[0.955,0.421,0.719,79,1,0],[0.853,0.31,0.721,22,7,0],[0.564,0.287,0.721,22,7,0],[0.358,0.285,0.725,6,4,0],[0.741,0.323,0.732,79,2,0],[0.324,0.279,0.734,-35,0,0],[0.118,0.292,0.734,-17,0,0],[0.69,0.279,0.736,11,7,0],[0.23,0.281,0.74,-39,0,0],[0.497,0.263,0.74,18,3,0],[0.746,0.29,0.744,45,7,0],[0.925,0.304,0.744,35,2,0],[0.048,0.287,0.752,-39,5,0],[0.19,0.298,0.754,-59,2,0],[0.404,0.252,0.756,-27,6,0],[0.572,0.25,0.758,0,5,0],[0.778,0.315,0.76,73,0,0],[0.201,0.262,0.768,-56,5,0],[0.607,0.242,0.77,39,2,0],[0.767,0.265,0.771,27,3,0],[0.521,0.233,0.773,22,0,0],[0.487,0.227,0.775,0,7,0],[0.206,0.229,0.793,-17,1,0],[0.583,0.213,0.795,17,7,0],[0.783,0.229,0.809,17,3,0],[0.393,0.2,0.809,-11,0,0],[0.644,0.194,0.818,22,4,0],[0.489,0.183,0.82,6,7,0],[0.332,0.192,0.824,-17,2,0],[0.187,0.192,0.83,-22,3,0],[0.112,0.206,0.834,-42,4,0],[0.853,0.219,0.834,35,5,0],[0.551,0.171,0.836,17,3,0],[0.46,0.167,0.838,-31,1,0],[0.684,0.192,0.84,63,6,0],[0.294,0.183,0.844,-51,0,0],[0.372,0.162,0.848,-22,2,0],[0.717,0.175,0.863,51,0,0],[0.65,0.148,0.865,11,5,0],[0.262,0.162,0.867,-48,7,0],[0.487,0.135,0.869,-6,3,0],[0.316,0.146,0.871,-11,1,0],[0.436,0.127,0.879,-27,7,0],[0.701,0.135,0.883,27,5,0],[0.561,0.117,0.891,6,7,0],[0.305,0.115,0.902,-11,3,0],[0.227,0.125,0.904,-35,3,0],[0.511,0.098,0.908,31,3,0],[0.615,0.094,0.918,35,7,0],[0.422,0.085,0.922,-6,3,0],[0.38,0.085,0.928,-48,4,0],[0.484,0.065,0.939,0,7,0],[0.532,0.058,0.949,17,4,0],[0.406,0.037,0.971,-11,3,0],[0.484,0.025,0.98,0,5,0]]]};
  const vogelTex = laad.load(new URL('./img/wereld-vogel.webp', import.meta.url).href, () => start());
  const beeldMat = (map, eigen) => new THREE.ShaderMaterial({ vertexShader: BV, fragmentShader: BF, side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: map }, uCel: { value: new THREE.Vector4(0, 0, 1, 1) }, uEigen: { value: eigen } } });
  // bomen die groeien: gebouwd zoals de bomen van het bos, zodat ze bij het bos horen.
  // Weinig, zodat elke boom opvalt: drie vanzelf, hooguit vijf. Plek met de gulden hoek, diepte in stappen van φ,
  // tussenpozen die met φ langer worden (6, 10, 16 s), zodat het rustig eindigt. Eén beweging: uit het gras omhoog.
  const GH = 2.39996, NBM = 5, VANZELF = 3, GROEI = 13;
  const DIEP = [-7.5, -12, -19.5, -31.5, -9.5], KLOK = [6, 16, 32];
  const stamMat = mat(0, 0), bladMat = mat(0.07, 0, THREE.DoubleSide), DB = new THREE.Object3D();
  function bouwBoom(h, r, bloesem) {
    const g = new THREE.Group();
    const vul = (geo, material, n, f) => {
      const m = new THREE.InstancedMesh(geo, material, n), col = new Float32Array(n * 3), ph = new Float32Array(n);
      for (let i = 0; i < n; i++) { const c = f(i, DB); DB.updateMatrix(); m.setMatrixAt(i, DB.matrix); col.set(c, i * 3); ph[i] = R() * 6.283; }
      geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
      m.frustumCulled = false; g.add(m);
    };
    vul(new THREE.CylinderGeometry(0.55, 1, 1, 7, 1, true).translate(0, 0.5, 0), stamMat, 1, (i, d) => {
      d.position.set(0, -0.2, 0); d.rotation.set(rr(-0.04, 0.04), R() * 6, rr(-0.04, 0.04)); d.scale.set(r, h, r); return tint(kies(stam), 0.25); });
    vul(new THREE.CylinderGeometry(0.25, 0.6, 1, 5, 1, true).translate(0, 0.5, 0), stamMat, 2, (i, d) => {
      d.position.set(0, h * rr(0.55, 0.82), 0); d.rotation.set(0, R() * 6.28, rr(0.7, 1.15) * (i ? -1 : 1), 'YXZ'); d.scale.set(r * 0.42, rr(2.2, 4) * h / 12.5, r * 0.42); return tint(kies(stam), 0.25); });
    const k = h / 12.5;
    vul(bladGeo(), bladMat, PER, (i, d) => {
      const c = Math.floor(i / (PER / 4)), a = c * 1.7, sp = c === 0 ? 0 : 2.0 * k;
      const cx = Math.cos(a) * sp, cz = Math.sin(a) * sp, cy = h - (c === 0 ? 0.6 : 1.2 + c * h * 0.13);
      const rad = Math.pow(R(), 0.6) * 2.6 * k, th = R() * 6.283, ph = Math.acos(rr(-1, 1));
      d.position.set(cx + rad * Math.sin(ph) * Math.cos(th), cy + rad * Math.cos(ph) * 0.62, cz + rad * Math.sin(ph) * Math.sin(th));
      d.rotation.set(R() * 6.28, R() * 6.28, R() * 6.28); const s = rr(0.8, 1.5) * (0.6 + 0.4 * k); d.scale.set(s, s, s);
      return tint(bloesem && R() < 0.75 ? kies(roos) : kies(groen), 0.3);
    });
    g.visible = false; g.scale.setScalar(0.0001); scene.add(g); return g;
  }
  // hoogte rond 12,5 / φ: kleiner dan het bos, zodat ze erbij horen en er niet voor staan
  // de drie bomen die vanzelf komen: berk, kers en beuk uit Grok (hybride); met tikken komen er bomen van het bos bij
  // een hybride boom: de stam als één beeld, de bladeren los op de getekende takken (afwisselend links en rechts van de tak)
  const deelGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  function hybBoom(k) {
    const st = DL.stam[k], a = st.a, g = new THREE.Group();
    const tm = new THREE.Mesh(new THREE.PlaneGeometry(a, 1).translate(0, 0.5, 0), beeldMat(delenTex, 0)); tm.material.uniforms.uCel.value.set(...st.c); g.add(tm);
    const L = DL.lay[k], n = L.length, cel = new Float32Array(n * 4), dd = new Float32Array(n), ph = new Float32Array(n);
    const dm = new THREE.ShaderMaterial({ vertexShader: DV, fragmentShader: DF, side: THREE.DoubleSide,
      uniforms: { ...U, uMap: { value: delenTex }, uEigen: { value: 0 }, uGroei: { value: 0 }, uWind: { value: 1 } } });
    const geo = deelGeo.clone(), m = new THREE.InstancedMesh(geo, dm, n);
    L.forEach(([x, y, d, an, c, bl], i) => {
      const r = bl ? DL.bloesem[c] : DL.blad[k][c], hh = bl ? 0.06 : 0.072;
      DB.position.set((x - 0.5) * a, 1 - y, 0.004 + (i % 7) * 0.0025); DB.rotation.set(0, 0, -(an + (bl ? 0 : i % 2 ? 35 : -35)) * Math.PI / 180);
      DB.scale.set(hh * r[2] / r[3], hh, 1); DB.updateMatrix(); m.setMatrixAt(i, DB.matrix);
      cel.set(r, i * 4); dd[i] = 0.1 + d * 0.72 + R() * 0.06; ph[i] = R() * 6.283;
    });
    geo.setAttribute('aCel', new THREE.InstancedBufferAttribute(cel, 4)); geo.setAttribute('aD', new THREE.InstancedBufferAttribute(dd, 1)); geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
    m.frustumCulled = false; g.add(m); g.userData.dm = dm;
    g.visible = false; g.scale.setScalar(0.0001); scene.add(g); return g;
  }
  const BM = Array.from({ length: NBM }, (_, i) => i < VANZELF ? { g: hybBoom(i), hy: true, h: rr(7, 8.8), t: -1, x: 0, z: 0 } : { g: bouwBoom(rr(7, 8.8), rr(0.18, 0.28), false), hy: false, h: 1, t: -1, x: 0, z: 0 });
  const vrij = (x, z) => Math.abs(x - Math.sin(z * 0.11) * 1.6) > 3 && !bomen.some(b => (b.x - x) ** 2 + (b.z - z) ** 2 < 7) && !BM.some(b => b.t >= 0 && (b.x - x) ** 2 + (b.z - z) ** 2 < 16);
  function plek(i) {
    const z = DIEP[i], cx = breed ? 3.4 : 0.6, w = 1.6 + -z * 0.34;
    for (let s = 0; s < 12; s++) { const x = cx + Math.sin(i * GH) * w + (s ? (s % 2 ? 1 : -1) * Math.ceil(s / 2) * 1.3 : 0); if (vrij(x, z)) return [x, z]; }
    return [cx + Math.sin(i * GH) * w, z];
  }
  function groei(i, wacht) {
    const b = BM[i]; if (!b || b.t >= 0) return false;
    [b.x, b.z] = plek(i); b.g.position.set(b.x, hoogte(b.x, b.z) - (b.hy ? 0.05 : 0), b.z); b.g.rotation.y = b.hy ? Math.atan2(cam.position.x - b.x, cam.position.z - b.z) : R() * 6.28;
    b.t = U.uT.value + wacht; b.g.visible = true; return true;
  }
  const gegroeid = () => BM.filter(b => b.t >= 0).length;
  function groeiBij(px, pz) {
    if (gegroeid() >= NBM) return;
    let best = -1, d0 = 1e9;
    BM.forEach((b, i) => { if (b.t >= 0) return; const [x, z] = plek(i), d = (x - px) ** 2 + (z - pz) ** 2; if (d < d0) { d0 = d; best = i; } });
    groei(best, 0.8);
  }
  // roodborstjes: dertig beelden van één vleugelslag, op een rustige baan door het bos
  const VG = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1), beeldMat(vogelTex, 1)); m.visible = false; scene.add(m); return { m, f: i * 2.4, r: 0.8 + i * 0.25 }; });
  // vlinders van de tuin van de app: twee vleugels die scharnieren aan een lijfje; ze fladderen grillig,
  // landen op een bloem die open is en slaan daar langzaam. Ze komen als de kleur komt; 's nachts niet.
  const vlinderTex = laad.load(new URL('./img/wereld-vlinders.webp', import.meta.url).href, () => start());
  const lijfGeo = new THREE.CylinderGeometry(0.03, 0.02, 0.62, 6).rotateX(Math.PI / 2), lijfMat = new THREE.MeshBasicMaterial({ color: 0x2a2018 });
  const VLI = [[0, 218], [1, 289], [2, 221], [4, 202], [3, 209]].map(([vak, b], i) => {
    const mt = beeldMat(vlinderTex, 1); mt.uniforms.uCel.value.set(vak * 300 / 1800, 10 / 310, b / 1800, 300 / 310);
    const geo = new THREE.PlaneGeometry(1.25 * b / 300, 1.25).translate(0.625 * b / 300, 0, 0);
    const g = new THREE.Group(), R1 = new THREE.Mesh(geo, mt), L1 = new THREE.Mesh(geo, mt); L1.scale.x = -1; g.add(new THREE.Mesh(lijfGeo, lijfMat), R1, L1);
    g.rotation.order = 'YXZ'; g.scale.setScalar(0.29 + (i % 3) * 0.035); g.visible = false; scene.add(g);
    return { g, R1, L1, fase: i * 7.3, p: new THREE.Vector3(), v: new THREE.Vector3(), doel: new THREE.Vector3(), bloem: null, zit: 0, tot: 0, aan: false };
  });
  const vTmp = new THREE.Vector3();
  let vorigT = 0;
  function vlinders(t) {
    const dt = Math.min(0.05, Math.max(0, t - vorigT)); vorigT = t;
    const zien = U.uCover.value > 0.25 && !rustig && dagS.nacht < 0.5;
    VLI.forEach((v, i) => {
      if (!zien || i >= (breed ? 5 : 3)) { v.g.visible = v.aan = false; return; }
      if (!v.aan) { v.aan = true; const kant = i % 2 ? 1 : -1; v.p.set((breed ? 2 : 0.5) + kant * (breed ? 7 : 3), 2 + Math.random() * 1.5, -5 - Math.random() * 6); v.v.set(-kant, 0, 0); v.zit = 0; v.bloem = null; v.tot = 0; v.g.visible = true; }
      if (v.zit > 0 && v.bloem) {
        v.zit -= dt; const s = 0.55 + 0.45 * Math.sin(t * 1.6 + v.fase); v.R1.rotation.y = -s; v.L1.rotation.y = s;
        v.g.position.set(v.p.x, v.p.y, v.p.z); v.g.rotation.set(-1.0, Math.sin(v.fase) * 0.6, 0);
        if (v.zit <= 0) { v.bloem = null; v.tot = t + 4 + Math.random() * 6; v.doel.set((breed ? 2 : 0.5) + (Math.random() - 0.5) * (breed ? 10 : 4), 1.4 + Math.random() * 1.6, -4 - Math.random() * 9); }
        return;
      }
      if (t > v.tot) {
        // een bloem die al open is, niet te ver en niet bezet; anders een punt in de lucht
        const open = BL.filter(b => t - b.t > 3 && b.o.position.z > -13 && Math.abs(b.o.position.x - (breed ? 2 : 0.5)) < (breed ? 8 : 3) && !VLI.some(w => w.bloem === b));
        v.bloem = open.length && Math.random() < 0.75 ? open[Math.floor(Math.random() * open.length)] : null;
        if (v.bloem) v.doel.copy(v.bloem.o.position).setY(v.bloem.o.position.y + v.bloem.s * 0.92);
        else v.doel.set((breed ? 2 : 0.5) + (Math.random() - 0.5) * (breed ? 10 : 4), 1.2 + Math.random() * 1.8, -4 - Math.random() * 9);
        v.tot = t + 7 + Math.random() * 5;
      }
      vTmp.copy(v.doel).sub(v.p); const af = vTmp.length(); vTmp.normalize().multiplyScalar(Math.min(1.4, 0.25 + af));
      const gril = Math.min(1, af);   // vlak bij het doel rustiger, zodat ze echt landen
      vTmp.x += Math.sin(t * 5.3 + v.fase) * 1.3 * gril; vTmp.y += Math.sin(t * 7.1 + v.fase * 2) * 1.5 * gril; vTmp.z += Math.cos(t * 4.4 + v.fase) * 1.0 * gril;
      v.v.lerp(vTmp, 1 - Math.pow(0.92, dt * 60)); v.p.addScaledVector(v.v, dt);
      const slag = Math.sin(t * 19 + v.fase) * 1.05; v.R1.rotation.y = -(0.25 + slag); v.L1.rotation.y = 0.25 + slag;
      v.g.position.copy(v.p); v.g.rotation.set(-0.9, Math.atan2(v.v.x, v.v.z) + Math.PI, 0);
      if (v.bloem && af < 0.22) { v.p.copy(v.doel); v.zit = 3 + Math.random() * 4; }
      else if (!v.bloem && af < 0.45) v.tot = 0;
    });
  }
  // de mist van de app: drie banken die drijven en optrekken als de kleur komt
  const mistMat = dik => new THREE.ShaderMaterial({ vertexShader: MV, fragmentShader: MF, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uT: U.uT, uCover: U.uCover, uFogG: U.uFogG, uFogC: U.uFogC, uDik: { value: dik } } });
  const MB = [[-3, 0.9, 62, 11], [-11, 0.75, 76, 13], [-21, 0.6, 90, 16]].map(([z, dik, b, h]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), mistMat(dik)); m.position.set(1, h * 0.42, z); m.renderOrder = 5; scene.add(m); return m; });
  // de strook licht: één brede baan die doorkomt als de mist optrekt
  const strookMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, color: 0xfff0c2 });
  const strook = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 34), strookMat); strook.position.set(5.5, 12, -13); strook.rotation.set(0, 0.2, -0.5); strook.renderOrder = 6; scene.add(strook);
  const bloemGeo = new THREE.PlaneGeometry(0.79, 1).translate(0, 0.5, 0);
  // een hybride bloem: de stengel met blad en los daarop de bloemkop, die pas opengaat als de stengel staat
  function hybBloem(j) {
    const f = DL.bloem[j], g = new THREE.Group(), sh = 0.86, kw = 0.5;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(f.sa * sh, sh).translate(0, sh / 2, 0), beeldMat(delenTex, 1)); s.material.uniforms.uCel.value.set(...f.s); g.add(s);
    const k = new THREE.Mesh(new THREE.PlaneGeometry(kw, kw / f.ka), beeldMat(delenTex, 1)); k.material.uniforms.uCel.value.set(...f.k);
    k.position.set((f.top[0] - 0.5) * f.sa * sh, sh * (1 - f.top[1]), 0.01); g.add(k); g.userData.kop = k; scene.add(g); return g;
  }
  function bloei(x, z, wacht) {
    let b = BL.length < MAXB ? null : BL.shift();
    if (!b) { b = { m: new THREE.Mesh(bloemGeo, beeldMat(bloemTex, 1)), hg: [] }; scene.add(b.m); }
    b.hy = Math.random() < 0.25 ? Math.floor(Math.random() * 2) : -1;
    b.m.visible = false; b.hg.forEach(g => { if (g) g.visible = false; });
    b.o = b.hy < 0 ? b.m : (b.hg[b.hy] ||= hybBloem(b.hy)); b.o.visible = true;
    b.t = U.uT.value + wacht; b.s = rr2(0.75, 1.45); b.o.position.set(x, hoogte(x, z) - 0.03, z); b.o.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z); b.o.scale.setScalar(0.0001); BL.push(b);
  }
  const rr2 = (a, b) => a + (b - a) * Math.random();
  function tros(x, z, k) { for (let i = 0; i < k; i++) { const a = Math.random() * 6.283, r = 0.4 + Math.random() * 1.7; bloei(x + Math.cos(a) * r, Math.min(3.5, z + Math.sin(a) * r), 0.5 + i * 0.35 + Math.random() * 0.3); } }

  // kijker
  const kijk = { x: 0, y: 0, tx: 0, ty: 0 };
  let breed = false, horY = 3.85;
  const glas = host.querySelector('.zglas');
  function maat() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h; breed = w / h > 1.25;
    // staand houdt de camera ongeveer dezelfde breedte in beeld (54 graden, hooguit 80 in de hoogte); de horizon ligt op de gulden snede, 38% van onder
    cam.fov = breed ? 50 : Math.min(80, 2 * Math.atan(Math.tan(27 * Math.PI / 180) / cam.aspect) * 180 / Math.PI); cam.clearViewOffset(); cam.updateProjectionMatrix();
    horY = (1 - 2 * 0.382) * Math.tan(cam.fov * Math.PI / 360) * 22.5;
    // ligt er glas over de onderkant, dan schuift het beeld omhoog tot de horizon 13% boven het glas staat
    if (glas && glas.offsetTop > 0) {
      const horizon = breed ? 0.636 : 0.618, op = Math.max(0, horizon - (glas.offsetTop / h - 0.13));
      cam.setViewOffset(w, h, 0, h * op, w, h); cam.updateProjectionMatrix();
    }
    wenk.position.set(breed ? 4.2 : 0.6, 1.0, breed ? -7 : -9);
    teken();
  }
  let n = 0, doel = 0, t0 = performance.now(), zicht = true, bezig = 0, volgende = 0, klok = 0;
  const WACHT = 5, DUUR = 34;
  function tik(cx, cy) {
    const r = cv.getBoundingClientRect(); const v = new THREE.Vector3((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, 0.5).unproject(cam);
    const d = v.sub(cam.position).normalize(); let t = d.y < -0.03 ? (0.3 - cam.position.y) / d.y : 18; t = Math.min(t, 34);
    const p = cam.position.clone().addScaledVector(d, t);
    U.uP.value[n % MAXP].set(p.x, 0, p.z, U.uT.value); n++; U.uN.value = Math.min(n, MAXP);
    doel = Math.max(doel, Math.min(1, n / 5)); wenk.visible = false; host.classList.add('getikt'); tros(p.x, p.z, 4); groeiBij(p.x, p.z);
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
      if (klok < KLOK.length && t > WACHT + KLOK[klok]) { klok++; if (gegroeid() < VANZELF) groei(BM.findIndex(b => b.t < 0), 0); }
      if (au < 1 && t > volgende) { volgende = t + 2.6; const z = -1 - Math.random() * 17, x = (breed ? 1.5 : 0) + (Math.random() - 0.5) * (10 + -z * 0.9); tros(x, z, 2); }
      if (au >= 1) U.uAll.value = Math.min(1, U.uAll.value + 0.004); }
    for (const b of BL) { const a = (t - b.t) / 2.6; if (a <= 0) continue; const k = Math.min(1, a), fr = Math.min(15, Math.floor(k * 16));
      if (b.hy < 0) b.m.material.uniforms.uCel.value.set((fr % 8) / 8, 1 - (Math.floor(fr / 8) + 1) / 2, 1 / 8, 1 / 2);
      else { const o = rustig ? 1 : Math.min(1, Math.max(0, (a - 0.35) / 0.65)); b.o.userData.kop.scale.setScalar(Math.max(0.001, o * o * (3 - 2 * o))); }
      const e = 1 - Math.pow(1 - Math.min(1, a * 1.6), 3); b.o.scale.setScalar(b.s * (0.25 + 0.75 * e) * (rustig ? 1 : 1 + Math.sin(t * 1.3 + b.t) * 0.012)); }
    for (const b of BM) { if (b.t < 0) continue; const a = t - b.t; if (a <= 0) continue;
      const k = rustig ? 1 : Math.min(1, a / GROEI);
      if (b.hy) { const ks = Math.min(1, k / 0.55), dm = b.g.userData.dm.uniforms; b.g.scale.setScalar(Math.max(0.0001, 1 - Math.pow(1 - ks, 3)) * b.h); dm.uGroei.value = k * 1.0; dm.uWind.value = rustig ? 0 : 1; }
      else b.g.scale.setScalar(Math.max(0.0001, 1 - Math.pow(1 - k, 3)) * b.h); }
    { const kv = U.uCover.value, zien = kv > 0.22 && !rustig && dagS.nacht < 0.5;
      VG.forEach((v, i) => { v.m.visible = zien; if (!zien) return; const a = t * 0.23 * v.r + v.f, ox = breed ? 2.5 : 0;
        const x = ox + Math.sin(a) * 9.5, y = 4.6 + Math.sin(a * 2.3 + i) * 1.3, z = -11 + Math.cos(a * 0.8 + i) * 5.5, dx = Math.cos(a);
        v.m.position.set(x, y, z); v.m.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z); const s = 1.25 * Math.min(1, (kv - 0.22) * 4); v.m.scale.set(dx >= 0 ? s : -s, s, s);
        const fr = Math.floor(t * 22 + i * 7) % 30; v.m.material.uniforms.uCel.value.set((fr % 6) / 6, 1 - (Math.floor(fr / 6) + 1) / 5, 1 / 6, 1 / 5); });
      MB.forEach((m, i) => { m.position.y = m.geometry.parameters.height * 0.42 + kv * (2.5 + i * 1.5); });
      strookMat.opacity = 0.42 * dagS.bundel * Math.max(0, Math.min(1, (kv - 0.3) / 0.55)); strook.rotation.z = -Math.max(-0.6, Math.min(0.6, LU.uZon.value.x * 0.65)) - 0.06 + (rustig ? 0 : Math.sin(t * 0.07) * 0.03); }
    vlinders(t);
    U.uCover.value += (doel - U.uCover.value) * 0.02;
    if (n >= 9) U.uAll.value = Math.min(1, U.uAll.value + 0.0025);
    kijk.x += (kijk.tx - kijk.x) * 0.04; kijk.y += (kijk.ty - kijk.y) * 0.04;
    const zw = rustig ? 0 : 1;
    const ox = breed ? -2.6 : 0;
    cam.position.set(ox + Math.sin(t * 0.11) * 0.25 * zw + kijk.x * 0.5, 1.75 + Math.sin(t * 0.17) * 0.06 * zw, 6.5);
    cam.lookAt(ox + 1.2 + kijk.x * 1.4, (breed ? 4.6 : 1.75 + horY) - kijk.y * 1.0, -16); lucht.position.copy(cam.position);
    dagritme(); const k = U.uCover.value, zx = LU.uZon.value.x, zk = LU.uZonK.value;
    const helling = -Math.max(-0.55, Math.min(0.55, zx * 0.6)); banen.children.forEach(b => { b.rotation.z = helling; }); baanMat.color.setRGB(zk.x, zk.y * 0.95, zk.z * 0.82); strookMat.color.setRGB(zk.x, zk.y * 0.94, zk.z * 0.76);
    baanMat.opacity = (0.07 + 0.22 * k) * dagS.bundel; stof.material.opacity = 0.25 + 0.45 * k + 0.3 * dagS.schemer;
    stof.material.color.setRGB(1 - 0.15 * dagS.schemer, 1, 1 - 0.55 * dagS.schemer);
    stof.rotation.y = Math.sin(t * 0.05) * 0.06; stof.position.y = Math.sin(t * 0.2) * 0.15;
    if (wenk.visible) { const s = 1.0 + Math.sin(t * 2.2) * 0.25; wenk.scale.set(s, s, s); wenk.material.opacity = 0.75 + Math.sin(t * 2.2) * 0.2; }
    const fg = U.uFogG.value, fc = U.uFogC.value, f = [fg.x + (fc.x - fg.x) * k, fg.y + (fc.y - fg.y) * k, fg.z + (fc.z - fg.z) * k].map(v => Math.round(Math.min(1, v) * 255));
    host.style.backgroundColor = `rgb(${f[0]},${f[1]},${f[2]})`;
    renderer.render(scene, cam);
  }
  function lus() { bezig = 0; if (!zicht || document.hidden) return; teken(); bezig = requestAnimationFrame(lus); }
  function start() { if (!bezig && zicht && !document.hidden) bezig = requestAnimationFrame(lus); }
  const kijkt = new ResizeObserver(maat); kijkt.observe(host); if (glas) kijkt.observe(glas);
  new IntersectionObserver(es => { zicht = es[0].isIntersecting; start(); }).observe(host);
  document.addEventListener('visibilitychange', start);
  maat(); start();
  return { tik, opnieuw() { n = 0; doel = 0; t0 = performance.now(); volgende = 0; U.uN.value = 0; U.uAll.value = 0; U.uCover.value = 0; U.uAuto.value = 0; for (const b of BL) { scene.remove(b.m); b.hg.forEach(g => g && scene.remove(g)); } BL.length = 0; for (const b of BM) { b.t = -1; b.g.visible = false; b.g.scale.setScalar(0.0001); } klok = 0; wenk.visible = true; host.classList.remove('getikt'); start(); },
    get vlinders() { return VLI.map(v => [v.g.visible, v.zit > 0, ...v.g.position.toArray().map(x => +x.toFixed(2))]); },
    vooruit(s) { t0 -= s * 1000; start(); }, get aantal() { return n; }, uur(h) { dagS.vast = h; dagritme(); }, get dag() { return { ...dagS }; }, get groei() { return BM.map(b => [b.t, b.g.scale.x, b.x, b.z]); }, teken };
}
