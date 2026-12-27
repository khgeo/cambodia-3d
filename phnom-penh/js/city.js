// 33,000 mapped footprints raised into shophouses, villas, condos and towers. Windows, balconies, shutters and
// shop fronts are drawn in the shader; round the viewer real balconies, awnings, Khmer signs, tanks and wires are added.
import * as THREE from 'three';
import { U, dec, Grid, NOISE, hash, rng, clamp, Builder, rgb, shade, mix3, area, pause, PHONE, inRing } from './core.js?v=4';
const WALL = [0xe9dcc0, 0xf0e8d6, 0xe3cfa2, 0xd8d3c8, 0xefe3c8, 0xd9c79d, 0xe8e5de, 0xcfd3cd, 0xe5c9a8, 0xd3dcdb, 0xf2ecdf, 0xc9beaa, 0xe6d3bd, 0xbfcfc4].map(rgb);
const ROOF = [0x8c4a36, 0x9b5a41, 0x7a4636, 0x54728f, 0x5b7f6d, 0x9b9b95, 0xb3aea2, 0x80786c, 0x6d8ea6, 0xa39a88].map(rgb);
const TOWER = [0x9fb4c2, 0xb9c4c7, 0xcfcabd, 0xddd7ca, 0xa9b8b2, 0xe5e1d6].map(rgb);
const AWN = [0x2f6fb0, 0xb63a2e, 0x2f8a4a, 0xd09c1c, 0x3a9bb5, 0xddddd6].map(rgb);
export const FACADE = `
  float st = vF.z; vec2 fr = fract(vF.xy), ce = floor(vF.xy); float fw = max(fwidth(vF.x), fwidth(vF.y)), aa = clamp(fw, .004, .5), lod = 1. - smoothstep(.22, .8, fw), sd = vF.w;
  float r1 = h21(ce + sd * 91.7), r2 = h21(ce.yx + sd * 37.1 + 4.), glow = 0.; vec3 gcol = mix(vec3(1., .74, .42), vec3(.82, .92, 1.), step(.62, r2)); vec3 wall = diffuseColor.rgb;
  float grime = fbm(vW.xz * .13 + vec2(vW.y * .11, vW.y * .23)); wall *= .84 + .3 * grime;
  if (st > -.5) {
    wall *= 1. - .22 * smoothstep(.55, .8, vn(vec2(vF.x * 7. + sd * 50., vF.y * .35)));
    vec3 c = wall; float win = 0.;
    if (st < .5) { // shophouse
      if (ce.y >= 1.) { float rec = band(.05, .95, fr.x, aa) * band(.0, .84, fr.y, aa); vec3 in_ = wall * mix(.62, .3, smoothstep(.2, .84, fr.y)); float wx = band(.14, .46, fr.x, aa) + band(.56, .86, fr.x, aa); win = wx * band(.05, .68, fr.y, aa) * rec; in_ = mix(in_, vec3(.045, .06, .07), win);
        float bar = mix(.55, step(.5, fract(fr.x * 26.)), lod * step(fw, .02)); vec3 rl = mix(vec3(.62), mix(vec3(.12,.13,.15), vec3(.5,.36,.2), step(.6, sd)), step(.35, sd)); in_ = mix(in_, rl, band(.0, .3, fr.y, aa) * (sd > .7 ? .95 : bar)); in_ = mix(in_, rl, band(.285, .315, fr.y, aa)); c = mix(wall, in_, rec); glow = win * step(.6, r1); }
      else { float op = band(.05, .95, fr.x, aa) * band(.0, .76, fr.y, aa); vec3 shut = mix(vec3(.34,.37,.4), r2 < .4 ? vec3(.14,.26,.42) : vec3(.3,.31,.3), r2) * (.82 + .18 * step(.4, fract(fr.y * 22.)) * lod); vec3 shop = mix(vec3(.06,.05,.04), mix(vec3(.3,.2,.11), h21(floor(vec2(vF.x * 14., vF.y * 11.)) + sd) * vec3(.5,.42,.36), .6) * lod, band(.1, .56, fr.y, .02) * step(.12, abs(fract(vF.y * 11.) - .5) + .3 * h21(floor(vF.xy * vec2(28., 11.)))) * .75); c = mix(wall, r1 < .42 ? shut : shop, op); glow = op * step(.42, r1) * .9;
        vec3 sg = r1 < .2 ? vec3(.58,.05,.05) : r1 < .4 ? vec3(.05,.2,.45) : r1 < .6 ? vec3(.8,.55,.06) : r1 < .75 ? vec3(.05,.32,.14) : wall; c = mix(c, sg, band(.8, .97, fr.y, aa) * band(.04, .96, fr.x, aa) * .85); }
    } else if (st < 1.5) { // side and party walls: mostly blank, a few small windows
      win = step(.62, r1) * band(.34, .66, fr.x, aa) * band(.35, .75, fr.y, aa); c = mix(wall * .93, vec3(.05,.07,.08), win); glow = win * step(.55, r2);
    } else if (st < 2.5) { // glass tower
      float mull = band(.04, .96, fr.x, aa), sp = band(.0, .24, fr.y, aa); vec3 gl = mix(vec3(.05,.09,.12), wall * .32, .35) * (.8 + .5 * r1); win = mull * (1. - sp); c = mix(wall * .72, gl, win); glow = win * step(.66, r1) * .8;
    } else if (st < 3.5) { // condo with balconies
      float bal = band(.1, .9, fr.x, aa) * band(.0, .82, fr.y, aa); vec3 in_ = mix(wall * .42, vec3(.05,.075,.09), band(.2, .8, fr.x, aa) * band(.05, .72, fr.y, aa)); in_ = mix(in_, vec3(.38,.45,.47), band(.0, .3, fr.y, aa) * .75); c = mix(wall, in_, bal * step(1., ce.y + 1.)); win = bal; glow = bal * step(.62, r1) * .8;
    } else if (st < 4.5) { // sheds and halls
      c = wall * (.9 + .1 * step(.5, fract(vF.x * 9.)) * lod); win = band(.2, .8, fr.x, aa) * band(.62, .8, fr.y, aa) * step(.4, r1); c = mix(c, vec3(.1,.12,.13), win); glow = win * step(.7, r2) * .5;
    } else if (st < 5.5) { // house and villa
      win = band(.28, .72, fr.x, aa) * band(.3, .76, fr.y, aa) * step(.18, r1); float fm = band(.24, .76, fr.x, aa) * band(.26, .8, fr.y, aa) * step(.18, r1); c = mix(wall, wall * 1.15, fm); c = mix(c, mix(vec3(.05,.07,.08), vec3(.2,.13,.08), step(.6, sd)), win); glow = win * step(.5, r2);
    } else { // schools and offices: long galleries
      float gal = band(.03, .97, fr.x, aa) * band(.0, .8, fr.y, aa); vec3 in_ = wall * .5; win = band(.15, .85, fr.x, aa) * band(.3, .7, fr.y, aa); in_ = mix(in_, vec3(.06,.08,.09), win); in_ = mix(in_, wall * .95, band(.0, .28, fr.y, aa)); c = mix(wall, in_, gal); glow = win * step(.6, r1) * .7;
    }
    c = mix(wall * (st > 1.5 && st < 2.5 ? .42 : st > .5 && st < 1.5 ? .9 : .66), c, 1. - smoothstep(.3, .95, fw)); c *= mix(.72, 1., smoothstep(.0, 2.4, vW.y)); diffuseColor.rgb = c; vGloss = win * lod;
  } else { diffuseColor.rgb = wall * (st < -1.5 ? (.86 + .14 * smoothstep(.1, .35, abs(fract(vF.x * 1.3) - .5)) * (1. - smoothstep(.1, .5, fwidth(vF.x * 1.3)))) : .95); }`;
