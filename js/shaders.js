// Shader patches: one material draws every road surface type with markings
// computed in metres, and buildings get procedural windows.
import * as THREE from 'three';

const ROAD_GLSL = /* glsl */`
uniform sampler2D uImg; uniform vec4 uImgA; uniform sampler2D uNoise;
varying vec4 vRoad; varying vec4 vRoad2; varying vec3 vWPos;
float lineMask(float d, float w){ return 1.0 - smoothstep(w*0.55, w, d); }
float dashMask(float along, float period, float duty){ return step(fract(along/period), duty); }
vec3 roadColor(){
  float lat = vRoad.x; float along = vRoad.y; float hw = vRoad.z; float a = abs(lat);
  float mk = vRoad2.x; float lanes = max(vRoad2.y, 1.0); float surf = vRoad2.z;
  vec2 iuv = vec2(uImgA.x*vWPos.x + uImgA.y, uImgA.z*vWPos.z + uImgA.w);
  vec3 img = texture2D(uImg, iuv).rgb;
  float n = texture2D(uNoise, vWPos.xz*0.23).r;
  float n2 = texture2D(uNoise, vWPos.xz*0.031 + 0.37).r;
  vec3 col; float blend = 0.0;
  if (surf < 1.5) {                      // asphalt
    col = vec3(0.058,0.060,0.066)*(0.72+0.55*n)*(0.82+0.36*n2);
    blend = smoothstep(hw-0.35, hw, a)*0.45;
  } else if (surf < 2.5) {               // concrete slabs
    col = vec3(0.34,0.33,0.31)*(0.8+0.35*n)*(0.82+0.36*n2);
    float j = max(step(fract(along/4.5), 0.012), step(a, 0.03));
    col *= 1.0 - 0.45*j;
    blend = smoothstep(hw-0.3, hw, a)*0.45;
  } else if (surf < 3.5) {               // paving / bricks
    vec2 b = vec2(along/0.45, lat/0.22); if (mod(floor(b.y),2.0) > 0.5) b.x += 0.5;
    float e = min(fract(b.x), fract(b.y));
    col = mix(vec3(0.28,0.15,0.10), vec3(0.36,0.29,0.24), n) * (e < 0.1 ? 0.6 : 1.0);
  } else if (surf < 4.5) {               // laterite road: pale packed centre, red gravel shoulders with pebbles
    float c = smoothstep(hw*0.5, hw*0.9, a), fine = texture2D(uNoise, vWPos.xz*2.7).r, fine2 = texture2D(uNoise, vWPos.xz*0.9 + 0.11).r;
    vec3 pale = vec3(0.56,0.31,0.16)*(0.86+0.22*n)*(0.9+0.2*n2)*(0.93+0.14*fine), red = vec3(0.34,0.085,0.03)*(0.7+0.6*fine2);
    col = mix(pale, red, c); col = mix(col, vec3(0.13,0.055,0.03), step(0.8, fine)*(0.25+0.5*c));
    col *= 1.0 + 0.07*exp(-pow((a - hw*0.36)/0.32, 2.0));
    blend = smoothstep(hw-0.45, hw, a)*0.85 + 0.03;
  } else if (surf < 5.5) {               // gravel / compacted
    col = vec3(0.29,0.24,0.19)*(0.6+0.8*n);
    blend = smoothstep(hw-0.9, hw, a)*0.8 + 0.1;
  } else if (surf < 6.5) {               // sand
    col = vec3(0.58,0.48,0.34)*(0.8+0.3*n); blend = smoothstep(hw-1.0, hw, a)*0.8 + 0.1;
  } else if (surf < 7.5) {               // grass
    col = img*0.85; blend = 0.6;
  } else if (surf < 8.5) {               // wooden planks
    col = vec3(0.22,0.14,0.08)*(0.7+0.5*n)*(step(0.08, fract(along/0.3))*0.4 + 0.6);
  } else if (surf < 9.5) {               // farm track: two ruts, grassy centre
    float r = exp(-pow((a-0.85)/0.33, 2.0));
    col = mix(img, vec3(0.56,0.40,0.29)*(0.8+0.35*n), r*0.92);
  } else if (surf < 10.5) {              // railway ballast + sleepers
    col = vec3(0.20,0.18,0.16)*(0.55+0.9*n);
    if (a < 1.15 && fract(along/0.6) < 0.38) col = vec3(0.12,0.085,0.055)*(0.8+0.3*n);
    blend = smoothstep(hw-0.5, hw, a)*0.7;
  } else {                               // footpath
    col = vec3(0.38,0.35,0.31)*(0.8+0.3*n); blend = smoothstep(hw-0.3, hw, a)*0.4;
  }
  if (surf < 2.5 && mk > 0.5) {          // lane markings
    vec3 W = vec3(0.78,0.78,0.74), Y = vec3(0.72,0.50,0.07);
    float lw = 0.085; float m = 0.0; vec3 mc = W;
    float edge = hw - 0.3;
    if (mk > 1.5) m = max(m, lineMask(abs(a-edge), lw));
    if (mk < 2.5) {
      m = max(m, lineMask(a, lw) * dashMask(along, 9.0, 0.34));
    } else if (mk < 3.5) {
      float y2 = lineMask(abs(a-0.14), lw); if (y2 > m) { m = y2; mc = Y; }
      float n1 = max(1.0, floor(lanes/2.0 + 0.5)); float lw2 = edge / n1;
      for (int k = 1; k < 4; k++) { if (float(k) < n1) m = max(m, lineMask(abs(a - float(k)*lw2), lw) * dashMask(along, 12.0, 0.25)); }
    } else {
      float x = lat + edge; float lw2 = 2.0*edge/lanes;
      for (int k = 1; k < 5; k++) { if (float(k) < lanes) m = max(m, lineMask(abs(x - float(k)*lw2), lw) * dashMask(along, 12.0, 0.25)); }
      if (lat < 0.0 && lineMask(abs(a-edge), lw) > 0.0) mc = Y;
    }
    col = mix(col, mc*(0.82+0.25*n), m*0.92);
  }
  return mix(col, img, clamp(blend, 0.0, 1.0));
}
`;

