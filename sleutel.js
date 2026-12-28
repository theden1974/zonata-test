// Sleutelbeeld (proef, M0.56): hetzelfde uitzicht als het bos van het voorstel, met vijf lagen die op elkaar reageren:
// bomen (stam, splitsende takken, bladtoefjes), lichtval (schaduwkaart van de zon, stralen, doorschijnend blad),
// lucht (wolken, verte), film (scherptediepte, gloed, kleur per dagdeel, korrel) en beweging (windvlagen, stofjes, trage camera).
// Alles is eigen code op three.js (MIT). Geen beelden of code van buiten.
import * as THREE from './lib/three.min.js';
import { momentVan } from './zon.js';

export const MOMENTEN = {
  // zon: richting (naar de zon toe), kleur x sterkte; hemel: licht van boven; kaats: licht van de grond; kleuren lineair
  ochtend: { uur: 8, zon: [-0.62, 0.36, -0.70], zonK: [3.5, 2.5, 1.55], hemel: [0.22, 0.32, 0.50], kaats: [0.13, 0.10, 0.05],
    laag: [0.93, 0.62, 0.45], hoog: [0.20, 0.33, 0.62], wolk: [1.25, 0.86, 0.66], nevel: [0.42, 0.39, 0.38], dicht: 0.017, straal: 1.7, ster: 0,
    belicht: 1.02, lift: [0.010, 0.008, 0.016], maal: [1.04, 0.99, 0.96], vol: 1.02, gloed: 0.55, mist: 1.0 },
  middag: { uur: 13, zon: [-0.30, 0.82, -0.49], zonK: [3.7, 3.35, 2.75], hemel: [0.42, 0.60, 0.95], kaats: [0.22, 0.19, 0.10],
    laag: [0.62, 0.76, 0.90], hoog: [0.10, 0.26, 0.68], wolk: [1.20, 1.18, 1.14], nevel: [0.30, 0.42, 0.50], dicht: 0.011, straal: 0.8, ster: 0,
    belicht: 0.98, lift: [0.004, 0.006, 0.012], maal: [1.0, 1.0, 1.02], vol: 1.05, gloed: 0.35, mist: 0.75 },
  avond: { uur: 19.5, zon: [0.46, 0.20, -0.86], zonK: [4.6, 2.2, 0.80], hemel: [0.30, 0.30, 0.56], kaats: [0.17, 0.09, 0.05],
    laag: [1.05, 0.42, 0.16], hoog: [0.13, 0.14, 0.38], wolk: [1.35, 0.55, 0.32], nevel: [0.46, 0.22, 0.13], dicht: 0.017, straal: 1.8, ster: 0.05,
    belicht: 1.05, lift: [0.016, 0.006, 0.022], maal: [1.07, 0.98, 0.90], vol: 1.08, gloed: 0.8, mist: 0.95 },
  nacht: { uur: 23, zon: [-0.24, 0.55, -0.80], zonK: [0.34, 0.48, 0.90], hemel: [0.045, 0.070, 0.160], kaats: [0.012, 0.016, 0.024],
    laag: [0.045, 0.075, 0.160], hoog: [0.006, 0.010, 0.034], wolk: [0.11, 0.15, 0.27], nevel: [0.035, 0.058, 0.120], dicht: 0.022, straal: 0.75, ster: 1,
    belicht: 1.35, lift: [0.004, 0.008, 0.022], maal: [0.92, 0.98, 1.10], vol: 0.85, gloed: 0.9, mist: 0.85 }
};