const PALACE = [[104.92926, 11.56362], [104.93119, 11.56536], [104.93160, 11.56462], [104.93298, 11.56210], [104.93068, 11.56118]].map(([a, b]) => [(a - 104.925) * 109080, -(b - 11.562) * 110640]), ROOFK = rgb(0xb8642c);
export function cityMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, metalness: 0 });
  m.onBeforeCompile = s => { s.uniforms.uNight = U.night; s.uniforms.uWet = U.wet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF; varying vec4 vF; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aF; vW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF; varying vec3 vW; uniform float uNight, uWet; float vGloss = 0.; vec3 vGlow = vec3(0.);\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{' + FACADE + '\nvGlow = gcol * glow * uNight * .72 * mix(.35, 1., lod); diffuseColor.rgb *= mix(1., .78, uWet); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .16, vGloss);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vGlow;'); };
  return m;
}
export async function makeCity(D, scene, roads, ground, prog) {
  const mat = cityMaterial(), CS = 620, chunks = new Map(), grid = new Grid(40), list = [], group = new THREE.Group(); scene.add(group);
  const get = (x, z) => { const k = Math.floor(x / CS) + ',' + Math.floor(z / CS); let c = chunks.get(k); if (!c) chunks.set(k, c = { p: [], n: [], c: [], f: [], i: [], x, z }); return c; };
  const push = (c, p, n, col, f) => { c.p.push(p[0], p[1], p[2]); c.n.push(n[0], n[1], n[2]); c.c.push(clamp(col[0], 0, 1) * 255, clamp(col[1], 0, 1) * 255, clamp(col[2], 0, 1) * 255); c.f.push(f[0], f[1], f[2], f[3]); };
  const quad = (c, a, b, d, e, n, col, fs) => { const o = c.p.length / 3; push(c, a, n, col, fs[0]); push(c, b, n, col, fs[1]); push(c, d, n, col, fs[2]); push(c, e, n, col, fs[3]); c.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  let t0 = performance.now(); const N = D.b.length;
  for (let q = 0; q < N; q++) {
    const b = D.b[q], type = b[0], ring = dec(b, 2), n = ring.length; let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= n; cz /= n;
    const royal = inRing(PALACE, cx, cz), h = royal ? Math.min(b[1] / 10, 7) : b[1] / 10, A = Math.abs(area(ring)), s = hash(cx, cz), s2 = hash(cz, cx + 3), C = get(cx, cz), fl = Math.max(1, Math.round(h / 3.35)); let bi = 0, bl = 0; const len = ring.map((p, i) => { const r = ring[(i + 1) % n], l = Math.hypot(r[0] - p[0], r[1] - p[1]); if (l > bl) { bl = l; bi = i; } return l; });
    const wide = A / Math.max(bl, 1), smp = ground.sample(cx, cz), rec = { ring, h, cx, cz, A, front: -1, st: 0, s, type, royal }, near = roads.nearest(cx, cz, 45, false);
    // which side faces the street
    if (near) { let bd = 1e9; for (let i = 0; i < n; i++) { if (len[i] < 2.4) continue; const p = ring[i], r = ring[(i + 1) % n], d = Math.hypot((p[0] + r[0]) / 2 - near.x, (p[1] + r[1]) / 2 - near.z); if (d < bd) { bd = d; rec.front = i; rec.fd = d; } } }
    let st = 0; if (h > 62) st = s < .6 ? 2 : 3; else if (h > 24 || type === 3) st = s < .25 ? 2 : 3; else if (type === 7 || type === 8) st = 6; else if (type === 5 || type === 9 || type === 10 || (A > 1100 && h < 14)) st = 4; else if (h < 8.5 && A < 420) st = s < .72 ? 5 : 0; else if (A > 700) st = 6; if (royal) st = 5; rec.st = st;
    let col = st === 2 ? TOWER[s2 * 5 | 0] : st === 3 ? (s2 < .5 ? TOWER[3 + (s * 3 | 0)] : WALL[s * 14 | 0]) : WALL[s2 * 14 | 0]; col = shade(col, .8 + .16 * s); if (royal) col = rgb(0xead9ae); rec.col = col;
    for (let i = 0; i < n; i++) { const p = ring[i], r = ring[(i + 1) % n], l = len[i]; if (l < .05) continue; const nx = -(r[1] - p[1]) / l, nz = (r[0] - p[0]) / l; let ws = st; if (st === 0 && i !== rec.front) { const f = rec.front; const par = f >= 0 && Math.abs((r[0] - p[0]) * (ring[(f + 1) % n][0] - ring[f][0]) + (r[1] - p[1]) * (ring[(f + 1) % n][1] - ring[f][1])) / (l * len[f] || 1) > .8; ws = par && l > 3 ? 0 : 1; if (f >= 0 && !par && rec.fd > 0 && l < 9 && s > .9) ws = 0; }
      const bay = st === 4 ? 5 : st === 5 ? 3.2 : st === 3 ? 4.6 : st === 2 ? 1.7 : 4, k = Math.max(1, Math.round(l / bay)), v = st === 4 ? Math.max(1, h / 6) : fl, f = [[0, 0, ws, s], [k, 0, ws, s], [k, v, ws, s], [0, v, ws, s]];
      quad(C, [p[0], 0, p[1]], [r[0], 0, r[1]], [r[0], h, r[1]], [p[0], h, p[1]], [nx, 0, nz], col, f); }
    // roof: tint from the satellite photo, pitched on houses and halls
    let rc = ROOF[(s * 97 % 1) * 10 | 0]; if (st === 2 || st === 3) rc = [.42, .41, .39]; if (smp) { const lin = smp.map(v => (v / 255) ** 2.2), mx = Math.max(...lin), k = clamp(.36 / Math.max(mx, .1), .8, 1.7); rc = mix3(rc, lin.map(v => clamp(v * k * 1.25, .05, .8)), .55); }
    if (royal) rc = ROOFK; const quadish = n === 4 && A / (len[0] * len[1]) > .84, pitch = quadish && (royal || (st === 5 && s < .8) || (st === 4 && s < .85) || (st === 0 && s2 < .22 && h < 13)) && A < 5200, up = [0, 1, 0];
    if (pitch) { const o = len[0] >= len[1] ? 0 : 1, a = ring[o], b2 = ring[(o + 1) % 4], c = ring[(o + 2) % 4], d = ring[(o + 3) % 4], w = Math.min(len[0], len[1]), L = Math.max(len[0], len[1]), rh = Math.min(st === 4 ? w * .16 : w * .34, 5), ov = .55; rec.pitch = rh;
      const ux = (b2[0] - a[0]) / L, uz = (b2[1] - a[1]) / L, vx = (d[0] - a[0]) / w, vz = (d[1] - a[1]) / w, g = (u, v, y) => [a[0] + ux * u + vx * v, y, a[1] + uz * u + vz * v], hip = st === 5 && s2 > .4 && L > w * 1.15 ? w * .42 : 0, yh = h + rh, sl = Math.hypot(rh, w / 2), n1 = [-vx * rh / sl, w / 2 / sl, -vz * rh / sl], n2 = [vx * rh / sl, w / 2 / sl, vz * rh / sl], y0 = h - .1, hv = hip ? hip : -ov;
      const F = (u, v) => [u, v, -2, s]; quad(C, g(-ov, -ov, y0), g(L + ov, -ov, y0), g(L - hv, w / 2, yh), g(hv, w / 2, yh), n1, rc, [F(0, 0), F(L, 0), F(L, 1), F(0, 1)]); quad(C, g(L + ov, w + ov, y0), g(-ov, w + ov, y0), g(hv, w / 2, yh), g(L - hv, w / 2, yh), n2, shade(rc, .97), [F(0, 0), F(L, 0), F(L, 1), F(0, 1)]);
      for (const e of [0, 1]) { const u = e ? L : 0, o2 = C.p.length / 3, sg = e ? 1 : -1, nn = hip ? [ux * sg * .5, .8, uz * sg * .5] : [ux * sg, 0, uz * sg], k = hip ? rc : col, ff = [0, 0, hip ? -2 : -1, s], q1 = hip ? g(e ? L + ov : -ov, -ov, y0) : g(u, 0, h), q2 = hip ? g(e ? L + ov : -ov, w + ov, y0) : g(u, w, h), q3 = g(hip ? (e ? L - hip : hip) : u, w / 2, yh); push(C, q1, nn, k, ff); push(C, q2, nn, k, ff); push(C, q3, nn, k, ff); e ? C.i.push(o2, o2 + 1, o2 + 2) : C.i.push(o2 + 1, o2, o2 + 2); }
    } else { const V = ring.map(p => new THREE.Vector2(p[0], p[1])), tr = n === 4 ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(V, []), o = C.p.length / 3, y = h - .02; for (const p of ring) push(C, [p[0], y, p[1]], up, shade(rc, st === 0 ? .85 : .9), [p[0], p[1], -1, s]);
      for (const [a, b2, d] of tr) { const X = V[a], Y = V[b2], Z = V[d], cr = (Y.x - X.x) * (Z.y - X.y) - (Y.y - X.y) * (Z.x - X.x); cr > 0 ? C.i.push(o + a, o + d, o + b2) : C.i.push(o + a, o + b2, o + d); }
      if (A > 40) { const ph = h > 24 ? 1.3 : .8; for (let i = 0; i < n; i++) { const p = ring[i], r = ring[(i + 1) % n], l = len[i]; if (l < .8) continue; const nx = -(r[1] - p[1]) / l, nz = (r[0] - p[0]) / l, z = [0, 0, -1, s], fz = [z, z, z, z]; quad(C, [p[0], h, p[1]], [r[0], h, r[1]], [r[0], h + ph, r[1]], [p[0], h + ph, p[1]], [nx, 0, nz], col, fz); quad(C, [r[0], h, r[1]], [p[0], h, p[1]], [p[0], h + ph, p[1]], [r[0], h + ph, r[1]], [-nx, 0, -nz], shade(col, .8), fz); } }
      // stair heads, tanks and plant rooms give the skyline its texture
      const box = (x, z, w, d, y0, hh, k, a) => { const ca = Math.cos(a), sa = Math.sin(a), c4 = [[-w, -d], [-w, d], [w, d], [w, -d]].map(([u, v]) => [x + u * ca - v * sa, z + u * sa + v * ca]), z0 = [0, 0, -1, s], fz = [z0, z0, z0, z0]; for (let i = 0; i < 4; i++) { const p = c4[i], r = c4[(i + 1) % 4], l = Math.hypot(r[0] - p[0], r[1] - p[1]); quad(C, [p[0], y0, p[1]], [r[0], y0, r[1]], [r[0], y0 + hh, r[1]], [p[0], y0 + hh, p[1]], [-(r[1] - p[1]) / l, 0, (r[0] - p[0]) / l], k, fz); } quad(C, ...c4.map(p => [p[0], y0 + hh, p[1]]), up, k, fz); };
      const an = Math.atan2(ring[(bi + 1) % n][1] - ring[bi][1], ring[(bi + 1) % n][0] - ring[bi][0]);
      if (h > 24) { const k = Math.min(Math.sqrt(A) * .22, 9); box(cx, cz, k, k * .7, h, h > 90 ? 8 : 4, shade(col, .9), an); if (h > 90) box(cx, cz, k * .5, k * .4, h + 8, 6, shade(col, .8), an); } else if (st === 0 && A > 50 && s < .8) { box(cx + (s - .4) * 3, cz, 1.6, 1.9, h, 2.5, shade(col, .92), an); if (s2 > .5) box(cx, cz + 2.5 * (s - .4), .65, .65, h + .6, 1.2, [.55, .58, .62], an); } }
    list.push(rec); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } grid.addBox(x0, z0, x1, z1, rec);
    if (performance.now() - t0 > 28) { prog(q / N); await pause(); t0 = performance.now(); }
  }
  for (const c of chunks.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(c.n.map(v => Math.round(v * 127))), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(c.c), 3, true)); g.setAttribute('aF', new THREE.Float32BufferAttribute(c.f, 4)); g.setIndex(c.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(c.i, 1) : new THREE.Uint16BufferAttribute(c.i, 1)); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; group.add(m); c.p = c.n = c.c = c.f = c.i = null; if (performance.now() - t0 > 28) { await pause(); t0 = performance.now(); } }
  return { group, grid, list, mat };
}

