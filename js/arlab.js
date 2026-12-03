// AR Lab: small 3D models for a geography class that you can walk around, turn, move and zoom —
// in the browser (drag, pinch), over the phone camera, or placed in the room with WebXR AR (Android Chrome).
// Models: seasons (Earth around the Sun with its tilted axis), Moon phases, Earth now (day/night, time zones),
// inside the Earth (pull the layers apart), the Solar System.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { t, lang } from './i18n.js?v=123';

const D2R = Math.PI / 180, TILT = 23.44 * D2R, TL = new THREE.TextureLoader();
const tex = f => { const x = TL.load('textures/space/' + f); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
const nm = (en, km) => lang === 'km' && km ? km : t(en);
// day/night globe lit by a point (the Sun) in world space; night side shows city lights
function litMat(day, night, sunW) {
  return new THREE.ShaderMaterial({ uniforms: { day: { value: day }, night: { value: night }, sunW, lit: { value: night ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D day; uniform sampler2D night; uniform vec3 sunW; uniform float lit; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ float d = dot(normalize(vN), normalize(sunW - vW)); float k = smoothstep(-0.08, 0.12, d); vec3 dc = texture2D(day, vUv).rgb * (0.25 + 0.95 * max(d, 0.0));
        vec3 nc = lit > 0.5 ? texture2D(night, vUv).rgb * 1.3 + vec3(0.01, 0.015, 0.03) : texture2D(day, vUv).rgb * 0.06; gl_FragColor = vec4(mix(nc, dc, k), 1.0);
        #include <colorspace_fragment>
      }` });
}
function circle(r, y, col, seg = 128) { const p = []; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; p.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.95 })); }
function label(text, h = 0.05, col = '#fff') { const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 48; g.font = `600 ${fs}px system-ui, "Noto Sans Khmer", sans-serif`;
  const lines = String(text).split('\n'), w = Math.max(...lines.map(l => g.measureText(l).width)) + 40; c.width = Math.ceil(w); c.height = lines.length * fs * 1.25 + 24; g.font = `600 ${fs}px system-ui, "Noto Sans Khmer", sans-serif`;
  g.fillStyle = 'rgba(10,16,28,.72)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 22); g.fill(); g.fillStyle = col; g.textBaseline = 'top'; lines.forEach((l, i) => g.fillText(l, 20, 12 + i * fs * 1.25));
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthWrite: false, transparent: true, sizeAttenuation: false })); s.scale.set(h * 0.75 * c.width / c.height, h * 0.75, 1); s.renderOrder = 5; return s; }
// an Earth with tilted axis, equator, tropics and polar circles (the lines in the classic seasons diagram)
function earth(r, sunW, { lines = true } = {}) {
  const tilt = new THREE.Group(), spin = new THREE.Group(); tilt.add(spin); tilt.rotation.z = -TILT; // the axis leans the same way all year (towards Polaris)
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 48), earthMat(sunW)); body.userData = { isBody: true, id: 'Earth' }; spin.add(body);
  const cl = new THREE.Mesh(new THREE.SphereGeometry(r * 1.008, 96, 48), cloudMat(sunW)); cl.onBeforeRender = () => { cl.rotation.y = UT.value * 0.01; }; spin.add(cl); tilt.add(atmo(r, '#5aa0ff', sunW, 1.1));
  if (lines) { for (const [lat, col] of [[0, '#ffffff'], [23.44, '#ffd84a'], [-23.44, '#ffd84a'], [66.56, '#5fd0ff'], [-66.56, '#5fd0ff']]) tilt.add(circle(r * 1.012 * Math.cos(lat * D2R), r * 1.012 * Math.sin(lat * D2R), col));
    const ax = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.025, r * 0.025, r * 3, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); tilt.add(ax); }
  return { tilt, spin }; }
// ---- realism: animated Sun (granulation, sunspots, limb darkening, flames and corona), Earth with clouds,
// ocean glint and a blue atmosphere, planets with atmospheres and Saturn's rings ----
const UT = { value: 0 };
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }; // light adds up; alpha = brightness, so it also glows over the camera // shared animation time (s)
const N3 = `float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { s += a * n3(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }`;
const faceCam = m => { const q = new THREE.Quaternion(); m.onBeforeRender = (r, s, cam) => { m.parent.getWorldQuaternion(q); m.quaternion.copy(q.invert().multiply(cam.getWorldQuaternion(new THREE.Quaternion()))); }; };
function sun(r) { const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 48), new THREE.ShaderMaterial({ uniforms: { map: { value: tex('2k_sun.jpg') }, t: UT },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; varying vec3 vNv; void main(){ vUv = uv; vP = normalize(position); vNv = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float t; varying vec2 vUv; varying vec3 vP; varying vec3 vNv; ${N3}
      void main(){ float gr = fbm(vP * 38.0 + vec3(0.0, t * 0.15, t * 0.1)), big = fbm(vP * 6.0 + t * 0.02), spot = smoothstep(0.66, 0.74, fbm(vP * 4.0 + 11.0)) * step(abs(vP.y), 0.55);
        float mu = clamp(abs(vNv.z), 0.0, 1.0), limb = 0.42 + 0.58 * pow(mu, 0.55); vec3 c = mix(vec3(1.0, 0.42, 0.05), vec3(1.0, 0.86, 0.45), gr * 0.8 + big * 0.35) + texture2D(map, vUv).rgb * 0.25;
        c *= limb * (1.0 - 0.75 * spot) * 1.35; gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` })); body.userData = { isBody: true, id: 'Sun' }; g.add(body);
  // flames, prominences and the corona: a camera-facing disc around the Sun
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(r * 7, r * 7), new THREE.ShaderMaterial({ uniforms: { t: UT }, transparent: true, depthWrite: false, ...ADD,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float t; varying vec2 vUv; ${N3}
      void main(){ vec2 q = (vUv - 0.5) * 7.0; float d = length(q), a = atan(q.y, q.x); if (d < 0.985) discard; vec3 ca = vec3(cos(a), sin(a), 0.0);
        float n = fbm(ca * 3.0 + vec3(0.0, 0.0, d * 2.5 - t * 0.45)), m = fbm(ca * 9.0 + vec3(t * 0.08, 0.0, d * 5.0 - t * 0.8));
        float flame = smoothstep(0.30 * n + 0.08 * m, 0.0, d - 1.0) ; // ragged burning rim
        float prom = smoothstep(0.62, 0.8, fbm(ca * 2.0 + vec3(0.0, t * 0.03, 7.0))) * smoothstep(0.45 + 0.3 * m, 0.0, d - 1.0) * smoothstep(1.0, 1.05, d); // prominences
        float glow = exp(-(d - 1.0) * 3.2), corona = exp(-(d - 1.0) * 0.9) * (0.35 + 0.65 * pow(fbm(vec3(ca.xy * 14.0, t * 0.05)), 2.0));
        vec3 c = vec3(1.0, 0.5, 0.12) * flame * 1.6 + vec3(1.0, 0.32, 0.12) * prom * 1.4 + vec3(1.0, 0.72, 0.35) * glow * 0.65 + vec3(1.0, 0.92, 0.8) * corona * 0.22;
        c *= smoothstep(3.4, 2.2, d); gl_FragColor = vec4(c, clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0)); }` }));
  fl.renderOrder = 2; faceCam(fl); g.add(fl); return g; }
// atmosphere: thin glowing rim, brighter on the day side
function atmo(r, col, sunW, k = 1) { return new THREE.Mesh(new THREE.SphereGeometry(r * 1.03, 64, 32), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(col) }, sunW, k: { value: k } }, transparent: true, depthWrite: false, ...ADD, side: THREE.FrontSide,
  vertexShader: 'varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform vec3 c; uniform vec3 sunW; uniform float k; varying vec3 vN; varying vec3 vW; void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float f = pow(1.0 - abs(dot(N, V)), 2.6), d = dot(N, normalize(sunW - vW)); vec3 o = c * f * k * (0.15 + 1.1 * smoothstep(-0.3, 0.5, d)); gl_FragColor = vec4(o, clamp(max(o.r, max(o.g, o.b)), 0.0, 1.0)); }' })); }
// Earth: day/night, city lights, ocean glint; clouds and atmosphere on top
function earthMat(sunW) { return new THREE.ShaderMaterial({ uniforms: { day: { value: tex('2k_earth_daymap.jpg') }, night: { value: tex('2k_earth_nightmap.jpg') }, sunW },
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform sampler2D day; uniform sampler2D night; uniform vec3 sunW; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main(){ vec3 N = normalize(vN), L = normalize(sunW - vW), V = normalize(cameraPosition - vW); float d = dot(N, L), k = smoothstep(-0.1, 0.15, d); vec3 tx = texture2D(day, vUv).rgb;
      float water = smoothstep(0.02, 0.12, tx.b - max(tx.r, tx.g) + 0.04) * smoothstep(0.5, 0.2, tx.g); float sp = pow(max(dot(N, normalize(L + V)), 0.0), 60.0) * water;
      vec3 dc = tx * (0.12 + 1.0 * max(d, 0.0)) + vec3(1.0, 0.95, 0.85) * sp * 0.9 * k, nc = texture2D(night, vUv).rgb * 1.4 + vec3(0.005, 0.01, 0.02);
      gl_FragColor = vec4(mix(nc, dc, k), 1.0);
      #include <colorspace_fragment>
    }` }); }
function cloudMat(sunW) { const c = tex('2k_earth_clouds.jpg'); c.colorSpace = THREE.NoColorSpace; return new THREE.ShaderMaterial({ uniforms: { map: { value: c }, sunW }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform sampler2D map; uniform vec3 sunW; varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ float a = texture2D(map, vUv).r; float d = dot(normalize(vN), normalize(sunW - vW)); float l = 0.08 + 0.95 * max(d, 0.0); gl_FragColor = vec4(vec3(l), a * smoothstep(-0.35, 0.1, d) * 0.92); }' }); }
// other planets: lit texture, optional cloud-band drift (gas giants)
function planetMat(f, sunW, drift = 0) { return new THREE.ShaderMaterial({ uniforms: { map: { value: tex(f) }, sunW, t: UT, drift: { value: drift } },
  vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform sampler2D map; uniform vec3 sunW; uniform float t, drift; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main(){ vec2 uv = vUv; uv.x += drift * t * 0.004 * sin(vUv.y * 40.0); float d = dot(normalize(vN), normalize(sunW - vW)); vec3 c = texture2D(map, uv).rgb * (0.04 + 1.05 * smoothstep(-0.12, 0.6, d) * (0.5 + 0.5 * max(d, 0.0)));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }` }); }
function rings(r, sunW) { const g = new THREE.RingGeometry(r * 1.24, r * 2.27, 128, 1), p = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); uv.setXY(i, (v.length() - r * 1.24) / (r * 1.03), 0.5); }
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: tex('2k_saturn_ring_alpha.png') }, sunW }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 sunW; varying vec2 vUv; varying vec3 vW; void main(){ vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * vec3(0.95, 0.88, 0.75) * 1.1, c.a * 0.95); }' }));
  m.rotation.x = -Math.PI / 2; return m; }
// facts for the info cards (NASA fact sheets; moon counts change as new ones are found)
const FACTS = {
  Sun: { km: 'ព្រះអាទិត្យ', icon: '☀️', d: '1,392,700 km', dist: '—', day: '25–35 days (faster at the equator)', year: '230 million years round the galaxy', moons: '8 planets', temp: '5,500 °C surface · 15 million °C core', g: '28', note: 'A star: a huge ball of hot plasma held together by its own gravity, 99.8% of all the mass in the Solar System. Its light takes 8 minutes 20 seconds to reach us.', noteKm: 'ផ្កាយមួយ៖ ដុំប្លាស្មាក្ដៅដ៏ធំ ដែលទំនាញរបស់វាផ្ទាល់ចងភ្ជាប់គ្នា មានម៉ាស់ ៩៩,៨% នៃប្រព័ន្ធព្រះអាទិត្យទាំងមូល។ ពន្លឺរបស់វាចំណាយពេល ៨ នាទី ២០ វិនាទី ដើម្បីមកដល់យើង។' },
  Mercury: { km: 'ពុធ', icon: '⚫', tilt: 0.03, d: '4,879 km', dist: '0.39 AU (58 million km)', day: '176 Earth days (sunrise to sunrise)', year: '88 days', moons: '0', temp: '−180 to 430 °C', g: '0.38', note: 'The smallest planet and the closest to the Sun. With no air to hold heat, days are scorching and nights freezing.', noteKm: 'ភពតូចបំផុត និងជិតព្រះអាទិត្យបំផុត។ ដោយគ្មានខ្យល់រក្សាកម្ដៅ ថ្ងៃក្ដៅខ្លាំង ហើយយប់ត្រជាក់ខ្លាំង។' },
  Venus: { km: 'សុក្រ', icon: '🟡', tilt: 177.4, d: '12,104 km', dist: '0.72 AU (108 million km)', day: '117 Earth days (spins backwards)', year: '225 days', moons: '0', temp: '465 °C', g: '0.90', note: 'The hottest planet: thick carbon-dioxide air traps the heat (a runaway greenhouse effect).', noteKm: 'ភពក្ដៅបំផុត៖ ខ្យល់កាបូនឌីអុកស៊ីតក្រាស់ ស្ទាក់កម្ដៅ (ឥទ្ធិពលផ្ទះកញ្ចក់ខ្លាំងហួសហេតុ)។' },
  Earth: { km: 'ផែនដី', icon: '🌍', tilt: 23.44, d: '12,742 km', dist: '1 AU (150 million km)', day: '24 hours', year: '365.25 days', moons: '1', temp: '15 °C average', g: '1', note: 'The only world we know with liquid water on its surface and with life.', noteKm: 'ពិភពតែមួយគត់ដែលយើងដឹងថា មានទឹករាវលើផ្ទៃ និងមានជីវិត។' },
  Moon: { km: 'ព្រះច័ន្ទ', icon: '🌕', d: '3,475 km', dist: '384,400 km from Earth', day: '29.5 days (always shows us the same face)', year: 'goes round Earth in 27.3 days', moons: '—', temp: '−173 to 127 °C', g: '0.17', note: 'Probably made from debris of a giant impact with the young Earth 4.5 billion years ago. Its pull makes our ocean tides.', noteKm: 'ប្រហែលកកើតពីកម្ទេចនៃការបុកដ៏ធំជាមួយផែនដីវ័យក្មេង ៤,៥ ពាន់លានឆ្នាំមុន។ កម្លាំងទាញរបស់វាបង្កើតជំនោរសមុទ្ររបស់យើង។' },
  Mars: { km: 'អង្គារ', icon: '🔴', tilt: 25.2, d: '6,779 km', dist: '1.52 AU (228 million km)', day: '24 h 37 min', year: '687 days', moons: '2', temp: '−63 °C average', g: '0.38', note: 'Red from rusty iron dust. It has the tallest volcano (Olympus Mons, 22 km) and a canyon as long as the USA is wide.', noteKm: 'ពណ៌ក្រហមដោយធូលីដែកច្រែះ។ មានភ្នំភ្លើងខ្ពស់បំផុត (Olympus Mons ២២ គ.ម) និងជ្រលងវែងប៉ុនទទឹងសហរដ្ឋអាមេរិក។' },
  Jupiter: { km: 'ព្រហស្បតិ៍', icon: '🟠', tilt: 3.1, d: '139,820 km', dist: '5.2 AU (778 million km)', day: '9 h 56 min', year: '11.9 years', moons: '95 known', temp: '−110 °C (cloud tops)', g: '2.5', note: 'The largest planet: 11 Earths across. The Great Red Spot is a storm wider than Earth that has lasted over 350 years.', noteKm: 'ភពធំបំផុត៖ ទទឹង ១១ ដងនៃផែនដី។ ចំណុចក្រហមធំ ជាព្យុះធំជាងផែនដី ដែលមានអាយុជាង ៣៥០ ឆ្នាំ។' },
  Saturn: { km: 'សៅរ៍', icon: '🪐', tilt: 26.7, d: '116,460 km', dist: '9.5 AU (1.4 billion km)', day: '10 h 33 min', year: '29.5 years', moons: '274 known (2025)', temp: '−140 °C', g: '1.07', note: 'Its rings are pieces of ice and rock, 280,000 km wide but mostly only 10 to 100 metres thick.', noteKm: 'កងរង្វង់របស់វាជាដុំទឹកកក និងថ្ម ទទឹង ២៨០០០០ គ.ម តែភាគច្រើនក្រាស់ត្រឹម ១០ ដល់ ១០០ ម៉ែត្រ។' },
  Uranus: { km: 'អ៊ុយរ៉ានុស', icon: '🔵', tilt: 97.8, d: '50,724 km', dist: '19.2 AU (2.9 billion km)', day: '17 h 14 min', year: '84 years', moons: '29 known', temp: '−195 °C', g: '0.89', note: 'It spins lying on its side, so each pole gets about 42 years of sunlight and then 42 years of darkness.', noteKm: 'វាបង្វិលដេកផ្អៀង ដូច្នេះប៉ូលនីមួយៗទទួលពន្លឺព្រះអាទិត្យប្រហែល ៤២ ឆ្នាំ រួចងងឹត ៤២ ឆ្នាំ។' },
  Neptune: { km: 'ណិបទូន', icon: '🔵', tilt: 28.3, d: '49,244 km', dist: '30.1 AU (4.5 billion km)', day: '16 h 6 min', year: '165 years', moons: '16 known', temp: '−200 °C', g: '1.14', note: 'The windiest planet, with winds over 2,000 km/h. It was found by mathematics before anyone saw it (1846).', noteKm: 'ភពដែលមានខ្យល់ខ្លាំងបំផុត លើសពី ២០០០ គ.ម/ម៉ោង។ គេរកឃើញវាតាមការគណនា មុនពេលមនុស្សមើលឃើញ (១៨៤៦)។' },
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLen = (latDeg, decl) => { const x = -Math.tan(latDeg * D2R) * Math.tan(decl); return x <= -1 ? 24 : x >= 1 ? 0 : 2 * Math.acos(x) / D2R / 15; };

export class ARLab {
  constructor(world) {
    this.w = world; const root = this.el = document.createElement('div'); root.id = 'arLab'; root.hidden = true; root.__lab = this;
    root.innerHTML = `<video id="arVideo" playsinline muted autoplay></video><div id="arCanvas"></div><canvas id="arHandC"></canvas><div id="arCard" hidden></div>
      <div class="arTop"><b>🥽 ${t('AR Lab')}</b><div class="arModels">${[['seasons', '🌍☀️', 'Seasons'], ['moon', '🌓', 'Moon phases'], ['earth', '🕒', 'Earth now & time zones'], ['inside', '🌋', 'Inside the Earth'], ['solar', '🪐', 'Solar System'], ['gravity', '🕳️', 'Gravity & time']].map(([k, i, n]) => `<button data-m="${k}" title="${t(n)}">${i} <span>${t(n)}</span></button>`).join('')}</div><button id="arX">✕</button></div>
      <div class="arBottom"><div id="arInfo"></div><div class="arCtl"><button id="arPlay">⏸</button><select id="arSpeed"><option value="0.3">0.3×</option><option value="1" selected>1×</option><option value="4">4×</option><option value="15">15×</option></select>
        <label><input type="checkbox" id="arLabels" checked> ${t('Labels')}</label><button id="arCam">📷 ${t('Camera')}</button><button id="arHand">✋ ${t('Hand control')}</button><button id="arXR" hidden>🥽 ${t('Place in my room (AR)')}</button><button id="arMove" hidden>✥ ${t('Move')}</button></div>
        <div class="arHint" id="arHint">${t('Drag to turn · pinch or wheel to zoom · two fingers (or right-drag) to move')}</div></div>`;
    document.body.appendChild(root);
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.xr.enabled = true; r.outputColorSpace = THREE.SRGBColorSpace; root.querySelector('#arCanvas').appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(50, 1, 0.01, 50); this.cam.position.set(0, 0.55, 1.15);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(1, 1, 1); this.scene.add(dl);
    this.ctl = new OrbitControls(this.cam, r.domElement); this.ctl.enableDamping = true; this.ctl.minDistance = 0.15; this.ctl.maxDistance = 6; this.ctl.screenSpacePanning = true;
    this.stage = new THREE.Group(); this.scene.add(this.stage); this.sunW = { value: new THREE.Vector3() }; this.speed = 1; this.playing = true; this.time = 0;
    this.reticle = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.08, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x00e5ff })); this.reticle.matrixAutoUpdate = false; this.reticle.visible = false; this.scene.add(this.reticle);
    root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => this.load(b.dataset.m));
    // the Milky Way behind the models (not over the camera or in AR); tap a body to inspect it
    this.bgTex = tex('milkyway_pano_2k.jpg'); this.bgTex.mapping = THREE.EquirectangularReflectionMapping; this.scene.background = this.bgTex; this.scene.backgroundIntensity = 0.55;
    this.ray = new THREE.Raycaster(); this.homeD = 1.25; import('./interior.js?v=123').then(M => { this.interiors = M.INTERIORS; });
    { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#00e5ff'; x.lineWidth = 5; x.setLineDash([14, 8]); x.beginPath(); x.arc(64, 64, 56, 0, 7); x.stroke();
      this.hl3 = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); this.hl3.visible = false; this.hl3.renderOrder = 9; this.scene.add(this.hl3); }
    { const cv0 = r.domElement; let dn = null; cv0.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY, performance.now()]; });
      cv0.addEventListener('pointerup', e => { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 9 && performance.now() - dn[2] < 450 && !this.xr) this.pickAt(e.clientX, e.clientY); dn = null; }); }
    root.querySelector('#arX').onclick = () => this.close();
    root.querySelector('#arPlay').onclick = e => { this.playing = !this.playing; e.target.textContent = this.playing ? '⏸' : '▶'; };
    root.querySelector('#arSpeed').onchange = e => { this.speed = +e.target.value; if (this.I) this.I.speed = this.speed; };
    root.querySelector('#arLabels').onchange = e => this.stage.traverse(o => { if (o.isSprite && o.userData.lab) o.visible = e.target.checked; });
    root.querySelector('#arCam').onclick = () => this.camera(!this.stream);
    root.querySelector('#arXR').onclick = () => this.startXR();
    root.querySelector('#arHand').onclick = () => this.hands(!this.hl);
    // iPhone / iPad: stop Safari from zooming or scrolling the page so the fingers reach the 3D view
    for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) root.addEventListener(ev, e => e.preventDefault(), { passive: false });
    // backup for browsers that do not send pointer events to the 3D view: turn and zoom the model with plain touch events
    const cv = r.domElement; cv.addEventListener('pointerdown', () => { this._ptr = true; }); let T0 = null;
    cv.addEventListener('touchstart', e => { T0 = [...e.touches].map(k => [k.clientX, k.clientY]); }, { passive: true });
    root.addEventListener('touchmove', e => { if (!e.target.closest('input,select,#arInfo')) e.preventDefault(); if (this._ptr || this.xr || !T0 || e.target !== cv) return;
      const T = [...e.touches].map(k => [k.clientX, k.clientY]); if (T.length === 1 && T0.length === 1) { this.stage.rotation.y += (T[0][0] - T0[0][0]) * 0.01; this.stage.rotation.x = Math.max(-1.2, Math.min(1.2, this.stage.rotation.x + (T[0][1] - T0[0][1]) * 0.008)); }
      else if (T.length === 2 && T0.length === 2) { const d = Math.hypot(T[0][0] - T[1][0], T[0][1] - T[1][1]), d0 = Math.hypot(T0[0][0] - T0[1][0], T0[0][1] - T0[1][1]); if (d0) this.stage.scale.multiplyScalar(Math.max(0.9, Math.min(1.1, d / d0))); } T0 = T; }, { passive: false });
    root.querySelector('#arMove').onclick = () => { this.placed = false; this.stage.visible = false; };
    if (navigator.xr && navigator.xr.isSessionSupported) navigator.xr.isSessionSupported('immersive-ar').then(ok => { root.querySelector('#arXR').hidden = !ok; }).catch(() => { });
    addEventListener('resize', () => this.resize());
    // gestures while placed in AR (DOM overlay): one finger turns, two fingers pinch to scale
    const pts = new Map(); let pinch = 0;
    root.addEventListener('pointerdown', e => { if (!this.xr || e.target.closest('button,select,label,input')) return; pts.set(e.pointerId, [e.clientX, e.clientY]); });
    root.addEventListener('pointermove', e => { if (!this.xr || !pts.has(e.pointerId)) return; const [x0] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.stage.scale.multiplyScalar(Math.max(0.9, Math.min(1.1, d / pinch))); pinch = d; } else this.stage.rotation.y += (e.clientX - x0) * 0.01; });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; }; root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  }
  resize() { const W = innerWidth, H = innerHeight; if (this.r.xr.isPresenting) return; this.r.setSize(W, H); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); }
  open(model = 'seasons') { this.el.hidden = false; if (this.w) this.w.paused = true; this.resize(); this.load(this.model || model); this.clock = performance.now(); this.r.setAnimationLoop((ts, frame) => this.loop(frame)); }
  close() { this.el.hidden = true; this.r.setAnimationLoop(null); this.hands(false); this.camera(false); if (this.r.xr.getSession()) this.r.xr.getSession().end(); if (this.w) this.w.paused = false; }
  async camera(on, facing = 'environment') { const v = this.el.querySelector('#arVideo');
    if (!on) { if (this.stream) this.stream.getTracks().forEach(k => k.stop()); this.stream = null; v.srcObject = null; this.el.classList.remove('cam', 'mirror'); if (this.hl) this.hands(false); if (!this.xr) this.scene.background = this.bgTex; return; }
    try { this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); v.srcObject = this.stream; await v.play(); this.el.classList.add('cam'); this.el.classList.toggle('mirror', facing === 'user'); this.scene.background = null; }
    catch (e) { this.info(`<b>${t('Camera not available')}</b>: ${String(e.message || e)}`); } }
  async startXR() {
    try { const s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: this.el } });
      this.camera(false); this.r.xr.setReferenceSpaceType('local'); await this.r.xr.setSession(s); this.xr = true; this.placed = false; this.stage.visible = false; this.stage.position.set(0, 0, 0); this.stage.scale.setScalar(0.5);
      this.el.classList.add('xr'); this.el.querySelector('#arMove').hidden = false; this.el.querySelector('#arHint').textContent = t('Point the phone at the floor or a table, then tap to place. One finger turns, two fingers resize.');
      const vs = await s.requestReferenceSpace('viewer'); this.hts = await s.requestHitTestSource({ space: vs });
      this.scene.background = null;
      s.addEventListener('select', e => { if (!this.placed) { if (this.reticle.visible) { this.stage.position.setFromMatrixPosition(this.reticle.matrix); this.anchor = this.stage.position.clone(); this.stage.visible = true; this.placed = true; } return; }
        const pose = e.frame && e.frame.getPose(e.inputSource.targetRaySpace, this.r.xr.getReferenceSpace()); if (pose) { const mx = new THREE.Matrix4().fromArray(pose.transform.matrix); this.pickRay(new THREE.Vector3().setFromMatrixPosition(mx), new THREE.Vector3(0, 0, -1).transformDirection(mx)); } });
      s.addEventListener('end', () => { this.xr = false; this.scene.background = this.stream ? null : this.bgTex; this.hts = null; this.reticle.visible = false; this.stage.visible = true; this.stage.position.set(0, 0, 0); this.stage.scale.setScalar(1); this.el.classList.remove('xr'); this.el.querySelector('#arMove').hidden = true; this.resize(); });
    } catch (e) { this.info(`<b>${t('AR could not start')}</b>: ${String(e.message || e)}`); } }
  // hand control (MediaPipe Hands, runs in the browser): pinch thumb and index finger and move the hand to turn the model;
  // pinch with both hands and pull them apart or together to zoom
  async hands(on) { const b = this.el.querySelector('#arHand'), hc = this.el.querySelector('#arHandC');
    if (!on) { if (this.hl) { try { this.hl.close(); } catch (e) { } } this.hl = null; b.classList.remove('on'); hc.getContext('2d').clearRect(0, 0, hc.width, hc.height); return; }
    b.textContent = '⏳ ' + t('Loading hand tracking…');
    try { const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14', vision = await import(/* webpackIgnore: true */ V + '/vision_bundle.mjs'), fs = await vision.FilesetResolver.forVisionTasks(V + '/wasm');
      this.hl = await vision.HandLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 2 });
      if (!this.stream) await this.camera(true, 'user'); b.classList.add('on'); b.textContent = '✋ ' + t('Hand control'); this.info(`<b>✋ ${t('Hand control')}</b> · ${t('Hold your hand in front of the camera. Pinch thumb and index finger and move to turn the model; pinch with both hands and move them apart or together to zoom.')}`);
    } catch (e) { this.hl = null; b.textContent = '✋ ' + t('Hand control'); this.info(`<b>${t('Hand tracking could not start')}</b>: ${String(e.message || e)}`); } }
  handStep() { const v = this.el.querySelector('#arVideo'), now = performance.now(); if (!this.hl || !v.videoWidth || now - (this._ht || 0) < 60) return; this._ht = now;
    let res; try { res = this.hl.detectForVideo(v, now); } catch (e) { return; }
    const hc = this.el.querySelector('#arHandC'), W = hc.width = innerWidth, H = hc.height = innerHeight, g = hc.getContext('2d'), mir = this.el.classList.contains('mirror');
    // video is shown with object-fit: cover; map image coordinates to the screen the same way
    const sc = Math.max(W / v.videoWidth, H / v.videoHeight), ox = (W - v.videoWidth * sc) / 2, oy = (H - v.videoHeight * sc) / 2, P = p => [ (mir ? 1 - p.x : p.x) * v.videoWidth * sc + ox, p.y * v.videoHeight * sc + oy ];
    const pinches = []; for (const lm of res.landmarks || []) { const size = Math.hypot(lm[0].x - lm[9].x, lm[0].y - lm[9].y) || 1, d = Math.hypot(lm[4].x - lm[8].x, lm[4].y - lm[8].y) / size, on = d < 0.38, [x, y] = P({ x: (lm[4].x + lm[8].x) / 2, y: (lm[4].y + lm[8].y) / 2 });
      g.fillStyle = 'rgba(0,229,255,.8)'; for (const i of [4, 8, 12, 16, 20, 0]) { const [a, b2] = P(lm[i]); g.beginPath(); g.arc(a, b2, 5, 0, 7); g.fill(); }
      g.strokeStyle = on ? '#ffe14d' : 'rgba(255,255,255,.6)'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, on ? 18 : 12, 0, 7); g.stroke(); if (on) pinches.push([x, y]); }
    if (pinches.length === 1) { const [x, y] = pinches[0]; if (this._hp && this._hp.n === 1) { this.stage.rotation.y += (x - this._hp.x) / W * 5; this.stage.rotation.x = Math.max(-1.2, Math.min(1.2, this.stage.rotation.x + (y - this._hp.y) / H * 4)); } this._hp = { n: 1, x, y }; }
    else if (pinches.length === 2) { const d = Math.hypot(pinches[0][0] - pinches[1][0], pinches[0][1] - pinches[1][1]); if (this._hp && this._hp.n === 2) this.stage.scale.multiplyScalar(Math.max(0.92, Math.min(1.08, d / this._hp.d))); this._hp = { n: 2, d }; }
    else this._hp = null; }
  // ---- tap a body: highlight, info card, fly to it, look inside ----
  pickAt(x, y) { const rc = this.r.domElement.getBoundingClientRect(), nd = new THREE.Vector2((x - rc.left) / rc.width * 2 - 1, -(y - rc.top) / rc.height * 2 + 1); this.ray.setFromCamera(nd, this.cam); this.pickHits(); }
  pickRay(o, d) { this.ray.set(o, d); this.pickHits(); }
  pickHits() { const cands = []; this.stage.traverse(o => { if (o.isMesh && o.userData.isBody && o.visible) cands.push(o); }); const h = this.ray.intersectObjects(cands, false)[0];
    if (h) this.select(h.object); }
  select(body) { if (this.inside && this.sel !== body) this.closeInside(); this.sel = body; this.hl3.visible = true; this.showCard(); }
  deselect() { this.closeInside(); this.sel = null; this.follow = null; this.hl3.visible = false; this.el.querySelector('#arCard').hidden = true; }
  bodyR(b) { const s = new THREE.Vector3(); b.getWorldScale(s); return b.geometry.parameters.radius * s.x; }
  showCard() { if (!this.sel) return; const b = this.sel, id = b.userData.id, F = FACTS[id] || {}, c = this.el.querySelector('#arCard'), k = lang === 'km';
    const row = (i, en, v) => v ? `<div><span>${i} ${t(en)}</span><b>${t(v)}</b></div>` : '';
    c.hidden = false; c.innerHTML = `<div class="arCh"><b>${F.icon || ''} ${nm(id, F.km)}</b><button data-a="x">✕</button></div>
      <div class="arFacts">${row('📏', 'Diameter', F.d)}${row('☀️', 'From the Sun', F.dist)}${row('🔄', 'Day (one spin)', F.day)}${row('🗓️', 'Year (one orbit)', F.year)}${row('🌙', 'Moons', F.moons)}${row('🌡️', 'Temperature', F.temp)}${row('⚖️', 'Gravity (Earth = 1)', F.g)}${F.tilt != null ? row('↗️', 'Axis tilt', F.tilt + '°') : ''}</div>
      <p>${k ? F.noteKm || '' : t(F.note || '')}</p>
      <div class="arBtns"><button data-a="go">${this.follow === b ? '⤺ ' + t('Whole view') : '🔍 ' + t('Go closer')}</button>${this.interiors && this.interiors[id] ? `<button data-a="in">${this.inside ? '✖ ' + t('Close the cutaway') : '🔪 ' + t('Look inside')}</button>` : ''}</div>
      ${this.inside ? `<label class="cosSplit">↔ ${t('Pull the layers apart')}<input type="range" id="arSplit2" min="0" max="1" step="0.01" value="${this.inside.split}"></label><div class="insLayers">${this.interiors[id].layers.slice().reverse().map(l => `<div><i style="background:${l.b}"></i><b>${nm(l.en, l.km)}</b> <span>${k ? l.stateKm : l.state}</span></div>`).join('')}</div>` : ''}`;
    c.querySelector('[data-a=x]').onclick = () => this.deselect();
    c.querySelector('[data-a=go]').onclick = () => { if (this.follow === b) this.wholeView(); else this.goCloser(b); this.showCard(); };
    const bi = c.querySelector('[data-a=in]'); if (bi) bi.onclick = async () => { if (this.inside) this.closeInside(); else await this.openInside(b); this.showCard(); };
    const sp = c.querySelector('#arSplit2'); if (sp) sp.oninput = e => this.inside && this.inside.setSplit(+e.target.value); }
  goCloser(b) { this.follow = b; const p = b.getWorldPosition(new THREE.Vector3()), sunP = this.stage.getWorldPosition(new THREE.Vector3()), toCam = this.cam.position.clone().sub(p).normalize(), lit = sunP.sub(p);
    // come in from the sunlit side (a little above), not from the night side
    const dir = b.userData.id === 'Sun' || lit.length() < 1e-6 ? toCam : lit.normalize().multiplyScalar(0.75).add(toCam.multiplyScalar(0.35)).add(new THREE.Vector3(0, 0.3, 0)).normalize();
    this.fly = { t: 0, d0: this.cam.position.distanceTo(this.ctl.target), d1: this.bodyR(b) * 5.5, dir }; }
  wholeView() { this.follow = null; this.fly = { t: 0, d0: this.cam.position.distanceTo(this.ctl.target), d1: this.homeD, home: true }; if (this.xr) { this.stage.scale.setScalar(0.5); if (this.anchor) this.stage.position.copy(this.anchor); } }
  stepFollow() { const b = this.follow;
    if (this.xr) { if (!b || !this.anchor) return; const p = b.getWorldPosition(new THREE.Vector3()), want = 0.07 / Math.max(1e-6, this.bodyR(b)), s = this.stage.scale.x * Math.min(1.06, Math.max(0.94, want)); this.stage.scale.setScalar(Math.min(40, s));
      this.stage.position.add(this.anchor.clone().add(new THREE.Vector3(0, 0.25, 0)).sub(p).multiplyScalar(0.15)); return; }
    const tgt = b ? b.getWorldPosition(new THREE.Vector3()) : this.fly && this.fly.home ? new THREE.Vector3() : null; if (!tgt) return;
    const off = this.cam.position.clone().sub(this.ctl.target); this.ctl.target.lerp(tgt, 0.18);
    if (this.fly) { this.fly.t = Math.min(1, this.fly.t + 0.025); const e = this.fly.t * this.fly.t * (3 - 2 * this.fly.t); if (this.fly.dir) off.normalize().lerp(this.fly.dir, 0.08); off.setLength(this.fly.d0 + (this.fly.d1 - this.fly.d0) * e); if (this.fly.t >= 1) { if (this.fly.home) this.ctl.target.set(0, 0, 0); this.fly = null; } }
    this.cam.position.copy(this.ctl.target).add(off); }
  async openInside(b) { const M = await import('./interior.js?v=123'), def = M.INTERIORS[b.userData.id]; if (!def) return; this.closeInside();
    const par = b.parent, r = b.geometry.parameters.radius, camL = par.worldToLocal(this.cam.position.clone()).sub(b.position).normalize(); if (this.xr) camL.set(0.3, 0.5, 1).normalize();
    const g = new THREE.Group(); g.position.copy(b.position); g.scale.setScalar(r); par.add(g); const id = b.userData.id, mapF = { Sun: '2k_sun.jpg', Earth: '2k_earth_daymap.jpg', Moon: '2k_moon.jpg' }[id] || ({ Mercury: '2k_mercury.jpg', Venus: '2k_venus_atmosphere.jpg', Mars: '2k_mars.jpg', Jupiter: '2k_jupiter.jpg', Saturn: '2k_saturn.jpg', Uranus: '2k_uranus.jpg', Neptune: '2k_neptune.jpg' })[id];
    const I = new M.Interior(def, { E: M.octant(camL), parent: g, surface: U => M.cutMaterial(id === 'Sun' ? new THREE.MeshBasicMaterial({ map: tex(mapF), color: 0xffd9a0 }) : new THREE.MeshStandardMaterial({ map: tex(mapF), roughness: 0.9 }), U) });
    I.setOn(true); I.speed = 1; this.el.appendChild(I.lab); this.inside = I; this.insideG = g; this.hidden = [];
    par.children.forEach(o => { if (o !== g && o.visible && !o.isSprite) { o.visible = false; this.hidden.push(o); } }); // hide the body, clouds, air and rings
    if (par.parent) par.parent.children.forEach(o => { if (o.material && o.material.uniforms && o.material.uniforms.sunW && o !== par && o.isMesh && o.geometry.parameters.radius && o.position.distanceTo(par.position) < 1e-6) { o.visible = false; this.hidden.push(o); } });
    this.wasPlaying = this.playing; this.playing = false; this.el.querySelector('#arPlay').textContent = '▶'; }
  closeInside() { if (!this.inside) return; this.inside.dispose(); this.insideG.parent && this.insideG.parent.remove(this.insideG); for (const o of this.hidden || []) o.visible = true; this.inside = null; this.hidden = [];
    this.playing = this.wasPlaying !== false; this.el.querySelector('#arPlay').textContent = this.playing ? '⏸' : '▶'; }
  info(h) { const x = this.el.querySelector('#arInfo'); x.innerHTML = `<button class="arFold" title="${t('Hide / show the text')}">${x.classList.contains('fold') ? '▴' : '▾'}</button>` + h; x.querySelector('.arFold').onclick = e => { x.classList.toggle('fold'); e.target.textContent = x.classList.contains('fold') ? '▴' : '▾'; }; }
  live(h) { const x = this.el.querySelector('#arLive'), n = performance.now(); if (x && n - (this._lv || 0) > 250) { this._lv = n; x.innerHTML = h; } }
  clear() { this.deselect(); if (this.I) { this.I.dispose(); this.I = null; } this.stage.traverse(o => { if (o.geometry) o.geometry.dispose(); }); this.stage.clear(); this.upd = null; }
  async load(m) { this.clear(); this.model = m; this.stage.rotation.set(0, 0, 0); if (!this.xr) { this.stage.scale.setScalar(1); const d = { gravity: (this.gview || 'gps') === 'gps' ? 1.9 : 1.4, solar: 1.4 }[m] || 1.25; this.homeD = d; this.cam.position.set(0, 0.5, 1).normalize().multiplyScalar(d); this.ctl.target.set(0, 0, 0); } this.el.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b.dataset.m === m)); this.time = 0;
    const S = this.stage, sunW = this.sunW, L = (s, en, km, h, col) => { const l = label(nm(en, km), h, col); l.userData.lab = true; l.visible = this.el.querySelector('#arLabels').checked; s.add(l); return l; };
    if (m === 'seasons') { // four Earths at the solstices and equinoxes, and one that travels through the year
      const sn = sun(0.09); S.add(sn); sunW.value.set(0, 0, 0); const R = 0.42; S.add(circle(R, 0, '#ffffff'));
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, ar = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.035, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); ar.position.set(R * Math.cos(a), 0, -R * Math.sin(a)); ar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(a), 0, -Math.cos(a))); S.add(ar); } // Earth goes anticlockwise seen from the north
      const names = [['21 December · December solstice\nCambodia: cool dry season, shortest day', '២១ ធ្នូ · អយនកាលខែធ្នូ\nកម្ពុជា៖ រដូវប្រាំងត្រជាក់ ថ្ងៃខ្លីបំផុត'], ['20 March · March equinox\nday = night everywhere', '២០ មីនា · វិសុវកាលខែមីនា\nថ្ងៃ = យប់ គ្រប់ទីកន្លែង'], ['21 June · June solstice\nSun overhead at 23.4°N', '២១ មិថុនា · អយនកាលខែមិថុនា\nព្រះអាទិត្យត្រង់ក្បាលនៅ ២៣,៤°ជ'], ['23 September · September equinox\nday = night everywhere', '២៣ កញ្ញា · វិសុវកាលខែកញ្ញា\nថ្ងៃ = យប់ គ្រប់ទីកន្លែង']];
      this.es = []; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, E = earth(0.055, sunW); E.tilt.position.set(R * Math.cos(a), 0, -R * Math.sin(a)); S.add(E.tilt); this.es.push(E); const l = L(S, ...names[k], 0.05); l.position.copy(E.tilt.position).multiplyScalar(1.05).add(new THREE.Vector3(0, 0.15, 0)); }
      const E = this.mover = earth(0.07, sunW); S.add(E.tilt); E.tilt.visible = false; this.moverLab = null;
      this.upd = dt => { const yr = this.time / 30 % 1, dayN = Math.floor(yr * 365), a = (dayN - 0) / 365.25 * 2 * Math.PI; // day 0 = 21 Dec
        for (const e of this.es) e.spin.rotation.y += dt * 0.8; E.tilt.visible = this.travel; if (this.travel) { E.tilt.position.set(R * Math.cos(a), 0, -R * Math.sin(a)); E.spin.rotation.y += dt * 2.5; }
        const d = new Date(Date.UTC(2026, 11, 21) + dayN * 864e5), N = (355 + dayN) % 365, decl = TILT * Math.sin(2 * Math.PI * (N - 80) / 365);
        this.live(this.travel ? `<b>${d.getUTCDate()} ${t(MONTHS[d.getUTCMonth()])}</b> · ${t('Sun overhead at')} ${(Math.abs(decl) / D2R).toFixed(1)}°${decl >= 0 ? 'N' : 'S'} · ${t('day length in Phnom Penh')} ${dayLen(11.56, decl).toFixed(1)} h` : ''); };
      this.info(`<b>${t('Seasons')}</b> · ${t('The axis always leans 23.4° the same way, so in June the north leans towards the Sun and in December away from it.')}<br><label><input type="checkbox" id="arTravel"> ${t('Travel through the year')}</label> <span id="arLive"></span>`);
      this.el.querySelector('#arTravel').onchange = e => { this.travel = e.target.checked; this.time = 0; };
    }
    if (m === 'moon') { const E = earth(0.1, sunW, { lines: false }); S.add(E.tilt); E.tilt.rotation.z = 0; sunW.value.set(30, 0, 0); // sunlight from the right
      const sn = sun(0.04); sn.position.set(0.85, 0, 0); S.add(sn); L(S, 'Sunlight →', 'ពន្លឺព្រះអាទិត្យ →', 0.04, '#ffe9a8').position.set(0.62, 0.12, 0);
      const R = 0.38, mo = new THREE.Mesh(new THREE.SphereGeometry(0.03, 48, 24), planetMat('2k_moon.jpg', sunW)); mo.userData = { isBody: true, id: 'Moon' }; S.add(mo); S.add(circle(R, 0, '#8fa8c8'));
      const PH = [['New Moon', 'ព្រះច័ន្ទថ្មី (ងងឹត)'], ['Waxing crescent', 'កើតចន្ទ្រកាល'], ['First quarter', 'កើត ៨ កើត'], ['Waxing gibbous', 'កើតជិតពេញ'], ['Full Moon', 'ព្រះច័ន្ទពេញបូណ៌មី'], ['Waning gibbous', 'រនោចបន្ទាប់ពីពេញ'], ['Last quarter', '៨ រោច'], ['Waning crescent', 'រោចចន្ទ្រកាល']];
      const syn = 29.530589, ref = Date.UTC(2000, 0, 6, 18, 14), age0 = ((Date.now() - ref) / 864e5) % syn; // today's real phase to start
      this.upd = dt => { const age = (age0 + this.time * 1.5) % syn, a = age / syn * 2 * Math.PI; mo.position.set(R * Math.cos(a), 0, -R * Math.sin(a)); mo.rotation.y = a + Math.PI; E.spin.rotation.y += dt * 1.2;
        const k = Math.round(age / syn * 8) % 8, ill = (1 - Math.cos(a)) / 2;
        this.live(`<b>${nm(...PH[k])}</b> · ${t('lit')} ${Math.round(ill * 100)}% · ${t('Moon age')} ${age.toFixed(1)} ${t('days')}`); };
      this.info(`<b>${t('Moon phases')}</b> · <span id="arLive"></span><br>${t('The Sun always lights half of the Moon; the phase is how much of the lit half we see from Earth. 29.5 days from new Moon to new Moon; it starts at today’s real phase.')}`);
      // the Moon as seen from Earth at eight places on its orbit
      PH.forEach(([en, km], k) => { if (k % 2) return; const a = k / 8 * 2 * Math.PI, l = L(S, en, km, 0.035, '#cfe3ff'); l.position.set((R + 0.13) * Math.cos(a), 0.05, -(R + 0.13) * Math.sin(a)); });
    }
    if (m === 'earth') { const E = earth(0.25, sunW, { lines: true }); S.add(E.tilt); E.tilt.rotation.z = 0; const TZ = await import('./timezones.js?v=123');
      const cv = await TZ.tzCanvas(2048, { alpha: 0.28 }), ov = new THREE.Mesh(new THREE.SphereGeometry(0.2515, 96, 48), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); ov.material.map.colorSpace = THREE.SRGBColorSpace; E.spin.add(ov);
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.04, 10), new THREE.MeshBasicMaterial({ color: 0xff3355 })); const ll = (la, lo, r) => new THREE.Vector3(r * Math.cos(la * D2R) * Math.cos(lo * D2R), r * Math.sin(la * D2R), -r * Math.cos(la * D2R) * Math.sin(lo * D2R));
      pin.position.copy(ll(12.5, 105, 0.27)); pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), pin.position.clone().normalize().negate()); E.spin.add(pin);
      // three's sphere texture puts lon 0 at +x and 90°E at -z, the same frame as ll()
      this.upd = dt => { const now = Date.now() + this.time * 3600e3, d = now / 864e5 + 2440587.5 - 2451545, g = (357.529 + 0.98560028 * d) * D2R, q = 280.459 + 0.98564736 * d, Lm = (q + 1.915 * Math.sin(g)) * D2R, e = 23.439 * D2R;
        const dec = Math.asin(Math.sin(e) * Math.sin(Lm)), ra = Math.atan2(Math.cos(e) * Math.sin(Lm), Math.cos(Lm)), gmst = ((280.46061837 + 360.98564736629 * d) % 360) * D2R, sl = (ra - gmst) / D2R; // sub-solar longitude
        sunW.value.copy(ll(dec / D2R, sl, 50)); const ph = new Date(now + 7 * 36e5);
        this.live(`${t('Phnom Penh')} <b>${String(ph.getUTCHours()).padStart(2, '0')}:${String(ph.getUTCMinutes()).padStart(2, '0')}</b> (UTC+7) · UTC ${new Date(now).toISOString().slice(11, 16)} · ${new Date(now + 7 * 36e5).toISOString().slice(0, 10)}`); };
      this.info(`<b>${t('Earth now & time zones')}</b> · <span id="arLive"></span> · ${t('time runs 1 hour per second (pause for now)')}<br>${t('Coloured bands are time zones; the yellow outline is UTC+7 (Cambodia). Day and night follow the real Sun.')}`);
    }
    if (m === 'inside') { const M = await import('./interior.js?v=123'); const g = new THREE.Group(); g.scale.setScalar(0.3); g.position.y = 0.05; S.add(g); sunW.value.set(5, 3, 5);
      const E = M.octant(new THREE.Vector3(0.3, 0.6, 1)); this.I = new M.Interior(M.INTERIORS.Earth, { E, parent: g, surface: U => M.cutMaterial(new THREE.MeshStandardMaterial({ map: tex('2k_earth_daymap.jpg'), roughness: 0.9 }), U) }); this.I.setOn(true); this.I.lab.hidden = true; this.I.speed = this.speed;
      this.info(`<b>${t('Inside the Earth')}</b> · ${t('Pull the layers apart')} <input type="range" id="arSplit" min="0" max="1" step="0.01" value="0" style="width:160px"><br>${t('Crust, mantle, liquid outer core, solid inner core at their true depths (PREM).')}`);
      this.el.querySelector('#arSplit').oninput = e => this.I.setSplit(+e.target.value);
      for (const ly of M.INTERIORS.Earth.layers) if (ly.r1 - ly.r0 > 0.1) { const l = L(g, ly.en, ly.km, 0.12); const mid = (ly.r0 + ly.r1) / 2; l.position.set(-1.35, mid * 1.2 - 0.2, 0); }
      this.upd = dt => { this.I.anim(dt); }; }
    if (m === 'gravity') { // gravity bends space and slows time: GPS clocks, the rubber-sheet picture, light passing the Sun
      const v = this.gview || 'gps', g = new THREE.Group(); S.add(g); const lineMat = new THREE.LineBasicMaterial({ color: 0x9fc8ff, transparent: true, opacity: 0.55 });
      const poly = pts => new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat);
      const tabs = `<div class="arTabs">${[['gps', '🛰️ GPS clocks'], ['sheet', '🕳️ Rubber sheet'], ['light', '✨ Light past the Sun']].map(([k, n]) => `<button data-gv="${k}" class="${v === k ? 'on' : ''}">${t(n)}</button>`).join('')}</div>`;
      if (v === 'gps') { const Re = 0.12; sunW.value.set(40, 10, 30); const E = earth(Re, sunW, { lines: false }); E.tilt.rotation.z = 0; g.add(E.tilt);
        // space around the Earth drawn as a 3D grid pulled in towards it (strongly exaggerated)
        const N = 7, A = 0.75, warp = p => { const r = p.length(); if (r < 1e-6) return p.clone(); return p.clone().multiplyScalar(Math.max(0.02, r - 0.028 / (r + 0.03)) / r); };
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const ax of [0, 1, 2]) { const pts = []; for (let k = 0; k <= 60; k++) { const u = -A + 2 * A * k / 60, a = -A + 2 * A * i / (N - 1), b = -A + 2 * A * j / (N - 1);
          pts.push(warp(ax === 0 ? new THREE.Vector3(u, a, b) : ax === 1 ? new THREE.Vector3(a, u, b) : new THREE.Vector3(a, b, u))); } g.add(poly(pts)); }
        // true-scale orbits: ISS 420 km, GPS 20,200 km (26,560 km from the centre = 4.17 Earth radii)
        const orb = (R, inc, col) => { const o = new THREE.Group(); o.rotation.x = inc; const c = circle(R, 0, col); o.add(c); const s = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 8), new THREE.MeshBasicMaterial({ color: col })); o.add(s); g.add(o); return { o, s, R }; };
        const iss = orb(Re * 6791 / 6371, 51.6 * D2R, '#ffffff'), gps = orb(Re * 26560 / 6371, 55 * D2R, '#ffd84a'); L(iss.s, 'ISS', 'ISS', 0.03).position.y = 0.03; L(gps.s, 'GPS satellite', 'ផ្កាយរណប GPS', 0.035, '#ffe9a8').position.y = 0.04;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.98, 1, 48), new THREE.MeshBasicMaterial({ color: 0xff4466, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); const pp = new THREE.Vector3(Math.cos(12.5 * D2R) * Math.cos(105 * D2R), Math.sin(12.5 * D2R), -Math.cos(12.5 * D2R) * Math.sin(105 * D2R));
        ring.position.copy(pp).multiplyScalar(Re * 1.003); ring.lookAt(pp.clone().multiplyScalar(2)); E.spin.add(ring); this.corr = this.corr ?? false;
        this.upd = dt => { const days = this.time / 8; E.spin.rotation.y = days * 2 * Math.PI; iss.s.position.set(iss.R * Math.cos(days * 15.5 * 2 * Math.PI), 0, -iss.R * Math.sin(days * 15.5 * 2 * Math.PI)); gps.s.position.set(gps.R * Math.cos(days * 2.006 * 2 * Math.PI), 0, -gps.R * Math.sin(days * 2.006 * 2 * Math.PI));
          const dt_us = this.corr ? 0 : 38.6 * days, err = 299792.458 * dt_us * 1e-6; ring.scale.setScalar(Math.max(1e-4, Math.min(0.08, err / 6371 * Re * 40)));
          this.live(`<div class="arClocks"><div>⏱️ ${t('Clock on the ground')}<b>${t('day')} ${days.toFixed(2)}</b></div><div>🛰️ ${t('Clock on a GPS satellite')}<b>${this.corr ? '±0' : '+' + dt_us.toFixed(1)} µs</b></div><div>📍 ${t('Position error')}<b>${err < 1 ? Math.round(err * 1000) + ' m' : err.toFixed(1) + ' km'}</b></div></div>`); };
        this.info(`${tabs}<b>${t('Gravity slows time')}</b> · ${t('Up at 20,200 km gravity is weaker, so GPS clocks run 45.7 µs a day faster; their speed (3.9 km/s) slows them 7.2 µs. Net: +38.6 µs a day. Radio signals travel 300 m per µs, so without a correction GPS would be wrong by about 11 km after one day.')}
          <br><label><input type="checkbox" id="arCorr" ${this.corr ? 'checked' : ''}> ${t('Relativity correction (as in real GPS: satellite clocks are set to tick slightly slower before launch)')}</label><div id="arLive"></div><span class="arNote">${t('Grid: space drawn pulled in towards the Earth, hugely exaggerated. Red ring: size of the GPS error near Phnom Penh (×40).')}</span>`);
        this.el.querySelector('#arCorr').onchange = e => { this.corr = e.target.checked; this.time = 0; }; }
      if (v === 'sheet') { const ER = 0.09, y0 = -0.02, k = 0.03, a = 0.12, h = r => y0 - k / Math.sqrt(r * r + a * a) + k / Math.sqrt(0.8 * 0.8 + a * a);
        const sheetMat = new THREE.LineBasicMaterial({ color: 0x7fb4ff, transparent: true, opacity: 0.7 }); for (let i = -10; i <= 10; i++) for (const ax of [0, 1]) { const pts = []; for (let k2 = 0; k2 <= 80; k2++) { const u = -0.8 + 1.6 * k2 / 80, c = i * 0.08, x = ax ? c : u, z = ax ? u : c; pts.push(new THREE.Vector3(x, h(Math.hypot(x, z)), z)); } g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), sheetMat)); }
        sunW.value.set(10, 10, 10); const E = earth(ER, sunW, { lines: false }); E.tilt.rotation.z = 0; E.tilt.position.y = h(0) + ER; g.add(E.tilt);
        const mo = new THREE.Mesh(new THREE.SphereGeometry(0.028, 32, 16), litMat(tex('2k_moon.jpg'), null, sunW)); g.add(mo); const R = 0.42;
        this.upd = dt => { E.spin.rotation.y += dt * 0.5; const an = this.time * 0.5; mo.position.set(R * Math.cos(an), h(R) + 0.028, -R * Math.sin(an)); };
        this.info(`${tabs}<b>${t('The rubber-sheet picture')}</b> · ${t('Mass curves spacetime and the Moon follows the curve, like a marble rolling round a bowl.')}<br><span class="arNote">⚠️ ${t('Only an analogy: it uses gravity (a ball rolling down) to explain gravity, and real spacetime also curves in time. The measurable part is the clocks (GPS clocks).')}</span>`); }
      if (v === 'light') { sunW.value.set(0, 0, 0); const sn = sun(0.1); g.add(sn); sunW.value.set(0, 0, 0);
        const star = new THREE.Vector3(0.62, 0.13, 0), mid = new THREE.Vector3(0, 0.13, 0), eye = new THREE.Vector3(-0.62, 0.13 - 0.62 * 0.2, 0); // the light grazes the Sun and turns towards it
        const E = earth(0.05, { value: new THREE.Vector3(0, 0, 0) }, { lines: false }); E.tilt.position.copy(eye); E.tilt.rotation.z = 0; g.add(E.tilt);
        const curve = new THREE.QuadraticBezierCurve3(star, mid, eye), path = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(80)), new THREE.LineBasicMaterial({ color: 0xffe9a8 })); g.add(path);
        const dirIn = mid.clone().sub(eye).normalize(), seen = eye.clone().addScaledVector(dirIn, (star.x - eye.x) / dirIn.x); // looking back along the arriving light const dash = new THREE.Line(new THREE.BufferGeometry().setFromPoints([eye, seen]), new THREE.LineDashedMaterial({ color: 0x9fc8ff, dashSize: 0.03, gapSize: 0.02 })); dash.computeLineDistances(); g.add(dash);
        const dot = (p, col, r = 0.015) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8), new THREE.MeshBasicMaterial({ color: col })); s.position.copy(p); g.add(s); return s; };
        dot(star, 0xffffff); const ghost = dot(seen, 0x9fc8ff, 0.013); const ph = dot(star, 0xfff2b0, 0.01);
        L(g, 'Real position of the star', 'ទីតាំងពិតរបស់ផ្កាយ', 0.035).position.copy(star).add(new THREE.Vector3(0, 0.07, 0)); L(g, 'Where we see it', 'កន្លែងដែលយើងឃើញ', 0.035, '#bfe0ff').position.copy(ghost.position).add(new THREE.Vector3(0, 0.07, 0)); L(g, 'Earth', 'ផែនដី', 0.03).position.copy(eye).add(new THREE.Vector3(0, 0.08, 0));
        this.upd = dt => { const u = (this.time * 0.25) % 1; ph.position.copy(curve.getPoint(u)); };
        this.info(`${tabs}<b>${t('Light bends round the Sun')}</b> · ${t('Starlight passing the edge of the Sun is bent by 1.75 arcseconds (here exaggerated about 100,000 times), so the star seems shifted. Measured in the solar eclipse of 1919, it was the first proof of Einstein’s general relativity.')}`); }
      this.el.querySelectorAll('[data-gv]').forEach(b => b.onclick = () => { this.gview = b.dataset.gv; this.load('gravity'); });
    }
    if (m === 'solar') { const sn = sun(0.07); S.add(sn); sunW.value.set(0, 0, 0); L(sn, 'Sun', 'ព្រះអាទិត្យ', 0.035, '#ffe9a8').position.y = 0.13;
      const P = [['Mercury', 0.39, 0.24, 0.012, '2k_mercury.jpg'], ['Venus', 0.72, 0.62, 0.02, '2k_venus_atmosphere.jpg', 0, '#ffe2a8'], ['Earth', 1, 1, 0.021], ['Mars', 1.52, 1.88, 0.015, '2k_mars.jpg', 0, '#ff9b6a'], ['Jupiter', 5.2, 11.86, 0.045, '2k_jupiter.jpg', 1, '#e8d2b0'], ['Saturn', 9.54, 29.46, 0.038, '2k_saturn.jpg', 0.7, '#f0e0b8'], ['Uranus', 19.2, 84, 0.028, '2k_uranus.jpg', 0, '#9fe6ef'], ['Neptune', 30.1, 164.8, 0.027, '2k_neptune.jpg', 0, '#6f9cff']];
      this.pl = P.map(([id, au, yr, r, f, drift, ac], i) => { const R = 0.1 + Math.sqrt(au) * 0.085, piv = new THREE.Group(); S.add(piv); S.add(circle(R, 0, '#4b5b74'));
        let body; if (id === 'Earth') { const E = earth(r, sunW, { lines: false }); piv.add(E.tilt); body = E.spin.children[0]; this.eSpin = E.spin;
          const mp = new THREE.Group(); piv.add(mp); const mo = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 32, 16), planetMat('2k_moon.jpg', sunW)); mo.position.x = 0.045; mo.userData = { isBody: true, id: 'Moon' }; mp.add(mo); this.moonPiv = mp; }
        else { body = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 32), planetMat(f, sunW, drift || 0)); body.userData = { isBody: true, id }; const tl = new THREE.Group(); tl.rotation.z = -(FACTS[id].tilt || 0) * D2R; tl.add(body); piv.add(tl);
          if (ac) tl.add(atmo(r, ac, sunW, id === 'Venus' ? 1.3 : 0.8)); if (id === 'Saturn') tl.add(rings(r, sunW)); }
        L(piv, id, FACTS[id].km, 0.03).position.y = r + 0.035; return { piv, body, R, yr, a: i * 0.9 + 0.4 }; });
      this.upd = dt => { for (const p of this.pl) { p.a += dt * 0.6 / p.yr; p.piv.position.set(p.R * Math.cos(p.a), 0, -p.R * Math.sin(p.a)); p.body.rotation.y += dt * (p.body.userData.id === 'Venus' ? -0.2 : 1.2); }
        if (this.moonPiv) this.moonPiv.rotation.y += dt * 6; sn.children[0].rotation.y += dt * 0.05; };
      this.info(`<b>${t('Solar System')}</b> · ${t('Tap a planet, the Sun or the Moon to see its facts, fly to it and look inside.')}<br><span class="arNote">${t('Distances are squeezed (square root) and planets enlarged so all fit on a table; speeds are true to each other: Earth goes round once while Neptune moves only 2°.')}</span>`); }
  }
  loop(frame) {
    const now = performance.now(), dt = Math.min(0.1, (now - this.clock) / 1000) * (this.playing ? this.speed : 0); this.clock = now; this.time += dt;
    UT.value += Math.min(0.1, (now - (this._ut || now)) / 1000); this._ut = now; if (this.upd) this.upd(dt); if (this.hl) this.handStep(); this.stepFollow();
    if (this.sel) { const p = this.sel.getWorldPosition(new THREE.Vector3()); this.hl3.position.copy(p); this.hl3.scale.setScalar(this.bodyR(this.sel) * 2.9); this.hl3.visible = !this.inside; }
    if (this.inside) { this.inside.anim(Math.min(0.1, (now - (this._it || now)) / 1000)); this._it = now; if (!this.xr) this.inside.labels(this.cam, this.r.domElement, (en, km) => nm(en, km)); }
    if (frame && this.hts && !this.placed) { const rs = this.r.xr.getReferenceSpace(), hits = frame.getHitTestResults(this.hts); if (hits.length) { this.reticle.visible = true; this.reticle.matrix.fromArray(hits[0].getPose(rs).transform.matrix); } else this.reticle.visible = false; }
    else this.reticle.visible = false;
    if (!this.r.xr.isPresenting) this.ctl.update(); this.r.render(this.scene, this.cam);
  }
}