const RUIS = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
`;
// één wind voor alles: vlagen die schuin door het bos trekken
const WIND = `
uniform float uT, uRust;
vec2 wind(vec3 w){
  float vlaag = smoothstep(0.35, 0.95, 0.5 + 0.5 * sin(dot(w.xz, vec2(0.11, 0.07)) - uT * 0.75) * sin(dot(w.xz, vec2(-0.05, 0.09)) - uT * 0.31 + 1.7));
  return uRust * vec2(1.0, 0.45) * (0.05 * sin(uT * 1.1 + w.x * 0.4 + w.z * 0.3) + 0.22 * vlaag);
}
`;
const LICHT = `
uniform sampler2D uSchaduw; uniform mat4 uSM; uniform float uTexel;
uniform vec3 uZon, uZonK, uHemel, uKaats, uNevel; uniform float uDicht;
// levende mist: banken die langzaam met de wind door het bos trekken, en slierten laag over de grond. uMist: verschuiving (xy), tijd (z), hoeveel (w)
uniform vec4 uMist;
uniform sampler2D uRuis; // 64 x 64 willekeurige waarden: ruis voor één blik in een plaatje in plaats van vier berekeningen
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return texture2D(uRuis, (i + f + 0.5) / 64.0).r; }
// schaduw van drijvende wolken: grote zachte vlekken die over grond, bomen, stof en stralen trekken
float wolkS(vec3 w){
  vec2 q = (w.xz - uZon.xz / max(uZon.y, 0.30) * w.y) * 0.050 + vec2(uMist.z * 0.034, uMist.z * 0.012);
  float n = mn(q) * 0.66 + mn(q * 2.3 + vec2(uMist.z * 0.02, 5.0)) * 0.34;
  return mix(0.40, 1.0, smoothstep(0.32, 0.60, n));
}
float zonOp(vec3 w){
  float wolk = wolkS(w);
  vec4 q = uSM * vec4(w, 1.0); vec3 p = q.xyz / q.w * 0.5 + 0.5;
  if (p.x < 0.001 || p.x > 0.999 || p.y < 0.001 || p.y > 0.999 || p.z > 1.0) return wolk;
  float s = 0.0, d = p.z - 0.0016;
  s += step(d, texture2D(uSchaduw, p.xy).r);
  s += step(d, texture2D(uSchaduw, p.xy + vec2( 1.3, 0.6) * uTexel).r);
  s += step(d, texture2D(uSchaduw, p.xy + vec2(-0.6, 1.3) * uTexel).r);
  s += step(d, texture2D(uSchaduw, p.xy + vec2(-1.3,-0.6) * uTexel).r);
  s += step(d, texture2D(uSchaduw, p.xy + vec2( 0.6,-1.3) * uTexel).r);
  return wolk * s * 0.2;
}
// de verte verdwijnt in de nevel, dichter bij de grond, en warmer in de richting van de zon
vec3 nevel(vec3 c, vec3 w){
  vec3 v = w - cameraPosition; float d = length(v);
  vec2 q = w.xz * 0.085 + uMist.xy; float n1 = mn(q + vec2(w.y * 0.10, 0.0)), n2 = mn(q * 2.6 - uMist.yx * 1.9 + n1);
  float bank = smoothstep(0.28, 0.78, n1 * 0.64 + n2 * 0.36);
  float f = 1.0 - exp(-max(d - 9.0, 0.0) * uDicht * (1.0 + 0.9 * exp(-max(w.y, 0.0) * 0.45)) * mix(1.0, 0.30 + 1.65 * bank, uMist.w));
  float sliert = exp(-max(w.y, 0.0) * 1.3) * smoothstep(5.0, 15.0, d) * smoothstep(0.46, 0.86, n2 * 0.6 + n1 * 0.4) * 0.62 * uMist.w;
  f = 1.0 - (1.0 - f) * (1.0 - sliert);
  float g = pow(max(dot(v / d, uZon), 0.0), 6.0);
  return mix(c, uNevel + uZonK * g * 0.11, f * 0.94);
}
`;

// ---- grijs en kleur: zelfde regels als het bos van het voorstel (vanzelf in stippen na vijf seconden, of waar je tikt) ----
const MAXP = 16;
const KLEUR = `
uniform vec4 uP[${MAXP}]; uniform int uN; uniform float uAuto, uAll;
float hsh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float tikken(vec3 w, float nu, out float rand){
  float s = uAll; rand = 0.0;
  for (int i = 0; i < ${MAXP}; i++) {
    if (i >= uN) break;
    float age = max(0.0, nu - uP[i].w);
    float r = 11.0 * (1.0 - exp(-age * 0.5)) + age * 0.45;
    float d = distance(w.xz, uP[i].xz) + w.y * 0.8;
    rand = max(rand, (1.0 - smoothstep(0.0, 1.2, abs(d - r + 0.6))) * exp(-age * 0.25));
    s = max(s, 1.0 - smoothstep(r - 3.0, r, d));
  }
  return s;
}
float stippen(vec3 w, float ver){
  float trap = pow(2.0, floor(log2(max(ver, 5.0) / 5.0)));
  vec3 g = w * 8.0 / trap; float h = hsh(floor(g) + trap);
  float k = clamp((uAuto - h * 0.86) / 0.14, 0.0, 1.0), r = k * 0.62;   // tot hier blijven het ronde stippen
  float stip = k <= 0.0 ? 0.0 : 1.0 - smoothstep(r - 0.14, r, length(fract(g) - 0.5));
  return max(stip, smoothstep(0.86, 1.0, uAuto));
}
`;

const UIT = `gl_FragColor = vec4(c, length(vW - cameraPosition));`;

// ---- blad, gras, bloemen: uitgesneden kaartjes, geïnstantieerd ----
const KAART_V = `
attribute vec4 aCel; attribute vec3 aTint; attribute float aFase, aHoog, aGroei;
${WIND}
${KLEUR}
uniform float uBuig, uGroei;
varying vec2 vUv; varying vec3 vW, vN, vTint; varying float vH;
void main(){
  mat4 m = modelMatrix * instanceMatrix;
  vec3 voet = m[3].xyz;
  float g = smoothstep(aGroei, aGroei + 0.14, uGroei), hoog = max(aHoog, 0.0);
  if (aHoog >= 0.0) {
    vec3 bij = voet - vec3(0.0, hoog, 0.0); float rand;
    float k = clamp((uAuto - hsh(floor(bij * 3.0)) * 0.86) / 0.14, 0.0, 1.0);
    g *= smoothstep(0.0, 1.0, max(k, tikken(bij - vec3(0.0, 0.0, 0.0), uT - 0.6, rand)));
  }
  vec4 w = m * vec4(position * g, 1.0);
  w.y -= hoog * (1.0 - g);
  vec2 wd = wind(voet);
  float h = mix(1.0, uv.y * uv.y, uBuig);
  w.xz += wd * h * mix(0.55, 1.0, uBuig);
  w.xyz += uRust * 0.035 * h * vec3(sin(uT * 3.1 + aFase), sin(uT * 2.3 + aFase * 1.7), cos(uT * 2.7 + aFase));
  vUv = aCel.xy + uv * aCel.zw; vW = w.xyz; vTint = aTint; vH = uv.y;
  vN = normalize(mat3(m) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const KAART_F = `
precision highp float;
uniform sampler2D uMap; uniform float uDoor, uVoet;
${LICHT}
varying vec2 vUv; varying vec3 vW, vN, vTint; varying float vH;
void main(){
  vec4 t = texture2D(uMap, vUv); if (t.a < 0.4) discard;
  vec3 V = normalize(cameraPosition - vW);
  vec3 n = vN * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 alb = vTint * (t.rgb * t.rgb);
  float zon = zonOp(vW);
  float voor = max(dot(n, uZon), 0.0) * 0.75 + 0.12;
  // licht dat van achteren door het blad komt, het sterkst als je tegen de zon in kijkt
  float tegen = pow(max(dot(-V, uZon), 0.0), 3.0);
  float achter = max(dot(-n, uZon), 0.0) * 0.5 + tegen * 1.1;
  vec3 c = alb * (uZonK * zon * voor + mix(uKaats, uHemel, n.y * 0.5 + 0.5) * 1.15);
  c += alb * vec3(1.25, 1.35, 0.35) * uZonK * achter * uDoor * (0.12 + 0.88 * zon);
  c *= mix(1.0, 0.35 + 0.65 * vH, uVoet);
  c = nevel(c, vW);
  ${UIT}
}`;

// ---- stam en takken ----
const HOUT_V = `
attribute float aDun;
${WIND}
varying vec3 vW, vN; varying vec2 vUv;
void main(){
  mat4 m = modelMatrix * instanceMatrix;
  vec4 w = m * vec4(position, 1.0);
  w.xz += wind(m[3].xyz) * aDun * 0.45;
  vW = w.xyz; vN = normalize(mat3(m) * normal); vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const HOUT_F = `
precision highp float;
uniform sampler2D uMap;
${LICHT}
varying vec3 vW, vN; varying vec2 vUv;
void main(){
  vec4 t = texture2D(uMap, vUv);
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 alb = t.rgb * t.rgb;
  alb = mix(alb, vec3(0.045, 0.085, 0.014), smoothstep(1.3, 0.0, vW.y) * smoothstep(0.35, 0.75, t.g * 2.0));
  float zon = zonOp(vW + n * 0.12);
  float rand = pow(1.0 - abs(dot(n, V)), 3.0) * pow(max(dot(-V, uZon), 0.0), 2.0);
  vec3 c = alb * (uZonK * zon * max(dot(n, uZon), 0.0) + mix(uKaats, uHemel, n.y * 0.5 + 0.5) * 0.9);
  c += uZonK * rand * 0.16 * (0.25 + 0.75 * zon);
  c = nevel(c, vW);
  ${UIT}
}`;

// ---- grond ----
const GROND_V = `
varying vec3 vW, vN;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const GROND_F = `
precision highp float;
${RUIS}
${LICHT}
varying vec3 vW, vN;
void main(){
  float a = fbm(vW.xz * 0.35), b = fbm(vW.xz * 2.3), k = vn(vW.xz * 11.0);
  vec3 mos = mix(vec3(0.030, 0.070, 0.012), vec3(0.120, 0.190, 0.030), smoothstep(0.3, 0.75, b));
  vec3 blad = mix(vec3(0.075, 0.042, 0.018), vec3(0.210, 0.125, 0.045), k);
  vec3 alb = mix(blad, mos, smoothstep(0.38, 0.56, a));
  float pad = 1.0 - smoothstep(0.7, 1.9, abs(vW.x - sin(vW.z * 0.11) * 1.6) + (b - 0.5) * 1.4);
  alb = mix(alb, mix(vec3(0.085, 0.058, 0.034), vec3(0.165, 0.118, 0.070), b) * (0.7 + 0.6 * k), pad * 0.9 * (1.0 - smoothstep(0.62, 0.8, vn(vW.xz * 5.0)) * 0.8));
  float zon = zonOp(vW);
  vec3 c = alb * (uZonK * zon * max(dot(vN, uZon), 0.0) * 1.15 + uHemel * 0.85);
  c = nevel(c, vW);
  ${UIT}
}`;

// ---- lucht: verloop, zon, sterren, wolken die het licht vangen, twee rijen bos in de verte ----
const LUCHT_V = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const LUCHT_F = `
precision highp float;
uniform vec3 uZon, uZonK, uLaag, uHoog, uWolk, uNevel; uniform float uSter, uT;
${RUIS}
varying vec3 vW;
void main(){
  vec3 d = normalize(vW - cameraPosition); float e = d.y;
  vec3 c = mix(uLaag, uHoog, smoothstep(0.0, 0.55, e));
  float s = max(dot(d, uZon), 0.0);
  c += uZonK * (pow(s, 7.0) * 0.10 + pow(s, 60.0) * 0.28 + smoothstep(0.99925, 0.99965, s) * mix(3.2, 6.0, uSter));
  vec2 g = vec2(atan(d.x, -d.z), asin(clamp(e, -1.0, 1.0))) * 90.0, ci = floor(g), f = fract(g) - 0.5; float hh = h21(ci);
  c += vec3(0.8, 0.85, 1.0) * uSter * step(0.965, hh) * smoothstep(0.2, 0.0, length(f + (vec2(h21(ci+3.1), h21(ci+7.7)) - 0.5) * 0.5)) * (0.7 + 0.5 * sin(uT * (0.8 + hh * 2.5) + hh * 40.0)) * smoothstep(0.03, 0.2, e);
  if (e > 0.0) {
    // twee lagen: dikke wolken die drijven en onderweg van vorm veranderen, en hoog daarboven dunne slierten die sneller gaan
    vec2 dr = vec2(uT * 0.017, uT * 0.004), om = vec2(-uT * 0.011, uT * 0.014);
    vec2 p = d.xz / (e + 0.16) * 1.15 + dr, z2 = uZon.xz * 0.13;
    float q = fbm(p * 1.3 + fbm(p * 2.1 + om) * 1.4);
    float dek = smoothstep(0.49 + 0.04 * sin(uT * 0.05), 0.78, q) * smoothstep(0.02, 0.14, e);
    float q2 = fbm((p + z2) * 1.3 + fbm((p + z2) * 2.1 + om) * 1.4);
    float rand = clamp((q - q2) * 4.0 + 0.45, 0.0, 1.0);
    float sl = smoothstep(0.52, 0.86, fbm(vec2(p.x * 0.8 + uT * 0.021, p.y * 3.4 + p.x * 0.7))) * smoothstep(0.08, 0.30, e);
    c = mix(c, mix(uHoog, uWolk, 0.62), sl * 0.38);
    vec3 w = mix(uHoog * 0.55 + uLaag * 0.45, uWolk, rand) + uZonK * pow(s, 14.0) * (1.0 - dek) * 0.5
           + uZonK * pow(s, 3.0) * rand * dek * (1.0 - dek) * 0.55; // de rand naar de zon licht op
    c = mix(c, w, dek * 0.92);
  }
  float a = atan(d.x, -d.z);
  float r1 = 0.075 + 0.075 * fbm(vec2(a * 7.0, 1.0)) + 0.018 * vn(vec2(a * 60.0, 3.0));
  float r2 = 0.030 + 0.062 * fbm(vec2(a * 12.0, 7.0)) + 0.014 * vn(vec2(a * 95.0, 9.0));
  vec3 ver = uNevel + uZonK * pow(s, 6.0) * 0.11;
  c = mix(c, mix(ver, uHoog * 0.6, 0.22) * 0.93, smoothstep(r1 + 0.003, r1 - 0.003, e));
  c = mix(c, ver * 0.74, smoothstep(r2 + 0.003, r2 - 0.003, e));
  c = mix(c, ver, smoothstep(0.045, -0.02, e) * 0.85);
  gl_FragColor = vec4(c, 200.0);
}`;

// ---- stofjes: alleen te zien waar de zon komt; 's nachts vuurvliegjes ----
const STOF_V = `
attribute float aFase;
${WIND}
${LICHT}
uniform float uPx, uVlieg;
varying float vA; varying vec3 vW;
void main(){
  vec3 p = position; float eigen = fract(aFase * 5.3), nacht = uVlieg;
  // overdag: stof drijft met de wind mee, stijgt en daalt traag. 's nachts: elk vliegje zwerft zijn eigen bochtige weg
  vec3 stofweg = vec3(sin(uT * 0.21 + aFase) * 0.6, sin(uT * 0.33 + aFase * 2.1) * 0.35, cos(uT * 0.17 + aFase) * 0.5);
  vec3 vliegweg = vec3(sin(uT * 0.34 + aFase * 3.0) + 0.6 * sin(uT * 0.79 + aFase * 7.0), 0.42 * sin(uT * 0.47 + aFase * 5.0) + 0.2 * sin(uT * 1.21 + aFase), cos(uT * 0.29 + aFase * 4.0) + 0.5 * sin(uT * 0.67 + aFase * 2.0));
  p += uRust * mix(stofweg, vliegweg, nacht);
  p.x = mod(p.x + uRust * (1.0 - nacht) * uT * 0.16 + 14.0, 28.0) - 14.0;
  p.xz += wind(p) * mix(2.6, 0.8, nacht);
  vW = p; vec4 mv = viewMatrix * vec4(p, 1.0); float af = max(-mv.z, 0.4);
  float dicht = smoothstep(5.0, 1.4, af), rand = smoothstep(14.0, 12.0, abs(p.x));
  // stof: veel fijn, een paar grove; dichtbij groot en vaag. Nooit kleiner dan anderhalve pixel: dan wordt het lichter in plaats van kleiner
  float px = uPx * mix(0.020, 0.075, pow(eigen, 3.0)) * (1.0 + 2.2 * dicht) / af, klein = min(px / 1.8, 1.0);
  float glans = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uT * (0.7 + eigen) + aFase * 5.0), 2.0);
  float stof = zonOp(p) * glans * klein * rand / (1.0 + 5.0 * dicht);
  // vliegje: snel aan, traag uit, en dan een tijd donker
  float slag = fract(uT * (0.13 + 0.09 * eigen) + aFase * 1.7), gloei = smoothstep(0.0, 0.06, slag) * exp(-max(slag - 0.06, 0.0) * 6.5) * smoothstep(1.0, 0.8, slag);
  float vlieg = step(0.80, fract(aFase * 3.7)) * step(p.y, 3.4) * smoothstep(0.15, 0.5, p.y) * (0.05 + gloei) * 1.15;
  vA = mix(stof, vlieg, nacht);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = mix(clamp(px, 1.8, uPx * 0.035), clamp(uPx * 0.40 / af, 9.0, uPx * 0.10), nacht);
}`;
const STOF_F = `
precision highp float;
uniform vec3 uZonK; uniform float uVlieg;
varying float vA; varying vec3 vW;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0 || vA < 0.004) discard;
  vec3 stof = uZonK * 1.7 * vA * (1.0 - r * r);
  // de gloed van een vliegje is hier zelf getekend, rond en zacht. Hij blijft onder de drempel van de grote gloed: die werkt op een kwart van de maat en maakte er blokjes van
  float kern = exp(-r * r * 60.0), krans = pow(1.0 - r, 2.8);
  vec3 vlieg = (mix(vec3(0.72, 0.95, 0.24), vec3(1.0, 1.0, 0.72), kern) * kern * 0.92 + vec3(0.46, 0.66, 0.13) * krans * 0.34) * vA;
  gl_FragColor = vec4(mix(stof, vlieg, uVlieg), 0.0);
}`;

// ---- film: stralen, onscherpte, gloed, kleur, korrel ----
const VOL_V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const STRAAL_F = `
precision highp float;
uniform sampler2D uBeeld; uniform mat4 uInvP, uCamW; uniform vec3 uOog; uniform float uT, uSterk;
${RUIS}
${LICHT}
varying vec2 vUv;
void main(){
  vec4 q = uInvP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 r = normalize((uCamW * vec4(q.xyz / q.w, 0.0)).xyz);
  float ver = min(texture2D(uBeeld, vUv).a, 46.0);
  const int N = 32; float stap = ver / float(N);
  float j = h21(gl_FragCoord.xy + fract(uT) * 7.0);
  float som = 0.0, hang = 0.0;
  for (int i = 0; i < N; i++) {
    vec3 p = uOog + r * stap * (float(i) + j);
    float dik = (0.30 + 0.95 * exp(-max(p.y, 0.0) * 0.28)) * (0.30 + 1.40 * smoothstep(0.15, 0.85, vn(p.xz * 0.24 + vec2(uT * 0.16, uT * 0.06) + p.y * 0.14)));
    // mist hangt ook tussen de bomen: lage slierten die voorbijtrekken, dichtbij dunner
    float sl = mn(p.xz * vec2(0.13, 0.30) + uMist.xy * 2.4 + vec2(0.0, p.y * 0.35)) * 0.62 + mn(p.xz * 0.52 - uMist.yx * 3.0 + p.y * 0.5) * 0.38;
    hang += smoothstep(0.50, 0.84, sl) * exp(-max(p.y - 0.2, 0.0) * 0.62) * smoothstep(2.0, 9.0, stap * float(i)) * stap;
    float z = zonOp(p);
    som += z * z * z * dik * stap * exp(-stap * float(i) * 0.02);
  }
  float c = max(dot(r, uZon), 0.0);
  float fase = 0.12 + 1.6 * pow(c, 6.0) + 0.45 * pow(c, 2.0);
  gl_FragColor = vec4(uZonK * som * fase * uSterk * 0.016 + uNevel * (1.0 - exp(-hang * 0.075)) * 0.62 * uMist.w, 1.0);
}`;
const BLUR_F = `
precision highp float;
uniform sampler2D uBron; uniform vec2 uStap; varying vec2 vUv;
void main(){
  vec3 c = texture2D(uBron, vUv).rgb * 0.227;
  c += (texture2D(uBron, vUv + uStap * 1.385).rgb + texture2D(uBron, vUv - uStap * 1.385).rgb) * 0.316;
  c += (texture2D(uBron, vUv + uStap * 3.231).rgb + texture2D(uBron, vUv - uStap * 3.231).rgb) * 0.0705;
  gl_FragColor = vec4(c, 1.0);
}`;
const HELDER_F = `
precision highp float;
uniform sampler2D uBron; uniform float uDrempel; varying vec2 vUv;
void main(){ vec3 c = texture2D(uBron, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * max(l - uDrempel, 0.0) / max(l, 1e-4), 1.0); }`;
const FILM_F = `
precision highp float;
uniform float uP3;
uniform sampler2D uBeeld, uZacht, uStraal, uGloedA, uGloedB; uniform vec2 uMaat; uniform float uT, uBelicht, uVol, uGloed, uFocus;
uniform vec3 uLift, uMaal, uOog; uniform mat4 uInvP, uCamW; uniform float uCover;
${KLEUR}
${RUIS}
varying vec2 vUv;
vec3 slin(vec3 c){ return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 senc(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec4 s = texture2D(uBeeld, vUv);
  float ver = smoothstep(uFocus * 1.5, uFocus * 4.2, s.a) * 0.85;
  float dicht = smoothstep(uFocus * 0.62, uFocus * 0.22, s.a);
  vec2 rand = (vUv - 0.5); float hoek = dot(rand, rand);
  float onscherp = clamp(max(ver, dicht) + smoothstep(0.22, 0.46, hoek) * 0.35, 0.0, 1.0);
  vec3 c = mix(s.rgb, texture2D(uZacht, vUv).rgb, onscherp);
  vec2 px = 1.6 / uMaat;
  vec3 st = (texture2D(uStraal, vUv).rgb * 2.0 + texture2D(uStraal, vUv + vec2(px.x, px.y)).rgb + texture2D(uStraal, vUv - vec2(px.x, px.y)).rgb
           + texture2D(uStraal, vUv + vec2(px.x, -px.y)).rgb + texture2D(uStraal, vUv - vec2(px.x, -px.y)).rgb) / 6.0;
  c += st;
  c += (texture2D(uGloedA, vUv).rgb + texture2D(uGloedB, vUv).rgb * 1.3) * uGloed * 0.55;
  // grijs tot de kleur er is: de plek in het bos volgt uit de kijkrichting en de afstand
  vec4 q = uInvP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 richting = normalize((uCamW * vec4(q.xyz / q.w, 0.0)).xyz);
  float kl = uCover, rnd = 0.0;
  if (s.a < 150.0) { vec3 w = uOog + richting * s.a; kl = max(tikken(w, uT, rnd), stippen(w, s.a)); }
  float grauw = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(grauw) * vec3(0.90, 0.98, 1.08) * 0.92 + 0.012, c, kl);
  c += rnd * vec3(0.20, 0.18, 0.09);
  c = aces(c * uBelicht * 0.92);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uVol);
  c = c * uMaal + uLift * (1.0 - c);
  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  c *= 1.0 - 0.42 * smoothstep(0.12, 0.55, hoek);
  // brede kleur, zoals in de tuin: van sRGB naar Display P3 (dezelfde kleur), en dan iets voorbij sRGB
  if (uP3 > 0.5) { c = mat3(0.8225, 0.0332, 0.0171, 0.1774, 0.9669, 0.0724, 0.0, 0.0, 0.9108) * slin(clamp(c, 0.0, 1.0));
    c = mix(vec3(dot(c, vec3(0.2290, 0.6917, 0.0793))), c, 1.14); c = senc(clamp(c, 0.0, 1.0)); }
  c += (h21(gl_FragCoord.xy + fract(uT * 13.0) * 91.0) - 0.5) * 0.028;
  gl_FragColor = vec4(c, 1.0);
}`;

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hoogte = (x, z) => Math.sin(x * 0.13) * 0.45 + Math.sin(z * 0.17 + 1.0) * 0.35 + Math.sin((x + z) * 0.05) * 0.7;
const pad = z => Math.sin(z * 0.11) * 1.6;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function maakSleutel(host, opties = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opties.foto }); }
  catch (e) { return null; }
  if (!renderer.capabilities.isWebGL2) return null;
  // alleen op een scherm dat het kan; anders blijft alles gewoon sRGB
  const gl = renderer.getContext(), p3 = 'drawingBufferColorSpace' in gl && matchMedia('(color-gamut: p3)').matches;
  if (p3) gl.drawingBufferColorSpace = 'display-p3';
  const rustig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const klein = Math.min(screen.width, screen.height) < 600 || matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(1); renderer.autoClear = true;
  const cv = renderer.domElement; cv.setAttribute('aria-hidden', 'true'); host.prepend(cv);

  const R = rng(20261225), rr = (a, b) => a + (b - a) * R(), kies = a => a[Math.floor(R() * a.length)];

  // ---- getekende texturen ----
  const doek = (w, h, teken) => { const c = document.createElement('canvas'); c.width = w; c.height = h; teken(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  const grijs = (l, warm = 0) => `rgb(${Math.min(255, l + warm)},${Math.min(255, l)},${Math.max(0, l - warm * 1.5)})`;
  function blaadje(x, px, py, len, br, hoek, l) {
    x.save(); x.translate(px, py); x.rotate(hoek);
    const g = x.createLinearGradient(0, -br, 0, br); g.addColorStop(0, grijs(l + 22, 6)); g.addColorStop(0.5, grijs(l)); g.addColorStop(1, grijs(l - 28));
    x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(len * 0.22, -br, len * 0.66, -br * 0.9, len, 0); x.bezierCurveTo(len * 0.66, br * 0.9, len * 0.22, br, 0, 0); x.fill();
    x.strokeStyle = grijs(l + 45, 12); x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, 0); x.lineTo(len * 0.88, 0); x.stroke();
    x.lineWidth = 0.8; for (let i = 1; i < 5; i++) { const a = len * i * 0.17; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + len * 0.14, -br * 0.55); x.moveTo(a, 0); x.lineTo(a + len * 0.14, br * 0.55); x.stroke(); }
    x.restore();
  }
  // vier toefjes: een twijg met beukenblad
  const bladTex = doek(1024, 1024, x => {
    for (let v = 0; v < 4; v++) {
      const ox = (v % 2) * 512, oy = Math.floor(v / 2) * 512;
      x.strokeStyle = grijs(96, 24); x.lineWidth = 6; x.beginPath(); x.moveTo(ox + 256, oy + 500);
      x.quadraticCurveTo(ox + 256 + rr(-60, 60), oy + 290, ox + 256 + rr(-50, 50), oy + 110); x.stroke();
      for (let i = 0; i < 17; i++) {
        const t = i / 16, px = ox + 256 + rr(-22, 22), py = oy + 440 - t * 320 + rr(-18, 18), kant = i % 2 ? 1 : -1;
        const hoek = -Math.PI / 2 + kant * rr(0.55, 1.35) * (1 - t * 0.75);
        x.lineWidth = 2.5; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(hoek) * 34, py + Math.sin(hoek) * 34); x.stroke();
        blaadje(x, px + Math.cos(hoek) * 30, py + Math.sin(hoek) * 30, rr(105, 150), rr(36, 52), hoek, rr(150, 215));
      }
    }
  });
  const grasTex = doek(512, 256, x => {
    for (let v = 0; v < 2; v++) for (let i = 0; i < 13; i++) {
      const bx = v * 256 + 128 + rr(-42, 42), top = bx + rr(-95, 95), h = rr(110, 250), l = rr(140, 220);
      x.fillStyle = grijs(l, 8); x.beginPath(); x.moveTo(bx - 7, 256); x.quadraticCurveTo(bx + (top - bx) * 0.3 - 3, 256 - h * 0.6, top, 256 - h);
      x.quadraticCurveTo(bx + (top - bx) * 0.3 + 6, 256 - h * 0.55, bx + 7, 256); x.fill();
    }
  });
  const varenTex = doek(256, 512, x => {
    x.strokeStyle = grijs(150, 14); x.lineWidth = 5; x.beginPath(); x.moveTo(128, 512); x.lineTo(128, 20); x.stroke();
    for (let i = 0; i < 17; i++) { const py = 480 - i * 27, len = 112 * (1 - i / 19) + 8;
      blaadje(x, 128, py, len, 13, -0.45, rr(160, 215)); blaadje(x, 128, py, len, 13, -Math.PI + 0.45, rr(150, 200)); }
    blaadje(x, 128, 40, 36, 9, -Math.PI / 2, 210);
  });
  const bloemTex = doek(256, 256, x => {
    for (let i = 0; i < 5; i++) { x.save(); x.translate(128, 128); x.rotate(i * 1.2566);
      const g = x.createRadialGradient(0, 0, 10, 0, 0, 118); g.addColorStop(0, grijs(190)); g.addColorStop(1, grijs(255));
      x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-78, -58, -46, -122, 0, -112); x.bezierCurveTo(46, -122, 78, -58, 0, 0); x.fill(); x.restore(); }
    x.fillStyle = 'rgb(255,196,60)'; x.beginPath(); x.arc(128, 128, 25, 0, 7); x.fill();
    x.fillStyle = 'rgb(190,120,30)'; for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(128 + rr(-19, 19), 128 + rr(-19, 19), 4, 0, 7); x.fill(); }
  });
  const schorsTex = doek(512, 1024, (x, w, h) => {
    x.fillStyle = 'rgb(118,100,82)'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const px = rr(0, w), py = rr(-60, h), len = rr(30, 220), br = rr(2, 11), l = rr(0, 1) < 0.55 ? rr(42, 80) : rr(130, 185);
      x.strokeStyle = `rgba(${l + 8},${l},${l - 12},${rr(0.25, 0.75)})`; x.lineWidth = br; x.lineCap = 'round';
      for (const dx of [-w, 0, w]) { x.beginPath(); x.moveTo(px + dx, py); x.bezierCurveTo(px + dx + rr(-9, 9), py + len * 0.33, px + dx + rr(-9, 9), py + len * 0.66, px + dx + rr(-6, 6), py + len); x.stroke(); } }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(150,170,110,${rr(0.08, 0.3)})`; x.beginPath(); x.ellipse(rr(0, w), rr(0, h), rr(4, 26), rr(3, 14), 0, 0, 7); x.fill(); }
  });
  schorsTex.wrapS = schorsTex.wrapT = THREE.RepeatWrapping;

  // ---- gedeelde waarden ----
  const tmaat = klein ? 2048 : 4096;
  const schaduw = new THREE.WebGLRenderTarget(tmaat, tmaat, { depthTexture: new THREE.DepthTexture(tmaat, tmaat, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const zonCam = new THREE.OrthographicCamera(-44, 44, 44, -44, 1, 160);
  const v = () => ({ value: V3(0, 0, 0) });
  const ruisD = new Uint8Array(64 * 64 * 4); for (let i = 0, z = 7; i < ruisD.length; i++) { z = (z * 1103515245 + 12345) % 2147483648; ruisD[i] = z >> 16 & 255; }
  const ruisT = new THREE.DataTexture(ruisD, 64, 64); ruisT.wrapS = ruisT.wrapT = THREE.RepeatWrapping; ruisT.minFilter = ruisT.magFilter = THREE.LinearFilter; ruisT.needsUpdate = true;
  const U = { uT: { value: 0 }, uRuis: { value: ruisT }, uMist: { value: new THREE.Vector4(0, 0, 0, 1) }, uRust: { value: rustig ? 0 : 1 }, uSchaduw: { value: schaduw.depthTexture }, uSM: { value: new THREE.Matrix4() }, uTexel: { value: 1.2 / tmaat },
    uZon: v(), uZonK: v(), uHemel: v(), uKaats: v(), uNevel: v(), uDicht: { value: 0.02 }, uP: { value: Array.from({ length: MAXP }, () => new THREE.Vector4(0, 0, 0, -99)) }, uN: { value: 0 }, uAuto: { value: 0 }, uAll: { value: 0 }, uCover: { value: 0 }, uGroei: { value: 2 }, uLaag: v(), uHoog: v(), uWolk: v(), uSter: { value: 0 } };
  const scene = new THREE.Scene();
  const werpers = [];   // alles wat schaduw geeft: [mesh, materiaal voor de zon]

  const DIEPTE_V = src => src;   // dezelfde vormen en dezelfde wind, gezien vanuit de zon
  const zonMat = (vs, uit, groei) => new THREE.ShaderMaterial({ vertexShader: DIEPTE_V(vs), side: THREE.DoubleSide, uniforms: { ...U, uMap: { value: null }, uBuig: { value: 0 }, uGroei: groei || U.uGroei },
    fragmentShader: uit });

  function kaarten(tex, lijst, { door = 0.5, buig = 0, voet = 0, werpt = true, geo, groei, groep }) {
    const g = geo.clone(), n = lijst.length;
    const cel = new Float32Array(n * 4), tint = new Float32Array(n * 3), fase = new Float32Array(n), hoog = new Float32Array(n), gr = new Float32Array(n);
    const mat = new THREE.ShaderMaterial({ vertexShader: KAART_V, fragmentShader: KAART_F, side: THREE.DoubleSide,
      uniforms: { ...U, uMap: { value: tex }, uDoor: { value: door }, uBuig: { value: buig }, uVoet: { value: voet }, uGroei: groei || U.uGroei } });
    const m = new THREE.InstancedMesh(g, mat, n);
    lijst.forEach((k, i) => { m.setMatrixAt(i, k.m); cel.set(k.cel || [0, 0, 1, 1], i * 4); tint.set(k.tint, i * 3); fase[i] = R() * 6.283; hoog[i] = k.hoog ?? -1; gr[i] = k.groei ?? -1; });
    g.setAttribute('aCel', new THREE.InstancedBufferAttribute(cel, 4)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3)); g.setAttribute('aFase', new THREE.InstancedBufferAttribute(fase, 1));
    g.setAttribute('aHoog', new THREE.InstancedBufferAttribute(hoog, 1)); g.setAttribute('aGroei', new THREE.InstancedBufferAttribute(gr, 1));
    m.frustumCulled = false; (groep || scene).add(m);
    if (werpt) { const z = zonMat(KAART_V, 'precision highp float; uniform sampler2D uMap; varying vec2 vUv; void main(){ if (texture2D(uMap, vUv).a < 0.5) discard; gl_FragColor = vec4(1.0); }', groei); z.uniforms.uMap.value = tex; z.uniforms.uBuig.value = buig; werpers.push([m, z, groep]); }
    return m;
  }

  // ---- bomen: stam met wortelvoet, takken die splitsen, toefjes aan de einden ----
  function buis(P, N, U_, D, I, punten, stralen, zijden, voet, dun) {
    const start = P.length / 3; let lengte = 0;
    for (let i = 0; i < punten.length; i++) {
      const p = punten[i];
      const t = punten[Math.min(i + 1, punten.length - 1)].clone().sub(punten[Math.max(i - 1, 0)]).normalize();
      const a = Math.abs(t.y) > 0.95 ? V3(1, 0, 0) : V3(0, 1, 0);
      const s = a.clone().cross(t).normalize(), q = t.clone().cross(s);
      if (i) lengte += p.distanceTo(punten[i - 1]);
      for (let j = 0; j <= zijden; j++) {
        const h = j / zijden * Math.PI * 2;
        let r = stralen[i];
        if (voet) { const k = Math.exp(-Math.max(0, p.y) * 1.9); r *= 1 + k * (0.55 + 0.55 * Math.max(0, Math.sin(h * 5 + voet)) + 0.25 * Math.sin(h * 3 + voet * 2)); }
        const n = s.clone().multiplyScalar(Math.cos(h)).addScaledVector(q, Math.sin(h));
        P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); N.push(n.x, n.y, n.z); U_.push(j / zijden * Math.max(1, Math.round(stralen[0] * 5)), lengte / 2.6); D.push(dun(p));
      }
    }
    for (let i = 0; i < punten.length - 1; i++) for (let j = 0; j < zijden; j++) {
      const a = start + i * (zijden + 1) + j, b = a + zijden + 1; I.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  function boomVorm(h, r) {
    const P = [], N = [], Uv = [], D = [], I = [], toeven = [];
    const dun = p => Math.min(1, Math.pow(Math.max(0, p.y / h), 2.2) * 0.8 + Math.hypot(p.x, p.z) * 0.035);
    const stam = [], sr = [], fork = h * rr(0.34, 0.46);
    let px = 0, pz = 0; const zwaai = rr(0, 6.28);
    for (let i = 0; i <= 10; i++) { const t = i / 10, y = -0.3 + t * (h * 0.82 + 0.3);
      px = Math.sin(t * 3.4 + zwaai) * 0.16 * t; pz = Math.cos(t * 2.7 + zwaai) * 0.14 * t;
      stam.push(V3(px, y, pz)); sr.push(r * (1 - 0.62 * t)); }
    buis(P, N, Uv, D, I, stam, sr, 14, rr(1, 6), dun);
    const opStam = y => { for (let i = 1; i < stam.length; i++) if (stam[i].y >= y) { const k = (y - stam[i - 1].y) / (stam[i].y - stam[i - 1].y); return [stam[i - 1].clone().lerp(stam[i], k), sr[i - 1] + (sr[i] - sr[i - 1]) * k]; } return [stam[10].clone(), sr[10]]; };
    function tak(van, richting, len, dik, diepte) {
      const pts = [van.clone()], str = [dik], d = richting.clone(); let p = van.clone();
      const n = 4;
      for (let i = 1; i <= n; i++) { d.add(V3(rr(-0.28, 0.28), rr(-0.06, 0.26), rr(-0.28, 0.28))).normalize(); p = p.clone().addScaledVector(d, len / n); pts.push(p); str.push(dik * (1 - 0.66 * i / n)); }
      buis(P, N, Uv, D, I, pts, str, diepte ? 5 : 8, 0, dun);
      if (diepte < 2) {
        const kinderen = diepte ? 3 : 4;
        for (let k = 0; k < kinderen; k++) {
          const i = 1 + Math.floor(R() * (n - 1)), h2 = rr(0, 6.28);
          const zij = V3(Math.cos(h2), rr(-0.05, 0.7), Math.sin(h2)).add(d).normalize();
          tak(pts[i], zij, len * rr(0.45, 0.66), str[i] * 0.66, diepte + 1);
        }
      }
      if (diepte > 0) for (let k = 0; k < (diepte === 2 ? 10 : 6); k++) {
        const i = 2 + Math.floor(R() * (n - 1)); toeven.push({ p: pts[i].clone().add(V3(rr(-0.55, 0.55), rr(-0.35, 0.45), rr(-0.55, 0.55))), r: d.clone() });
      }
    }
    const nTak = 9;
    for (let k = 0; k < nTak; k++) {
      const y = fork + (h * 0.82 - fork) * (k / nTak) + rr(-0.3, 0.3), [p, sr0] = opStam(y), a = k * 2.39996 + zwaai;
      tak(p, V3(Math.cos(a), rr(0.35, 0.85), Math.sin(a)).normalize(), h * rr(0.24, 0.36) * (1 - k / nTak * 0.35), sr0 * 0.62, 0);
    }
    tak(stam[10].clone(), V3(rr(-0.2, 0.2), 1, rr(-0.2, 0.2)).normalize(), h * 0.2, sr[10], 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setAttribute('aDun', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I);
    return { g, toeven, h };
  }
  const vormen = [boomVorm(13.5, 0.42), boomVorm(12, 0.30), boomVorm(14.5, 0.50), boomVorm(10.5, 0.24), boomVorm(12.5, 0.34)];

  // plek: een laan om het pad, een paar grote bomen dichtbij als lijst, en ruimte naar de zon
  const bomen = [{ x: -6.4, z: -3.6, v: 2, s: 1.05 }, { x: 7.6, z: -6.5, v: 0, s: 1.0 }, { x: -4.6, z: -12.5, v: 1, s: 1.0 }, { x: 5.2, z: -17, v: 4, s: 0.95 }, { x: -9.5, z: -20, v: 0, s: 1.05 }];
  for (let i = 0; i < 900 && bomen.length < (klein ? 52 : 74); i++) {
    const z = rr(-62, 3), x = rr(-40, 40) * (0.5 + 0.5 * Math.min(1, (8 - z) / 40));
    if (Math.abs(x - pad(z)) < 3.6) continue;
    if (x > -12 && x < 9 && z > -11) continue;
    if (bomen.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < 26)) continue;
    bomen.push({ x, z, v: Math.floor(R() * vormen.length), s: rr(0.8, 1.12) });
  }
  const O = new THREE.Object3D(), bladLijst = [];
  const GROEN = [[0.11, 0.28, 0.035], [0.17, 0.37, 0.045], [0.07, 0.20, 0.035], [0.25, 0.42, 0.050], [0.36, 0.48, 0.060]];
  const houtMat = new THREE.ShaderMaterial({ vertexShader: HOUT_V, fragmentShader: HOUT_F, uniforms: { ...U, uMap: { value: schorsTex } } });
  const houtZon = zonMat(HOUT_V, 'void main(){ gl_FragColor = vec4(1.0); }');
  vormen.forEach((vm, vi) => {
    const mijn = bomen.filter(b => b.v === vi);
    const m = new THREE.InstancedMesh(vm.g, houtMat, Math.max(1, mijn.length)); m.frustumCulled = false;
    mijn.forEach((b, i) => {
      O.position.set(b.x, hoogte(b.x, b.z), b.z); O.rotation.set(0, R() * 6.28, 0); O.scale.setScalar(b.s); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
      const bm = O.matrix.clone(), ver = Math.hypot(b.x, b.z - 6.5), elk = ver > 34 ? 2 : 1, groot = ver > 34 ? 1.45 : 1;
      const eigen = kies(GROEN);
      vm.toeven.forEach((t, j) => {
        if (j % elk) return;
        O.position.copy(t.p); O.rotation.set(rr(-1.25, -0.1), rr(0, 6.28), rr(-0.5, 0.5), 'YXZ'); O.scale.setScalar(rr(0.95, 1.55) * groot); O.updateMatrix();
        const c = R() < 0.7 ? eigen : kies(GROEN), k = rr(0.8, 1.2), cel = Math.floor(R() * 4);
        bladLijst.push({ m: bm.clone().multiply(O.matrix), tint: [c[0] * k, c[1] * k, c[2] * k], cel: [(cel % 2) * 0.5, Math.floor(cel / 2) * 0.5, 0.5, 0.5] });
      });
      O.scale.setScalar(1);
    });
    if (mijn.length) { scene.add(m); werpers.push([m, houtZon]); }
  });
  // laag hangende takken die het beeld bovenaan omlijsten
  for (const [cx, cy, cz, n] of [[-6.2, 6.9, -1.5, 90], [7.2, 7.8, -3.5, 90], [-1.0, 9.6, -5, 40]]) for (let i = 0; i < n; i++) {
    const hoek = rr(0, 6.283), uit = Math.sqrt(R()); O.position.set(cx + Math.cos(hoek) * uit * 2.2, cy + rr(-0.5, 0.9), cz + Math.sin(hoek) * uit * 1.5); O.rotation.set(rr(-1.3, 0.2), rr(0, 6.28), rr(-0.6, 0.6), 'YXZ'); O.scale.setScalar(rr(0.55, 1.0)); O.updateMatrix();
    const c = kies(GROEN), cel = Math.floor(R() * 4);
    bladLijst.push({ m: O.matrix.clone(), tint: [c[0], c[1], c[2]], cel: [(cel % 2) * 0.5, Math.floor(cel / 2) * 0.5, 0.5, 0.5] });
  }
  // bladerdak hoog boven de laan, in plukken met openingen ertussen: daar komen de stralen en de lichtvlekken vandaan
  for (let p = 0; p < (klein ? 70 : 120); p++) {
    const cz = rr(-34, 4), cx = pad(cz) + rr(-13, 13), cy = rr(10.5, 14.5);
    if (Math.abs(cx - 0.6) < 4.5 && cz < -8 && cz > -30) continue;
    const eigen = kies(GROEN);
    for (let i = 0; i < 34; i++) {
      O.position.set(cx + rr(-1.9, 1.9), cy + rr(-0.7, 0.7), cz + rr(-1.9, 1.9)); O.rotation.set(rr(-1.5, -0.4), rr(0, 6.28), rr(-0.5, 0.5), 'YXZ'); O.scale.setScalar(rr(0.9, 1.5)); O.updateMatrix();
      const k = rr(0.8, 1.2), cel = Math.floor(R() * 4);
      bladLijst.push({ m: O.matrix.clone(), tint: [eigen[0] * k, eigen[1] * k, eigen[2] * k], cel: [(cel % 2) * 0.5, Math.floor(cel / 2) * 0.5, 0.5, 0.5] });
    }
  }
  const vlak = new THREE.PlaneGeometry(1.15, 1.15).translate(0, 0.4, 0);
  kaarten(bladTex, bladLijst, { door: 0.75, geo: vlak });

  // ---- grond, gras, varens, bloemen ----
  const gg = new THREE.PlaneGeometry(170, 170, 120, 120); gg.rotateX(-Math.PI / 2);
  { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hoogte(p.getX(i), p.getZ(i))); gg.computeVertexNormals(); }
  scene.add(new THREE.Mesh(gg, new THREE.ShaderMaterial({ vertexShader: GROND_V, fragmentShader: GROND_F, uniforms: U })));

  const zet = (x, y, z, ry, sx, sy, sz, rx = 0, rz = 0) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz, 'YXZ'); O.scale.set(sx, sy, sz); O.updateMatrix(); return O.matrix.clone(); };
  const staand = new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, 0.5, 0);
  const gras = [], GK = [[0.13, 0.29, 0.030], [0.23, 0.40, 0.042], [0.09, 0.22, 0.030], [0.38, 0.46, 0.065], [0.42, 0.36, 0.075]];
  for (let i = 0; i < (klein ? 3800 : 8500); i++) {
    const z = 5.2 - Math.pow(R(), 1.5) * 40, x = rr(-24, 24), bij = Math.abs(x - pad(z));
    if (bij < 1.1 + R() * 0.6) continue;
    const s = rr(0.28, 0.75) * (bij < 2.2 ? 0.6 : 1), cel = R() < 0.5 ? 0 : 0.5;
    gras.push({ m: zet(x, hoogte(x, z) - 0.03, z, R() * 6.28, s * 1.2, s, s), tint: kies(GK), cel: [cel, 0, 0.5, 1] });
  }
  kaarten(grasTex, gras, { door: 0.6, buig: 1, voet: 1, geo: staand });

  const varens = [], blad = new THREE.PlaneGeometry(0.5, 1, 1, 6).translate(0, 0.5, 0);
  { const p = blad.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, y * y * 0.55); p.setY(i, y * (1 - 0.22 * y)); } blad.computeVertexNormals(); }
  for (let i = 0; i < (klein ? 90 : 190); i++) {
    const z = i < 14 ? rr(-6, 3.4) : 2.5 - Math.pow(R(), 1.2) * 34, x = i < 14 ? (i % 2 ? rr(2.6, 9) : rr(-10, -3.4)) : rr(-20, 20);
    if (Math.abs(x - pad(z)) < 2.2) continue;
    const s = rr(0.6, 1.25), c = kies([[0.17, 0.36, 0.040], [0.27, 0.45, 0.050], [0.11, 0.27, 0.035]]);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + i; varens.push({ m: zet(x, hoogte(x, z), z, a, s * rr(0.8, 1.1), s * rr(0.85, 1.15), s, rr(0.45, 0.95)), tint: c }); }
  }
  kaarten(varenTex, varens, { door: 0.65, buig: 1, voet: 1, geo: blad });

  const bloemen = [], stelen = [], BK = [[0.85, 0.80, 0.70], [0.85, 0.80, 0.70], [0.72, 0.30, 0.42], [0.42, 0.30, 0.75], [0.90, 0.62, 0.10]];
  const kop = new THREE.PlaneGeometry(1, 1);
  for (let t = 0; t < 34; t++) {
    const cz = 1.2 - Math.pow(R(), 1.3) * 23, cx = pad(cz) + (R() < 0.5 ? -1 : 1) * rr(1.5, 8), c = kies(BK);
    for (let i = 0; i < 12; i++) {
      const x = cx + rr(-1.1, 1.1), z = cz + rr(-1.1, 1.1), h = rr(0.18, 0.55), s = rr(0.065, 0.125), y = hoogte(x, z);
      bloemen.push({ m: zet(x, y + h, z, rr(-0.8, 0.8), s, s, s, rr(-1.0, -0.35)), tint: c, hoog: h, p: V3(x, y + h, z) });
      stelen.push({ m: zet(x, y - 0.02, z, R() * 6.28, 0.09, h, 0.09), tint: [0.10, 0.22, 0.03], cel: [0.0, 0, 0.5, 1], hoog: 0 });
    }
  }
  // voorgrond langs het pad, zodat ook een smal scherm iets dichtbij heeft
  for (const [z, kant, k] of [[2.2, -1, 0], [0.4, 1, 4], [-1.8, -1, 3], [-4.2, 1, 0], [-6.5, -1, 2], [-9, 1, 4]]) {
    const cx = pad(z) + kant * 1.55;
    for (let i = 0; i < 22; i++) { const x = cx + rr(-0.55, 0.55), zz = z + rr(-0.7, 0.7), y = hoogte(x, zz), s = rr(0.2, 0.45);
      if (i < 8) { const h = rr(0.18, 0.42), bs = rr(0.06, 0.11); bloemen.push({ m: zet(x, y + h, zz, rr(-0.8, 0.8), bs, bs, bs, rr(-1.0, -0.35)), tint: BK[k], hoog: h, p: V3(x, y + h, zz) }); stelen.push({ m: zet(x, y - 0.02, zz, R() * 6.28, 0.09, h, 0.09), tint: [0.10, 0.22, 0.03], cel: [0.0, 0, 0.5, 1], hoog: 0 }); }
      else stelen.push({ m: zet(x, y - 0.03, zz, R() * 6.28, s * 1.2, s, s), tint: kies(GK), cel: [R() < 0.5 ? 0 : 0.5, 0, 0.5, 1] }); }
  }
  kaarten(bloemTex, bloemen, { door: 0.35, buig: 0, werpt: false, geo: kop });
  kaarten(grasTex, stelen, { door: 0.3, buig: 1, werpt: false, geo: staand });

  // ---- bomen die groeien: berk, kers en beuk komen vanzelf, met tikken komen er hooguit twee bij ----
  const berkTex = doek(512, 1024, (x, w, h) => {
    x.fillStyle = 'rgb(226,222,210)'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(150,140,128,${rr(0.08, 0.3)})`; x.fillRect(rr(0, w), rr(0, h), rr(10, 90), rr(2, 7)); }
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(40,34,30,${rr(0.55, 0.9)})`; x.beginPath(); x.ellipse(rr(0, w), rr(0, h), rr(10, 48), rr(2, 9), rr(-0.15, 0.15), 0, 7); x.fill(); }
  });
  berkTex.wrapS = berkTex.wrapT = THREE.RepeatWrapping;
  const GH = 2.39996, DIEP = [-7.5, -11, -17, -26, -9], KLOK = [6, 16, 32], VANZELF = 3, GROEI = 13, WACHT = 5, DUUR = 34;
  const SOORT = [
    { schors: berkTex, h: 9.0, r: 0.19, blad: [[0.30, 0.47, 0.060], [0.42, 0.52, 0.070]] },
    { schors: schorsTex, h: 8.0, r: 0.22, blad: [[0.82, 0.30, 0.58], [0.90, 0.58, 0.80], [0.88, 0.80, 0.88]] },
    { schors: schorsTex, h: 9.6, r: 0.25, blad: [[0.17, 0.37, 0.045], [0.25, 0.42, 0.050]] },
    { schors: schorsTex, h: 7.6, r: 0.19, blad: [[0.36, 0.48, 0.060], [0.25, 0.42, 0.050]] },
    { schors: berkTex, h: 8.2, r: 0.17, blad: [[0.30, 0.47, 0.060], [0.36, 0.48, 0.060]] }
  ];
  const groeiers = SOORT.map(so => {
    const vm = boomVorm(so.h, so.r), g = new THREE.Group(), uG = { value: 0 };
    const hm = new THREE.ShaderMaterial({ vertexShader: HOUT_V, fragmentShader: HOUT_F, uniforms: { ...U, uMap: { value: so.schors } } });
    const stam = new THREE.InstancedMesh(vm.g, hm, 1); stam.setMatrixAt(0, new THREE.Matrix4()); stam.frustumCulled = false; g.add(stam); werpers.push([stam, houtZon, g]);
    const lijst = vm.toeven.map(tf => {
      O.position.copy(tf.p); O.rotation.set(rr(-1.25, -0.1), rr(0, 6.28), rr(-0.5, 0.5), 'YXZ'); O.scale.setScalar(rr(0.75, 1.2)); O.updateMatrix();
      const c = kies(so.blad), k = rr(0.85, 1.15), cel = Math.floor(R() * 4);
      return { m: O.matrix.clone(), tint: [c[0] * k, c[1] * k, c[2] * k], cel: [(cel % 2) * 0.5, Math.floor(cel / 2) * 0.5, 0.5, 0.5], groei: 0.3 + 0.4 * Math.max(0, tf.p.y / so.h) + R() * 0.14 };
    });
    kaarten(bladTex, lijst, { door: 0.75, geo: vlak, groei: uG, groep: g });
    g.visible = false; g.scale.setScalar(0.0001); scene.add(g); return { g, uG, t: -1, x: 0, z: 0 };
  });
  const vrij = (x, z) => Math.abs(x - pad(z)) > 2.4 && !bomen.some(b => (b.x - x) ** 2 + (b.z - z) ** 2 < 9) && !groeiers.some(b => b.t >= 0 && (b.x - x) ** 2 + (b.z - z) ** 2 < 20);
  function plek(i) {
    const z = DIEP[i], cx = breed ? 3.0 : 0.6, w = breed ? 1.6 - z * 0.34 : 1.0 - z * 0.16;
    for (let n = 0; n < 14; n++) { const x = cx + Math.sin(i * GH + 1.1) * w + (n ? (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 1.1 : 0); if (vrij(x, z)) return [x, z]; }
    return [cx + Math.sin(i * GH + 1.1) * w, z];
  }
  function plant(i, wacht) {
    const b = groeiers[i]; if (!b || b.t >= 0) return;
    [b.x, b.z] = plek(i); b.g.position.set(b.x, hoogte(b.x, b.z), b.z); b.g.rotation.y = R() * 6.28;
    b.t = U.uT.value + wacht; b.g.visible = true; b.g.userData.klaar = false;
  }
  const geplant = () => groeiers.filter(b => b.t >= 0).length;

  // ---- roodborstjes en vlinders uit de tuin van de app ----
  const laad = new THREE.TextureLoader();
  const beeld = n => laad.load(new URL('./img/' + n, import.meta.url).href, () => { if (aan) ga(); });
  const vogelTex = beeld('wereld-vogel.webp'), vlinderTex = beeld('wereld-vlinders.webp');
  const DIER_V = `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const DIER_F = `
precision highp float;
uniform sampler2D uMap; uniform vec4 uCel; uniform float uVlak;
${LICHT}
varying vec2 vUv; varying vec3 vW;
void main(){
  vec4 t = texture2D(uMap, uCel.xy + vUv * uCel.zw); if (uVlak < 0.5 && t.a < 0.5) discard;
  vec3 alb = uVlak > 0.5 ? vec3(0.022, 0.014, 0.008) : t.rgb * t.rgb;
  vec3 c = alb * (uHemel * 0.9 + uKaats + uZonK * 0.34);
  c = nevel(c, vW);
  ${UIT}
}`;
  const dier = (map, vlak_) => new THREE.ShaderMaterial({ vertexShader: DIER_V, fragmentShader: DIER_F, side: THREE.DoubleSide,
    uniforms: { ...U, uMap: { value: map }, uCel: { value: new THREE.Vector4(0, 0, 1, 1) }, uVlak: { value: vlak_ || 0 } } });
  const VG = [0, 1].map(i => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1), dier(vogelTex)); m.visible = false; scene.add(m); return { m, f: i * 2.4, r: 0.8 + i * 0.25 }; });
  const lijfGeo = new THREE.CylinderGeometry(0.03, 0.02, 0.62, 6).rotateX(Math.PI / 2), lijfMat = dier(vogelTex, 1);
  const VLI = [[0, 218], [1, 289], [2, 221], [4, 202], [3, 209]].map(([vak, b], i) => {
    const mt = dier(vlinderTex); mt.uniforms.uCel.value.set(vak * 300 / 1800, 10 / 310, b / 1800, 300 / 310);
    const geo = new THREE.PlaneGeometry(1.25 * b / 300, 1.25).translate(0.625 * b / 300, 0, 0);
    const g = new THREE.Group(), R1 = new THREE.Mesh(geo, mt), L1 = new THREE.Mesh(geo, mt); L1.scale.x = -1; g.add(new THREE.Mesh(lijfGeo, lijfMat), R1, L1);
    g.rotation.order = 'YXZ'; g.scale.setScalar(0.29 + (i % 3) * 0.035); g.visible = false; scene.add(g);
    return { g, R1, L1, fase: i * 7.3, p: V3(0, 0, 0), v: V3(0, 0, 0), doel: V3(0, 0, 0), bloem: null, zit: 0, tot: 0, aan: false };
  });
  const landbaar = bloemen.filter(b => b.p.z > -10 && Math.abs(b.p.x - 0.5) < 8);
  const isOpen = p => U.uAuto.value > 0.96 || U.uP.value.slice(0, U.uN.value).some(q => Math.hypot(q.x - p.x, q.z - p.z) < 5 && U.uT.value - q.w > 3);
  const vTmp = V3(0, 0, 0); let vorigT = 0;
  function vlinders(t) {
    const dt = Math.min(0.05, Math.max(0, t - vorigT)); vorigT = t;
    const zien = U.uCover.value > 0.25 && !rustig && naam !== 'nacht', mx = breed ? 2 : 0.5;
    VLI.forEach((v, i) => {
      if (!zien || i >= (breed ? 5 : 3)) { v.g.visible = v.aan = false; return; }
      if (!v.aan) { v.aan = true; const kant = i % 2 ? 1 : -1; v.p.set(mx + kant * (breed ? 7 : 3), 2 + Math.random() * 1.5, -5 - Math.random() * 6); v.v.set(-kant, 0, 0); v.zit = 0; v.bloem = null; v.tot = 0; v.g.visible = true; }
      if (v.zit > 0 && v.bloem) {
        v.zit -= dt; const s = 0.55 + 0.45 * Math.sin(t * 1.6 + v.fase); v.R1.rotation.y = -s; v.L1.rotation.y = s;
        v.g.position.copy(v.p); v.g.rotation.set(-1.0, Math.sin(v.fase) * 0.6, 0);
        if (v.zit <= 0) { v.bloem = null; v.tot = t + 4 + Math.random() * 6; v.doel.set(mx + (Math.random() - 0.5) * (breed ? 10 : 4), 1.4 + Math.random() * 1.6, -4 - Math.random() * 9); }
        return;
      }
      if (t > v.tot) {
        const b = landbaar[Math.floor(Math.random() * landbaar.length)];
        v.bloem = b && Math.random() < 0.75 && isOpen(b.p) && !VLI.some(w => w.bloem === b) ? b : null;
        if (v.bloem) v.doel.copy(b.p).setY(b.p.y + 0.12);
        else v.doel.set(mx + (Math.random() - 0.5) * (breed ? 10 : 4), 1.2 + Math.random() * 1.8, -4 - Math.random() * 9);
        v.tot = t + 7 + Math.random() * 5;
      }
      vTmp.copy(v.doel).sub(v.p); const af = vTmp.length(); vTmp.normalize().multiplyScalar(Math.min(1.4, 0.25 + af));
      const gril = Math.min(1, af);
      vTmp.x += Math.sin(t * 5.3 + v.fase) * 1.3 * gril; vTmp.y += Math.sin(t * 7.1 + v.fase * 2) * 1.5 * gril; vTmp.z += Math.cos(t * 4.4 + v.fase) * 1.0 * gril;
      v.v.lerp(vTmp, 1 - Math.pow(0.92, dt * 60)); v.p.addScaledVector(v.v, dt);
      const slag = Math.sin(t * 19 + v.fase) * 1.05; v.R1.rotation.y = -(0.25 + slag); v.L1.rotation.y = 0.25 + slag;
      v.g.position.copy(v.p); v.g.rotation.set(-0.9, Math.atan2(v.v.x, v.v.z) + Math.PI, 0);
      if (v.bloem && af < 0.22) { v.p.copy(v.doel); v.zit = 3 + Math.random() * 4; }
      else if (!v.bloem && af < 0.45) v.tot = 0;
    });
  }

  // ---- lucht en stofjes ----
  const lucht = new THREE.Mesh(new THREE.SphereGeometry(150, 48, 32), new THREE.ShaderMaterial({ vertexShader: LUCHT_V, fragmentShader: LUCHT_F, side: THREE.BackSide, depthWrite: false, uniforms: U }));
  lucht.renderOrder = -10; lucht.frustumCulled = false; scene.add(lucht);
  const NS = klein ? 1300 : 2600, sp = new Float32Array(NS * 3), sf = new Float32Array(NS);
  for (let i = 0; i < NS; i++) { sp.set([rr(-14, 14), rr(0.2, 8), rr(-24, 4.5)], i * 3); sf[i] = R() * 6.283; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aFase', new THREE.BufferAttribute(sf, 1));
  const stofU = { ...U, uPx: { value: 600 }, uVlieg: { value: 0 } };
  const stof = new THREE.Points(sg, new THREE.ShaderMaterial({ vertexShader: STOF_V, fragmentShader: STOF_F, uniforms: stofU, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  stof.frustumCulled = false; scene.add(stof);

  // ---- film ----
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 220);
  const vlakG = new THREE.PlaneGeometry(2, 2), vCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vScene = new THREE.Scene(), vMesh = new THREE.Mesh(vlakG); vMesh.frustumCulled = false; vScene.add(vMesh);
  const pas = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VOL_V, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
  const rt = (w, h, extra) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...extra });
  let T = null;
  const straalM = pas(STRAAL_F, { ...U, uBeeld: { value: null }, uInvP: { value: new THREE.Matrix4() }, uCamW: { value: new THREE.Matrix4() }, uOog: v(), uSterk: { value: 1 } });
  const blurM = pas(BLUR_F, { uBron: { value: null }, uStap: { value: new THREE.Vector2() } });
  const helderM = pas(HELDER_F, { uBron: { value: null }, uDrempel: { value: 1.0 } });
  const filmM = pas(FILM_F, { uP3: { value: p3 ? 1 : 0 }, uBeeld: { value: null }, uZacht: { value: null }, uStraal: { value: null }, uGloedA: { value: null }, uGloedB: { value: null }, uMaat: { value: new THREE.Vector2(1, 1) },
    uT: U.uT, uP: U.uP, uN: U.uN, uAuto: U.uAuto, uAll: U.uAll, uCover: U.uCover, uOog: straalM.uniforms.uOog, uInvP: straalM.uniforms.uInvP, uCamW: straalM.uniforms.uCamW, uBelicht: { value: 1 }, uVol: { value: 1 }, uGloed: { value: 0.5 }, uFocus: { value: 11 }, uLift: v(), uMaal: v() });
  const doe = (mat, doel) => { vMesh.material = mat; renderer.setRenderTarget(doel); renderer.render(vScene, vCam); };
  const vervaag = (bron, a, b, stap = 1) => { blurM.uniforms.uBron.value = bron; blurM.uniforms.uStap.value.set(stap / a.width, 0); doe(blurM, a); blurM.uniforms.uBron.value = a.texture; blurM.uniforms.uStap.value.set(0, stap / b.height); doe(blurM, b); };

  let breed = true, horY = 3.85, W = 1, H = 1;
  function maat() {
    const cw = host.clientWidth, ch = host.clientHeight; if (!cw || !ch) return;
    const max = klein ? 1.1e6 : 2.6e6, dpr = Math.min(window.devicePixelRatio || 1, 1.6, Math.sqrt(max / (cw * ch)));
    const w = Math.max(2, Math.round(cw * dpr)), h = Math.max(2, Math.round(ch * dpr));
    if (T && w === W && h === H) return; W = w; H = h;
    renderer.setSize(w, h, false); cam.aspect = w / h; breed = w / h > 1.25;
    cam.fov = STAND[hoek] ? (breed ? STAND[hoek].fov : STAND[hoek].fovSmal) : breed ? 50 : Math.min(80, 2 * Math.atan(Math.tan(27 * Math.PI / 180) / cam.aspect) * 180 / Math.PI); cam.updateProjectionMatrix();
    horY = (1 - 2 * 0.382) * Math.tan(cam.fov * Math.PI / 360) * 22.5;
    if (T) Object.values(T).forEach(t => t.dispose());
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), qw = Math.ceil(w / 4), qh = Math.ceil(h / 4), ew = Math.ceil(w / 8), eh = Math.ceil(h / 8);
    T = { beeld: rt(w, h, { depthBuffer: true, samples: 4 }), straal: rt(hw, hh), zA: rt(hw, hh), zB: rt(hw, hh), hA: rt(qw, qh), gA: rt(qw, qh), gB: rt(qw, qh), eA: rt(ew, eh), eB: rt(ew, eh) };
    filmM.uniforms.uMaat.value.set(w, h); stofU.uPx.value = h / (2 * Math.tan(cam.fov * Math.PI / 360));
  }

  // ---- moment van de dag ----
  let M = null, naam = 'ochtend', vuil = true;
  function moment(n) {
    if (!MOMENTEN[n]) return; naam = n; M = MOMENTEN[n];
    const zon = V3(...M.zon).normalize(); U.uZon.value.copy(zon);
    for (const [k, s] of [['uZonK', 'zonK'], ['uHemel', 'hemel'], ['uKaats', 'kaats'], ['uNevel', 'nevel'], ['uLaag', 'laag'], ['uHoog', 'hoog'], ['uWolk', 'wolk']]) U[k].value.set(...M[s]);
    U.uDicht.value = M.dicht; U.uSter.value = M.ster; stofU.uVlieg.value = n === 'nacht' ? 1 : 0;
    straalM.uniforms.uSterk.value = M.straal; filmM.uniforms.uBelicht.value = M.belicht; filmM.uniforms.uVol.value = M.vol; filmM.uniforms.uGloed.value = M.gloed;
    filmM.uniforms.uLift.value.set(...M.lift); filmM.uniforms.uMaal.value.set(...M.maal);
    const mid = V3(0, 4, -20); zonCam.position.copy(mid).addScaledVector(zon, 80); zonCam.lookAt(mid); zonCam.updateMatrixWorld(); zonCam.updateProjectionMatrix();
    U.uSM.value.multiplyMatrices(zonCam.projectionMatrix, zonCam.matrixWorldInverse); vuil = true;
  }
  function tekenSchaduw() {
    const bewaard = werpers.map(([m]) => m.material), zichtbaar = scene.children.map(c => c.visible);
    scene.children.forEach(c => { c.visible = false; });
    werpers.forEach(([m, z, g]) => { m.material = z; m.visible = true; if (g) g.visible = !!g.userData.klaar; });
    const t = U.uT.value, rust = U.uRust.value; U.uRust.value = 0; U.uSchaduw.value = null;
    renderer.setRenderTarget(schaduw); renderer.clear(); renderer.render(scene, zonCam);
    U.uRust.value = rust; U.uSchaduw.value = schaduw.depthTexture;
    werpers.forEach(([m], i) => { m.material = bewaard[i]; });
    scene.children.forEach((c, i) => { c.visible = zichtbaar[i]; });
    vuil = false;
  }

  const kijk = { x: 0, y: 0, tx: 0, ty: 0 };
  const volg = e => { const r = host.getBoundingClientRect(); kijk.tx = (e.clientX - r.left) / r.width - 0.5; kijk.ty = (e.clientY - r.top) / r.height - 0.5; };
  host.addEventListener('pointermove', volg);
  // eigen standen voor de lage bovenstukken: 2 = weide (laag bij de bloemen en het gras), 3 = kruin (omhoog in de takken)
  let hoek = 0, scherpStd = null;
  const STAND = {
    2: { oog: [1.6, 1.0, 6.4], zie: [1.0, 1.15, -6], fov: 27, oogSmal: [3.2, 1.15, 5.4], zieSmal: [2.6, -0.55, -2], fovSmal: 50, scherp: 5.6 },
    3: { oog: [-0.5, 3.4, 5.5], zie: [1.2, 9.4, -6], fov: 34, oogSmal: [-0.5, 3.0, 5.5], zieSmal: [0.2, 9.0, -6], fovSmal: 52 },
  };

  function teken(vast) {
    maat(); if (!T) return;
    const t = vast != null ? vast : (performance.now() - t0) / 1000; U.uT.value = t; if (!rustig) U.uMist.value.set(t * 0.062, t * 0.021 + Math.sin(t * 0.13) * 0.10, t, M.mist);
    if (volgKlok && performance.now() > klokNu) { klokNu = performance.now() + 20000; const n = momentVan(); if (n !== naam) moment(n); }
    // na vijf seconden komt de kleur vanzelf, in stippen; dan komen ook de drie bomen
    const au = Math.min(1, Math.max(0, (t - WACHT) / DUUR)); U.uAuto.value = au * au * (3 - 2 * au);
    if (au > 0) { doel = Math.max(doel, U.uAuto.value);
      if (klok < KLOK.length && t > WACHT + KLOK[klok]) { klok++; if (geplant() < VANZELF) plant(groeiers.findIndex(b => b.t < 0), 0); }
      if (au >= 1) U.uAll.value = Math.min(1, U.uAll.value + 0.004); }
    if (U.uN.value >= 9) U.uAll.value = Math.min(1, U.uAll.value + 0.0025);
    if (spring) { U.uCover.value = doel; spring = false; } else U.uCover.value += (doel - U.uCover.value) * 0.02;
    const kv = U.uCover.value;
    // zolang het grijs is hangt er meer nevel en komen de stralen nauwelijks door
    U.uDicht.value = M.dicht * (1.7 - 0.7 * kv); straalM.uniforms.uSterk.value = M.straal * (0.25 + 0.75 * kv);
    for (const b of groeiers) { if (b.t < 0) continue; const a = t - b.t; if (a <= 0) continue;
      const k = rustig ? 1 : Math.min(1, a / GROEI), ks = Math.min(1, k / 0.6);
      b.g.scale.setScalar(Math.max(0.0001, 1 - Math.pow(1 - ks, 3))); b.uG.value = k * 1.02;
      if (k >= 1 && !b.g.userData.klaar) { b.g.userData.klaar = true; vuil = true; } }
    VG.forEach((v, i) => { const zien = kv > 0.22 && !rustig && naam !== 'nacht'; v.m.visible = zien; if (!zien) return;
      const a = t * 0.23 * v.r + v.f, x = (breed ? 1.0 : 0) + Math.sin(a) * (breed ? 8 : 3.5), y = 4.3 + Math.sin(a * 2.3 + i) * 1.1, z = -8.5 + Math.cos(a * 0.8 + i) * 4;
      v.m.position.set(x, y, z); v.m.rotation.y = Math.atan2(cam.position.x - x, cam.position.z - z); const s = 1.0 * Math.min(1, (kv - 0.22) * 4); v.m.scale.set(Math.cos(a) >= 0 ? s : -s, s, s);
      const fr = Math.floor(t * 22 + i * 7) % 30; v.m.material.uniforms.uCel.value.set((fr % 6) / 6, 1 - (Math.floor(fr / 6) + 1) / 5, 1 / 6, 1 / 5); });
    vlinders(t);
    if (vuil) tekenSchaduw();
    // ligt er glas over de onderkant (de pagina), dan schuift het beeld omhoog tot de horizon erboven staat
    if (glas && glas.offsetTop > 0 && host.clientHeight) {
      const op = Math.max(0, (breed ? 0.636 : 0.618) - (glas.offsetTop / host.clientHeight - (breed ? 0.16 : 0.10)));
      cam.setViewOffset(W, H, 0, H * op, W, H);
    } else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    kijk.x += (kijk.tx - kijk.x) * 0.04; kijk.y += (kijk.ty - kijk.y) * 0.04;
    const zw = rustig ? 0 : 1, K = STAND[hoek], ox = breed ? -2.6 : 0;
    // een heel trage rit: een paar stappen het pad op en terug
    const rit = zw * (0.5 - 0.5 * Math.cos(t * 0.085)) * 1.5;
    const oog = K ? (breed ? K.oog : K.oogSmal) : [ox, 1.75, 6.5], zie = K ? (breed ? K.zie : K.zieSmal) : [ox + 1.2, breed ? 4.6 : 1.75 + horY, -16];
    weide.visible = hoek === 2;
    if (scherpStd === null) scherpStd = filmM.uniforms.uFocus.value;
    filmM.uniforms.uFocus.value = (K && K.scherp) || scherpStd;
    cam.position.set(oog[0] + Math.sin(t * 0.11) * (K ? 0.12 : 0.25) * zw + kijk.x * (K ? 0.3 : 0.6), oog[1] + Math.sin(t * 0.17) * (K ? 0.03 : 0.06) * zw, oog[2] - rit * (K ? 0.4 : 1));
    cam.lookAt(zie[0] + kijk.x * (K ? 0.6 : 1.4), zie[1] - kijk.y * (K ? 0.4 : 1.0), zie[2]); cam.updateMatrixWorld(); lucht.position.copy(cam.position);

    renderer.setRenderTarget(T.beeld); renderer.render(scene, cam);
    const su = straalM.uniforms; su.uBeeld.value = T.beeld.texture; su.uInvP.value.copy(cam.projectionMatrixInverse); su.uCamW.value.copy(cam.matrixWorld); su.uOog.value.copy(cam.position);
    doe(straalM, T.straal);
    vervaag(T.beeld.texture, T.zA, T.zB, 1.1);
    helderM.uniforms.uBron.value = T.zB.texture; doe(helderM, T.hA);
    vervaag(T.hA.texture, T.gA, T.gB, 1.4);
    vervaag(T.gB.texture, T.eA, T.eB, 1.6);
    const f = filmM.uniforms; f.uBeeld.value = T.beeld.texture; f.uZacht.value = T.zB.texture; f.uStraal.value = T.straal.texture; f.uGloedA.value = T.gB.texture; f.uGloedB.value = T.eB.texture;
    doe(filmM, null);
  }

  let t0 = performance.now(), aan = false, zicht = true, bezig = 0;
  let doel = 0, klok = 0, spring = false, volgKlok = !opties.moment, klokNu = 0;
  let glas = host.querySelector('.zglas');
  const vanUur = h => { const d = new Date(); d.setHours(Math.floor(h), Math.round(h % 1 * 60), 0, 0); return momentVan(d); };
  function tik(cx, cy) {
    const r = cv.getBoundingClientRect(), v = V3((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1, 0.5).unproject(cam);
    const d = v.sub(cam.position).normalize(); let l = d.y < -0.03 ? (0.3 - cam.position.y) / d.y : 18; l = Math.min(l, 34);
    const p = cam.position.clone().addScaledVector(d, l), n = U.uN.value;
    U.uP.value[n % MAXP].set(p.x, 0, p.z, U.uT.value); U.uN.value = Math.min(n + 1, MAXP);
    doel = Math.max(doel, Math.min(1, (n + 1) / 5)); host.classList.add('getikt');
    let best = -1, d0 = 1e9; groeiers.forEach((b, i) => { if (b.t >= 0) return; const [x, z] = plek(i), q = (x - p.x) ** 2 + (z - p.z) ** 2; if (q < d0) { d0 = q; best = i; } });
    plant(best, 0.8);
    host.dispatchEvent(new CustomEvent('kleur', { detail: { n: n + 1 } })); ga();
  }
  let neer = null;
  cv.addEventListener('pointerdown', e => { neer = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => { if (neer && Math.hypot(e.clientX - neer[0], e.clientY - neer[1]) < 8) tik(e.clientX, e.clientY); neer = null; });
  function opnieuw() {
    t0 = performance.now(); doel = 0; klok = 0; vorigT = 0; U.uN.value = 0; U.uAll.value = 0; U.uAuto.value = 0; U.uCover.value = 0; host.classList.remove('getikt');
    for (const b of groeiers) { b.t = -1; b.g.visible = false; b.g.userData.klaar = false; b.g.scale.setScalar(0.0001); b.uG.value = 0; }
    for (const q of VLI) { q.aan = false; q.g.visible = false; }
    vuil = true; ga();
  }
  function lus() { bezig = 0; if (!aan || !zicht || document.hidden) return; teken(); bezig = requestAnimationFrame(lus); }
  function ga() { if (!bezig && aan && zicht && !document.hidden) bezig = requestAnimationFrame(lus); }
  const maatKijk = new ResizeObserver(() => { if (aan) { teken(); ga(); } }), zichtKijk = new IntersectionObserver(es => { zicht = es[es.length - 1].isIntersecting; ga(); });
  maatKijk.observe(host); zichtKijk.observe(host);
  // dezelfde wereld in een ander vlak, desgewenst vanuit een andere hoek
  function naar(vlak, h = 0) {
    hoek = h; W = 0; if (vlak === host) { ga(); return; }
    maatKijk.unobserve(host); zichtKijk.unobserve(host); host.removeEventListener('pointermove', volg);
    host = vlak; host.prepend(cv); glas = host.querySelector('.zglas'); zicht = true;
    host.addEventListener('pointermove', volg); maatKijk.observe(host); zichtKijk.observe(host); ga();
  }
  const weide = new THREE.Group(); weide.visible = false; scene.add(weide);
  { const bl = [], st = [], gr = [];
    for (let t = 0; t < 64; t++) { const cz = 3.2 - Math.pow(R(), 1.2) * 10, cx = rr(-9, 11), c = kies(BK);
      for (let i = 0; i < 7; i++) { const x = cx + rr(-0.6, 0.6), z = cz + rr(-0.6, 0.6), h = rr(0.35, 0.8), s = rr(0.1, 0.18), y = hoogte(x, z);
        bl.push({ m: zet(x, y + h, z, rr(-0.5, 0.5), s, s, s, rr(-0.55, -0.1)), tint: c, hoog: h });
        st.push({ m: zet(x, y - 0.02, z, R() * 6.28, 0.09, h, 0.09), tint: [0.10, 0.22, 0.03], cel: [0.0, 0, 0.5, 1], hoog: 0 }); } }
    for (let i = 0; i < (klein ? 900 : 1900); i++) { const x = rr(-10, 12), z = rr(-8, 4.2), s = rr(0.18, 0.45);
      gr.push({ m: zet(x, hoogte(x, z) - 0.03, z, R() * 6.28, s * 1.2, s, s), tint: kies(GK), cel: [R() < 0.5 ? 0 : 0.5, 0, 0.5, 1] }); }
    kaarten(grasTex, gr, { door: 0.6, buig: 1, voet: 1, werpt: false, geo: staand, groep: weide });
    kaarten(grasTex, st, { door: 0.3, buig: 1, werpt: false, geo: staand, groep: weide });
    kaarten(bloemTex, bl, { door: 0.35, buig: 0, werpt: false, geo: kop, groep: weide }); }
  document.addEventListener('visibilitychange', ga);
  moment(opties.moment || momentVan());
  return {
    naar, moment(n) { volgKlok = false; moment(n); if (aan) { teken(); ga(); } },
    uur(h) { volgKlok = false; moment(vanUur(h)); }, tik, opnieuw, plant(n = VANZELF) { for (let i = 0; i < n; i++) plant(i, -GROEI - 1); },
    vooruit(sec) { t0 -= sec * 1000; if (sec > 30) spring = true; ga(); }, get dag() { return { moment: naam, uur: M.uur, nacht: naam === 'nacht' ? 1 : 0 }; },
    get groei() { return groeiers.map(b => [b.t, b.g.scale.x, b.x, b.z]); }, get aantal() { return U.uN.value; }, get kleur() { return U.uCover.value; },
    start() { aan = true; ga(); }, stop() { aan = false; },
    teken, get naam() { return naam; }, get info() { return { W, H, bomen: bomen.length, toeven: bladLijst.length, gras: gras.length }; }
  };
}