export function makeRoadMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aRoad; attribute vec4 aRoad2; varying vec4 vRoad; varying vec4 vRoad2; varying vec3 vWPos;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
vRoad = aRoad; vRoad2 = aRoad2; vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + ROAD_GLSL)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = roadColor();');
  };
  m.customProgramCacheKey = () => 'road-v4';
  return m;
}

export const NIGHT = { value: 0 }; // 0 day … 1 night: lights up windows
export function makeBuildingMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.0, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uNight = NIGHT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall; varying vec4 vWall;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWall = aWall;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vWall; uniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * winLit * uNight * 0.9;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float winLit = 0.0;
if (vWall.z > 3.5) {
  // wooden house: horizontal planks, small shuttered windows
  float pl = fract(vWall.y * 4.5);
  diffuseColor.rgb *= 0.86 + 0.14 * smoothstep(0.0, 0.12, pl) * (0.9 + 0.2 * fract(sin(floor(vWall.y * 4.5) * 17.3) * 431.7));
  float c = mod(vWall.x, 3.0), fl = vWall.y;
  float win = step(0.9, c) * step(c, 1.9) * step(0.9, fl) * step(fl, 1.9) * step(fl, vWall.w - 0.4);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.045, 0.03), win * 0.85);
  winLit = win * step(0.6, fract(sin(floor(vWall.x / 3.0) * 12.9898 + vWall.w * 7.0) * 43758.5453));
} else if (vWall.z > 2.5 && vWall.y < 3.0) {
  // shophouse front, ground floor: roll-up shutters, some open onto a lit shop
  float bay = floor(vWall.x / 4.0), bx = mod(vWall.x, 4.0), open = step(0.45, fract(sin(bay * 91.7 + vWall.w * 3.1) * 43758.5453));
  float inBay = step(0.25, bx) * step(bx, 3.75) * step(vWall.y, 2.7);
  vec3 shutter = vec3(0.55, 0.57, 0.58) * (0.85 + 0.15 * step(0.5, fract(vWall.y * 7.0)));
  vec3 shop = mix(vec3(0.09, 0.08, 0.07), vec3(0.35, 0.3, 0.22), step(1.2, vWall.y) * step(vWall.y, 2.2) * step(0.6, fract(bx * 1.7)));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(shutter, shop, open), inBay);
  winLit = inBay * open;
} else if (vWall.z > 0.5) {
  float big = step(1.5, vWall.z);
  float fl = mod(vWall.y, 3.2);
  float c = mod(vWall.x, mix(3.4, 2.7, big));
  float win = step(1.0, fl) * step(fl, 2.35) * step(0.75, c) * step(c, mix(1.9, 2.15, big))
            * step(0.9, vWall.y) * step(vWall.y, vWall.w - 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.05, 0.065), win * 0.88);
  vec2 cell = floor(vec2(vWall.x / mix(3.4, 2.7, big), vWall.y / 3.2));
  winLit = win * step(0.45, fract(sin(dot(cell + floor(vWall.w * 7.0), vec2(12.9898, 78.233))) * 43758.5453));
}`);
  };
  m.customProgramCacheKey = () => 'bldg-v2';
  return m;
}

/* ---------- terrain: satellite drape + near-camera detail splatting + rice-field bunds ---------- */
export function makeTerrainMaterial(map, u) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWT;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWT = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWT; uniform sampler2D uSplat, uGrass, uRice, uSoil, uGravel; uniform vec4 uGrid; uniform vec2 uTexel; uniform float uDetailOn; uniform vec4 uSeason;`)
      .replace('#include <map_fragment>', `
vec4 sat = texture2D(map, vMapUv);
vec3 col = sat.rgb;
float dist = length(vWT - cameraPosition);
// rice season: tint the rice fields (splat green channel) – flooded, green, golden or harvested
if (uSeason.a > 0.0) {
  vec4 sp0 = texture2D(uSplat, vec2((vWT.x - uGrid.x) / uGrid.z, (vWT.z - uGrid.y) / uGrid.w));
  float rw = sp0.g / (sp0.r + sp0.g + sp0.b + sp0.a + 0.001);
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  col = mix(col, uSeason.rgb * (0.7 + 0.9 * lum), rw * uSeason.a);
}
float k = (1.0 - smoothstep(35.0, 280.0, dist)) * uDetailOn;
if (k > 0.002) {
  vec2 suv = vec2((vWT.x - uGrid.x) / uGrid.z, (vWT.z - uGrid.y) / uGrid.w);
  vec4 sp = texture2D(uSplat, suv);
  float ws = sp.r + sp.g + sp.b + sp.a + 0.001;
  vec2 w = vWT.xz;
  float d = (texture2D(uGrass, w / 3.0).r * sp.r + texture2D(uRice, w / 2.4).r * sp.g
           + texture2D(uSoil, w / 4.5).r * sp.b + texture2D(uGravel, w / 2.0).r * sp.a) / ws;
  float d2 = (texture2D(uGrass, w / 11.0).r * (sp.r + sp.g) + texture2D(uSoil, w / 13.0).r * (sp.b + sp.a)) / ws;
  d = mix(d, d2, smoothstep(30.0, 140.0, dist));
  const vec3 LW = vec3(0.3, 0.59, 0.11);
  float lx = dot(texture2D(map, vMapUv + vec2(uTexel.x, 0.0)).rgb - texture2D(map, vMapUv - vec2(uTexel.x, 0.0)).rgb, LW);
  float ly = dot(texture2D(map, vMapUv + vec2(0.0, uTexel.y)).rgb - texture2D(map, vMapUv - vec2(0.0, uTexel.y)).rgb, LW);
  float edge = smoothstep(0.025, 0.07, length(vec2(lx, ly))) * (sp.g / ws);
  col *= mix(1.0, d * 2.0, k * 0.85);
  // dry-season ground: bare soil leans to laterite red-brown, grassy ground to a fresher green
  col *= mix(vec3(1.0), vec3(1.12, 0.95, 0.80), k * sp.b / ws) * mix(vec3(1.0), vec3(0.94, 1.08, 0.86), k * sp.r / ws);
  col = mix(col, vec3(0.24, 0.20, 0.12), edge * k * 0.6);
}
diffuseColor.rgb *= col;`);
  };
  m.customProgramCacheKey = () => 'terrain-v4';
  return m;
}