/* ---------- street detail round the viewer ---------- */
const WORDS = ['កាហ្វេ', 'គុយទាវ', 'ឱសថស្ថាន', 'បាយសាច់ជ្រូក', 'ជាងកាត់សក់', 'លាងឡាន', 'ជួសជុលម៉ូតូ', 'ហាងមាស', 'សម្លៀកបំពាក់', 'បណ្ណាគារ', 'ទឹកអំពៅ', 'ផ្ទះសំណាក់', 'លក់គ្រឿងសំណង់', 'ហាងទូរស័ព្ទ', 'នំប៉័ង', 'ភោជនីយដ្ឋាន'];
const SC = [['#a51c1c', '#fff'], ['#12467f', '#fff'], ['#e0a81a', '#7a1010'], ['#17663a', '#fff'], ['#f3efe6', '#a51c1c'], ['#5b2a72', '#ffe9a8'], ['#0d5d6b', '#fff'], ['#c4561a', '#fff']];
export function makeStreet(scene, city, roads) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const g = cv.getContext('2d'); // 4 x 16 signs
  for (let k = 0; k < 64; k++) { const x = k % 4 * 256, y = (k >> 2) * 64, [b, f] = SC[(k * 5 + (k >> 3)) % 8]; g.fillStyle = b; g.fillRect(x, y, 256, 64); g.fillStyle = f; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${k % 3 ? 30 : 34}px "Kantumruy Pro", sans-serif`; g.fillText(WORDS[(k * 7 + (k >> 4)) % 16], x + 128, y + 34, 236); }
  const st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8;
  const sm = new THREE.MeshStandardMaterial({ map: st, roughness: .6, emissiveMap: st, emissive: 0xffffff, emissiveIntensity: 0, side: THREE.DoubleSide }), vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), lm = new THREE.LineBasicMaterial({ color: 0x15171a, transparent: true, opacity: .8 }), lamp = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const CS = 90, live = new Map(), done = new Map(), wire = new Map(); let last = null;
  const RAIL = [0x3b3f42, 0xd9d6cf, 0x8a6a3a, 0x6c7f8d].map(rgb), TANK = rgb(0xb9c0c6), POLE = rgb(0xa8a49a), WOOD = rgb(0x6d5236);
  function cell(ci, cj) {
    const B = new Builder(), sp = [], su = [], L = [], x0 = ci * CS, z0 = cj * CS, inC = (x, z) => x >= x0 && x < x0 + CS && z >= z0 && z < z0 + CS, seen = new Set(), LP = new Builder();
    for (const b of city.grid.near(x0 + CS / 2, z0 + CS / 2, CS / 2)) { if (seen.has(b) || !inC(b.cx, b.cz)) continue; seen.add(b); if (b.front < 0 || b.royal || (b.st !== 0 && b.st !== 5) || b.h > 26) continue;
      const R = rng(b.s * 1e9 | 0), p = b.ring[b.front], q = b.ring[(b.front + 1) % b.ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 2.6) continue; const tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l, nx = -tz, nz = tx, P = (u, o, y) => [p[0] + tx * u + nx * o, y, p[1] + tz * u + nz * o];
      const slab = (u0, u1, o0, o1, ya, yb, k) => { const d = shade(k, .75); B.quad(P(u0, o1, ya), P(u1, o1, ya), P(u1, o1, yb), P(u0, o1, yb), k); B.quad(P(u0, o1, yb), P(u1, o1, yb), P(u1, o0, yb), P(u0, o0, yb), k); B.quad(P(u0, o0, ya), P(u1, o0, ya), P(u1, o1, ya), P(u0, o1, ya), d); B.quad(P(u0, o0, ya), P(u0, o1, ya), P(u0, o1, yb), P(u0, o0, yb), d); B.quad(P(u1, o1, ya), P(u1, o0, ya), P(u1, o0, yb), P(u1, o1, yb), d); };
      const room = clamp((b.fd ?? 6) - 1.2, .5, 3); if (b.st === 5) { if (b.fd > 4 && l > 4) { const k = rgb([0xe4dcc8, 0xcdb98f, 0xb9c7bd, 0xd9cdbd][R() * 4 | 0]), o = Math.min(b.fd - 2.6, 5); if (o > 1.5) { slab(0, l * .55, o, o + .18, 0, 1.6, k); slab(l * .55, l * .95, o, o + .1, .1, 1.7, rgb([0x2c3a3f, 0x4c6b4d, 0x7a2f2a, 0x1f3f6b][R() * 4 | 0])); } } continue; }
      const nb = Math.max(1, Math.round(l / 4)), bw = l / nb, fl = Math.max(1, Math.round(b.h / 3.35)), fh = b.h / fl;
      for (let k = 0; k < nb; k++) { const a = k * bw, e = a + bw, rl = RAIL[R() * 4 | 0], dep = Math.min(1.15, room);
        if (R() < .72) { const w = AWN[R() * 6 | 0], ad = Math.min(1.4 + R(), room + .6); B.quad(P(a, .05, fh * .93), P(e, .05, fh * .93), P(e, ad, fh * .78), P(a, ad, fh * .78), w); B.quad(P(a, ad, fh * .78), P(e, ad, fh * .78), P(e, ad, fh * .7), P(a, ad, fh * .7), shade(w, .85)); }
        for (let f = 1; f < fl; f++) { const y = f * fh; slab(a + .06, e - .06, 0, dep, y - .14, y + .02, b.col); const n = 7; slab(a + .06, e - .06, dep - .05, dep, y + .92, y + .98, rl); if (R() < .35) slab(a + .06, e - .06, dep - .06, dep, y, y + .92, shade(b.col, .95)); else for (let j = 0; j <= n; j++) { const u = a + .08 + (bw - .16) * j / n; B.quad(P(u - .02, dep, y), P(u + .02, dep, y), P(u + .02, dep, y + .94), P(u - .02, dep, y + .94), rl); }
          if (R() < .35) slab(a + bw * .3, a + bw * .3 + .8, .1, .5, y + 2.2, y + 2.75, [.72, .72, .7]); if (R() < .3) for (let j = 0; j < 3; j++) slab(a + .4 + j * .5, a + .7 + j * .5, dep - .3, dep - .06, y + .98, y + 1.4, [.08, .2 + .1 * R(), .06]); }
        if (R() < .62) { const y0 = fh * .97, y1 = y0 + .85, o = dep * .15 + .14 + (fl > 1 ? dep : 0), i = R() * 64 | 0, u0 = i % 4 / 4, v0 = 1 - (i >> 2) / 16; const v = [P(a + .25, o, y0), P(e - .25, o, y0), P(e - .25, o, y1), P(a + .25, o, y1)], t = [[u0, v0 - 1 / 16], [u0 + .25, v0 - 1 / 16], [u0 + .25, v0], [u0, v0]]; for (const j of [0, 1, 2, 0, 2, 3]) { sp.push(...v[j]); su.push(...t[j]); } }
        if (R() < .28 && room > 1.6) for (let j = 0; j < 3; j++) { const u = a + .6 + R() * (bw - 1.2), o = 1 + R() * (room - .8), k = [rgb(0xb3261e), rgb(0x23518f), rgb(0xd9d6cf)][R() * 3 | 0]; slab(u, u + .42, o, o + .42, .4, .45, k); slab(u, u + .42, o, o + .05, .45, .85, k); slab(u, u + .05, o, o + .05, 0, .4, k); slab(u + .37, u + .42, o + .37, o + .42, 0, .4, k); }
      }
      if (R() < .5) { const m = Math.min(3, Math.sqrt(b.A) / 3); B.cyl(.62, .62, 1.3, b.cx + m * (R() - .5), b.h + 1.2, b.cz + m * (R() - .5), TANK, 10); } }
    // concrete poles with sagging wires, lamps on the bigger streets
    const rs = new Set(); for (const [i] of roads.seg.near(x0 + CS / 2, z0 + CS / 2, CS / 2)) rs.add(i);
    for (const i of rs) { const r = roads.R[i]; if (r.br || r.c < 3 || r.c > 13 || r.len < 34) continue; const big = r.c <= 10, step = big ? 34 : 30, side = r.c <= 8 ? 1 : (i % 2 ? 1 : -1), o = r.w / 2 + 1.1; let s = 0, next = step / 2, prev = null;
      for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; while (next < s + l) { const t = next - s, x = a[0] + dx * t - dz * o * side, z = a[1] + dz * t + dx * o * side, cur = [x, z]; 
          let hit = false; for (const c of city.grid.near(x, z, 1)) if (Math.abs(c.cx - x) < 40 && inside(c.ring, x, z)) { hit = true; break; } const nr = roads.nearest(x, z, 12, true); if (nr && nr.d < nr.r.w / 2 + .3) hit = true;
          if (!hit && inC(x, z)) { B.cyl(.11, .17, 8.6, x, 0, z, POLE, 6); const an = Math.atan2(-dz, dx); if (r.c >= 9) B.at(x, 7.8, z, an, q => q.box(.1, .1, 1.7, 0, 0, 0, WOOD)); if (big) { B.at(x, 8.2, z, an, q => q.box(.1, .1, 2.4, 0, 0, -1.2 * side, POLE)); LP.at(x, 8.12, z, an, q => q.box(.26, .1, .6, 0, 0, -2.3 * side, [1, 1, 1])); } }
          if (!hit && prev && inC(prev[0], prev[1]) && r.c >= 8) for (const [ox, y] of [[-.7, 7.95], [0, 7.95], [.7, 7.95], [0, 6.3], [.12, 6.1], [-.1, 5.9]]) { let pv = null; for (let k = 0; k <= 6; k++) { const u = k / 6, w = [prev[0] + (x - prev[0]) * u - dz * ox, y - (y < 7 ? 1 : .55) * 4 * u * (1 - u) * .8, prev[1] + (z - prev[1]) * u + dx * ox]; if (pv) L.push(...pv, ...w); pv = w; } }
          prev = hit ? null : cur; next += step; } s += l; } }
    const o = new THREE.Group(); if (B.p.length) { const m = new THREE.Mesh(B.build(), vm); m.castShadow = m.receiveShadow = true; o.add(m); }
    if (sp.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); q.computeVertexNormals(); o.add(new THREE.Mesh(q, sm)); }
    if (L.length) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); o.add(new THREE.LineSegments(q, lm)); }
    if (LP.p.length) o.add(new THREE.Mesh(LP.build(), lamp)); return o;
  }
  const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  return { update(x, z, on) { const R = on ? (PHONE ? 1 : 2) : -1, ci = Math.floor(x / CS), cj = Math.floor(z / CS); sm.emissiveIntensity = U.night.value * .75; lamp.color.setScalar(.6).lerp(new THREE.Color(3, 2.3, 1.4), U.night.value);
    for (const [k, o] of live) { const [i, j] = k.split(',').map(Number); if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) > R + 1 || !on) { scene.remove(o); o.traverse(m => m.geometry && m.geometry.dispose()); live.delete(k); } }
    if (!on) return; let best = null, bd = 9; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const k = (ci + i) + ',' + (cj + j), d = Math.hypot(i, j); if (!live.has(k) && d < bd) { bd = d; best = [k, ci + i, cj + j]; } } if (best) { const o = cell(best[1], best[2]); live.set(best[0], o); scene.add(o); } } };
}