/* ---------- water: wind waves, clear-to-deep colour, caustics, foam ----------
   Opaque (cheap): the colour is what you would see through the water. The bed (satellite image or sand) is lit by
   moving caustics and fades with the light's path through the water (Beer-Lambert, per colour), into the water's own
   colour. Waves: a sum of directional waves around the wind (lengths from the peak wavelength, height from wind speed),
   plus two scrolling ripple maps; their normal drives the sun glint and the rippled planar reflection.
   Sea (aSea = 1) and rivers / lakes / ponds each have their own colour style. */
export const WATER_STYLES = {
  sea: {
    turquoise: { absorb: [0.6, 0.12, 0.085], body: [0.006, 0.075, 0.13], sand: 0.75, clarity: 1.0, img: 0.25 },
    green: { absorb: [0.55, 0.16, 0.2], body: [0.02, 0.12, 0.1], sand: 0.45, clarity: 0.6, img: 0.35 },
    deep: { absorb: [0.6, 0.2, 0.12], body: [0.008, 0.05, 0.11], sand: 0.3, clarity: 0.45, img: 0.2 },
    image: { absorb: [0.9, 0.7, 0.6], body: [0.03, 0.06, 0.07], sand: 0.0, clarity: 0.5, img: 1.0 }
  },
  inland: {
    muddy: { absorb: [1.1, 1.3, 1.7], body: [0.2, 0.15, 0.085], sand: 0.0, clarity: 0.25, img: 0.4 },
    tonlesap: { absorb: [1.0, 1.05, 1.35], body: [0.17, 0.15, 0.09], sand: 0.0, clarity: 0.3, img: 0.45 },
    clear: { absorb: [0.5, 0.14, 0.12], body: [0.02, 0.09, 0.08], sand: 0.35, clarity: 0.8, img: 0.5 },
    image: { absorb: [0.9, 0.7, 0.6], body: [0.03, 0.06, 0.07], sand: 0.0, clarity: 0.5, img: 1.0 }
  }
};
export function waterStyleUniforms(seaKey, inKey) {
  const a = WATER_STYLES.sea[seaKey] || WATER_STYLES.sea.turquoise, b = WATER_STYLES.inland[inKey] || WATER_STYLES.inland.muddy, v = x => new THREE.Vector3(...x);
  return { uSeaAbs: v(a.absorb), uSeaBody: v(a.body), uSeaP: new THREE.Vector3(a.sand, a.clarity, a.img), uInAbs: v(b.absorb), uInBody: v(b.body), uInP: new THREE.Vector3(b.sand, b.clarity, b.img) };
}
export function makeWaterMaterial(normalMap, u) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0.0, normalMap, normalScale: new THREE.Vector2(0.3, 0.3), side: THREE.DoubleSide, envMapIntensity: 0.35 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWW; varying float vSea; attribute float aSea;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWW = (modelMatrix * vec4(transformed, 1.0)).xyz; vSea = aSea;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWW; varying float vSea; uniform sampler2D uHgt, uImg, uRefl; uniform vec4 uGrid, uImgA; uniform float uTime, uReflOn, uWind, uWaveLen, uWindDir, uCaustics;
uniform mat4 uTexMat; uniform vec3 uSunDir, uSeaAbs, uSeaBody, uSeaP, uInAbs, uInBody, uInP;
float wH = 0.0, wAmp = 1e-4; vec3 wN = vec3(0.0, 1.0, 0.0);
void waterWaves(vec2 p, float lod) {        // sum of directional waves; returns height (wH) and normal (wN)
  float dx = 0.0, dz = 0.0, h = 0.0, amp = 0.0, L = uWaveLen, steep = clamp(0.05 + 0.022 * uWind, 0.05, 0.3);
  for (int i = 0; i < 9; i++) {
    float fi = float(i), a = uWindDir + (fract(sin(fi * 12.9898) * 43758.5453) - 0.5) * 1.8 * (0.35 + fi * 0.08);
    vec2 d = vec2(cos(a), sin(a)); float k = 6.28318 / L, c = sqrt(9.81 / k), A = steep / k / 9.0 * (1.0 + 0.5 * step(fi, 1.5));
    A *= 1.0 - smoothstep(1.0, 3.0, lod / L);  // fade waves shorter than a few pixels (no shimmer far away)
    float ph = k * dot(d, p) - c * k * uTime * 0.6 + fi * 1.7, s = sin(ph), co = cos(ph);
    h += A * s; amp += A; dx += A * k * d.x * co; dz += A * k * d.y * co; L *= 0.72;
  }
  wH = h; wAmp = max(amp, 1e-4); wN = normalize(vec3(-dx, 1.0, -dz));
}
vec2 cHash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float cWeb(vec2 p, float t) {                 // cellular F2 - F1 with drifting cells: thin bright web lines
  vec2 g = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)), h = cHash(g + o);
    vec2 c = o + 0.5 + 0.38 * sin(t * (0.6 + h) + 6.2831 * h) - f; float d = dot(c, c);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return 1.0 - smoothstep(0.0, 0.32, sqrt(d2) - sqrt(d1));
}
float causticsAt(vec2 p, float t) {           // two webs at different scales, rotated, combined: soft natural caustics
  vec2 q = p * 0.42 + vec2(sin(p.y * 0.19 + t * 0.3), cos(p.x * 0.17 - t * 0.25)) * 0.6;
  float a = cWeb(q, t), b = cWeb(mat2(0.8, -0.6, 0.6, 0.8) * q * 1.37 + 7.3, t * 1.13);
  return pow(a * 0.55 + b * 0.45, 1.6) * 1.4;
}`)
      .replace('#include <map_fragment>', `
vec2 suv = vec2((vWW.x - uGrid.x) / uGrid.z, (vWW.z - uGrid.y) / uGrid.w);
float depth = max(0.0, vWW.y - texture2D(uHgt, suv).r);
vec3 vdir = normalize(cameraPosition - vWW);
float lod = length(fwidth(vWW.xz)) * 2.0;
waterWaves(vWW.xz, lod);
// ripples on top of the waves (two scales, opposite drift), stronger with wind
vec3 r1 = texture2D(normalMap, vNormalMapUv * 1.0).xyz * 2.0 - 1.0, r2 = texture2D(normalMap, vNormalMapUv * 0.37 + vec2(0.31, 0.17) - uTime * vec2(0.006, -0.004)).xyz * 2.0 - 1.0;
float rk = (0.12 + 0.05 * uWind) * (1.0 - smoothstep(0.5, 3.0, lod));
vec3 nW = normalize(wN + vec3(r1.x + r2.x, 0.0, r1.y + r2.y) * rk);
nW = normalize(mix(nW, vec3(0.0, 1.0, 0.0), smoothstep(0.6, 0.0, depth) * 0.6));  // calm in the shallows at the shore
vec3 ABS = mix(uInAbs, uSeaAbs, vSea), BODY = mix(uInBody, uSeaBody, vSea), PP = mix(uInP, uSeaP, vSea);
// what lies below: the image (as the bed / water colour of the photo) mixed with pale sand, lit by caustics
vec3 img = texture2D(uImg, vec2(uImgA.x * vWW.x + uImgA.y, uImgA.z * vWW.z + uImgA.w)).rgb;
vec2 refr = nW.xz * min(depth, 3.0) * 0.12;   // refraction wobble of the bed
vec3 bed = mix(img, vec3(0.72, 0.66, 0.5), PP.x);
float sunUp = clamp(uSunDir.y, 0.0, 1.0);
if (uCaustics > 0.5) bed *= 1.0 + causticsAt(vWW.xz + refr * 6.0, uTime) * 0.9 * PP.y * sunUp * exp(-depth * 0.22) * smoothstep(0.02, 0.5, depth);
float path = depth * (1.0 + 1.0 / max(vdir.y, 0.12)) / max(PP.y, 0.05) * 0.6;
vec3 T = exp(-ABS * path);
vec3 col = bed * T + BODY * (1.0 - T);
col = mix(col, img * 0.9, (1.0 - PP.z) * 0.0 + PP.z * 0.25 * (1.0 - T.g));   // keep a hint of the photo's own water tone
// light through the wave crests (subsurface glow) toward the sun
float sss = pow(clamp(dot(vdir, -vec3(uSunDir.x, 0.0, uSunDir.z)) * 0.5 + 0.5, 0.0, 1.0), 3.0) * clamp(wH / wAmp, 0.0, 1.0);
col += BODY * vec3(0.6, 1.6, 1.4) * sss * (0.4 + 0.6 * sunUp) * vSea;
// foam: along the shore, and whitecaps on crests when the wind is strong
vec2 fp = vNormalMapUv * 3.1 + vec2(uTime * 0.02, 0.0);
float fn = texture2D(normalMap, fp).x * texture2D(normalMap, fp * 0.43 + 0.5).y * 1.6;
float shore = (1.0 - smoothstep(0.0, 0.18 + 0.03 * uWind, depth)) * (0.55 + 0.45 * sin(uTime * 1.4 - depth * 25.0 + vWW.x * 0.3));
float caps = smoothstep(0.55, 0.95, wH / wAmp) * smoothstep(4.0, 11.0, uWind);
float foam = clamp((shore + caps) * smoothstep(0.35, 0.7, fn), 0.0, 1.0);
float reflK = 0.0; vec3 reflAdd = vec3(0.0);
float fres = 0.02 + 0.98 * pow(1.0 - clamp(dot(vdir, nW), 0.0, 1.0), 5.0);
if (uReflOn > 0.5) { // planar reflection, distorted by the waves, Fresnel-weighted
  vec4 rc = uTexMat * vec4(vWW, 1.0);
  vec3 refl = texture2D(uRefl, rc.xy / rc.w + nW.xz * 0.06).rgb;
  reflK = clamp(fres * 0.95, 0.0, 0.92) * smoothstep(0.02, 0.25, depth);
  reflAdd = refl * reflK;
}
col = mix(col, vec3(0.92), foam);
diffuseColor.rgb = col * (1.0 - reflK);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.04 + 0.012 * uWind, 0.9, foam);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += reflAdd;');
  };
  m.customProgramCacheKey = () => 'water-v5';
  return m;
}

/* ---------- grass / rice blades with wind ---------- */
export function makeGrassMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
float sway = sin(uTime * 1.9 + ip.x * 0.35 + ip.z * 0.27) * 0.6 + sin(uTime * 3.1 + ip.x * 1.3) * 0.25;
transformed.x += sway * 0.12 * position.y * position.y;
transformed.z += sway * 0.06 * position.y * position.y;`);
    // both sides of a blade lit the same (no black backs): undo the double-side normal flip
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal *= faceDirection;\n#endif');
  };
  m.customProgramCacheKey = () => 'grass-v3';
  return m;
}
