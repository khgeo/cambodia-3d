// Satellite ground, river banks, moving water and the countryside out to the horizon.
import * as THREE from 'three';
import { OWN_GLSL } from './landmarks.js?v=64';
import { U, dec, NOISE, PHONE, clamp, inRing, Grid } from './core.js?v=64';
const ESRI = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
const tx = (lon, z) => (lon + 180) / 360 * 2 ** z, ty = (lat, z) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z;
function img(u) { return new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; const t = setTimeout(() => r(null), 12000); i.onload = () => { clearTimeout(t); r(i); }; i.onerror = () => { clearTimeout(t); r(null); }; i.src = u; }); }

export function makeGround(L, scene, renderer) {
  const [X0, Z0, X1, Z1] = L.frame, [LON, LAT] = L.origin, [KX, KZ] = L.k, lon = x => LON + x / KX, lat = z => LAT - z / KZ;
  const cv = (w, h, col) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = col; g.fillRect(0, 0, w, h); return [c, g]; };
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = PHONE ? 4 : 8; t.flipY = false; return t; };
  // draw the tiles that cover a rectangle (local metres) into a canvas that spans exactly that rectangle
  async function mosaic(c, g, r, z, done, tick) {
    const a = tx(lon(r[0]), z), b = tx(lon(r[2]), z), d = ty(lat(r[1]), z), e = ty(lat(r[3]), z), sx = c.width / (b - a), sy = c.height / (e - d), jobs = [];
    for (let y = Math.floor(d); y < e; y++) for (let x = Math.floor(a); x < b; x++) jobs.push([x, y]);
    const mx = (a + b) / 2, my = (d + e) / 2; jobs.sort((p, q) => Math.hypot(p[0] - mx, p[1] - my) - Math.hypot(q[0] - mx, q[1] - my));
    let n = 0, ok = 0; const work = async () => { while (jobs.length) { const [x, y] = jobs.shift(), i = await img(ESRI(z, x, y)); if (i) { ok++; g.drawImage(i, (x - a) * sx - 0.3, (y - d) * sy - 0.3, sx + 0.6, sy + 0.6); } n++; tick && tick(n); } };
    const total = jobs.length; tick && tick(0, total); await Promise.all(Array.from({ length: 12 }, work)); done && done(); return ok / total;
  }
  const W = X1 - X0, H = Z1 - Z0, bw = PHONE ? 2048 : 3072, [bc, bg] = cv(bw, Math.round(bw * H / W), '#9a937d');
  // a plain painted ground first, so the city still reads if the imagery cannot load
  const S = bw / W, path = r => { bg.beginPath(); r.forEach(([x, z], i) => bg[i ? 'lineTo' : 'moveTo']((x - X0) * S, (z - Z0) * S)); bg.closePath(); };
  for (const [k, r] of L.u) { bg.fillStyle = k === 6 ? '#66805a' : k === 15 ? '#7d9a5c' : '#71894f'; path(dec(r)); bg.fill(); }
  const baseT = tex(bc), F = 34000, farR = [-F, -F, F, F], [fc, fg] = cv(PHONE ? 1024 : 2048, PHONE ? 1024 : 2048, '#7d8a62'), farT = tex(fc);
  const NR = 760, [nc, ng] = cv(1536, 1536, '#888'), nearT = tex(nc); nearT.generateMipmaps = true;
  const nu = { value: new THREE.Vector4(0, 0, 1, 0) };
  const openU = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }; openU.value.needsUpdate = true; let openA = null, openN = 1024;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tB: { value: baseT }, tN: { value: nearT }, uN: nu, tO: openU, uF: { value: new THREE.Vector4(X0, Z0, W, H) }, uWet: U.wet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tB, tN, tO; uniform vec4 uN, uF; uniform float uWet;\n' + NOISE)
      .replace('#include <color_fragment>', `vec3 c = texture2D(tB, (vW.xz - uF.xy) / uF.zw).rgb;
        vec2 q = (vW.xz - uN.xy) / uN.z; float e = max(abs(q.x - .5), abs(q.y - .5)); if (uN.w > 0.) c = mix(c, texture2D(tN, q).rgb, uN.w * (1. - smoothstep(.4, .49, e)));
        vec3 cg = texture2D(tB, (vW.xz - uF.xy) / uF.zw, 2.).rgb; if (uN.w > 0.) cg = mix(cg, texture2D(tN, q, 3.4).rgb, uN.w * (1. - smoothstep(.4, .49, e))); float lum = dot(c, vec3(.3,.6,.1)), d = distance(cameraPosition, vW), gg = cg.g - max(cg.r, cg.b) + (d < 300. ? (vn(vW.xz * 2.7) - .5) * .004 : 0.), green = smoothstep(.02, .02 + mix(.004, .02, smoothstep(100., 900., d)), gg);
        c = mix(vec3(lum), c, 1.18) * 1.12;
        float op = texture2D(tO, (vW.xz - uF.xy) / uF.zw).r; { float wn = d < 2600. ? vn(vW.xz * .045) * .6 + vn(vW.xz * .21) * .4 : .5; op *= smoothstep(.12, .42, wn + op * .3); }
        // close up, the photo gives way to paving, soil and grass in its own colour
        float roofs = (1. - green) * (1. - smoothstep(700., 3800., d)); // roof colours in the photo would stain the ground beside the 3D buildings
        c = mix(c, mix(vec3(lum), vec3(.34, .32, .285), .6), roofs * .85); c = mix(c, min(c, vec3(.40, .385, .355)), 1. - green); c = mix(c, c * 1.35 + vec3(.012, .022, .004), green * (1. - smoothstep(.02, .16, lum)));
        float k = 1. - smoothstep(160., 1100., d);
        if (k > 0.) { float n = fbm(vW.xz * .35), f = vn(vW.xz * 6.), nr = 1. - smoothstep(6., 38., d), h = vn(vW.xz * 47.), h2 = vn(vW.xz * 115.), dirt = smoothstep(.5, .68, fbm(vW.xz * .16 + 11.)); vec3 pave = mix(vec3(.29,.28,.26), vec3(.39,.375,.35), n) * (.88 + .2 * f); vec2 g = abs(fract(vW.xz * .4) - .5); pave *= 1. - .22 * smoothstep(.485, .496, max(g.x, g.y)) * (1. - smoothstep(20., 80., d)); pave *= 1. - .28 * smoothstep(.62, .85, fbm(vW.xz * .8 + 31.)); pave = mix(pave, vec3(.30, .245, .185) * (.75 + .5 * f), dirt * .7); pave *= 1. + nr * ((h - .5) * .3 + (h2 - .5) * .3);
          vec3 lawn = mix(vec3(.07,.115,.03), vec3(.15,.185,.065), n) * (.72 + .5 * f); lawn = mix(lawn, vec3(.21,.165,.105), smoothstep(.6, .8, fbm(vW.xz * .5 + 4.)) * .55); lawn *= 1. + nr * ((h - .5) * .9 + (h2 - .5) * .9); c = mix(c, mix(mix(pave, vec3(lum) * vec3(1.05, 1., .92), .3), lawn, green), k * .93); }
        if (op > .01) { float g1 = d < 1500. ? vn(vW.xz * .13 + 7.) * .55 + vn(vW.xz * .9) * .3 + .08 : .47; vec3 wd = mix(vec3(.27, .215, .14), vec3(.115, .155, .05), smoothstep(.34, .6, g1)); if (d < 60.) wd *= .8 + .4 * vn(vW.xz * 23.); c = mix(c, wd, op * .82 * (1. - green)); }
        c *= mix(1., .62, uWet); diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.95, .32 + .4 * vn(vW.xz * .2), uWet);');
  };
  const flat = polys => { const p = [], ix = []; for (const poly of polys) { const V = r => r.map(q => new THREE.Vector2(q[0], q[1])), c = V(dec(poly[0])), h = poly.slice(1).map(r => V(dec(r))), o = p.length / 3; for (const r of [c, ...h]) for (const q of r) p.push(q.x, 0, q.y); const all = [c, ...h].flat(); for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(c, h)) { const A = all[a], B = all[b], D = all[d], s = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x); s > 0 ? ix.push(o + a, o + d, o + b) : ix.push(o + a, o + b, o + d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return g; };
  const land = new THREE.Mesh(flat(L.g), mat); land.receiveShadow = true; land.renderOrder = 3; scene.add(land);
  // lawns and parks from the map, with clean edges
  const lawnG = new Grid(90), U4 = L.u.filter(q => q[0] === 4).map(q => dec(q[1])), PK = L.u.filter(q => q[0] === 5 || q[0] === 1).map(q => dec(q[1])), mid = r => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length], cen = U4.map(mid), beds = [...U4, ...PK.filter(p => cen.filter(c => inRing(p, c[0], c[1])).length < 3)]; for (const r of beds) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of r) { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); } lawnG.addBox(a, b, c, d, r); }
  { const p = [], ix = []; beds.forEach((r, i) => { const v = r.map(q => new THREE.Vector2(q[0], q[1])), o = p.length / 3, y = i < U4.length ? .07 : .045; if (v.length > 3 && v[0].distanceTo(v[v.length - 1]) < .05) v.pop(); for (const q of v) p.push(q.x, y, q.y); for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(v, [])) { const A = v[a], B = v[b], D = v[d]; (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x) > 0 ? ix.push(o + a, o + d, o + b) : ix.push(o + a, o + b, o + d); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
    const m = new THREE.MeshStandardMaterial({ roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }); m.onBeforeCompile = s => { s.uniforms.uWet = U.wet; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uWet;\n' + NOISE).replace('#include <color_fragment>', OWN_GLSL('vW', 'discard;') + `float d = distance(cameraPosition, vW), nr = 1. - smoothstep(8., 60., d), n = d < 160. ? fbm(vW.xz * .16) : vn(vW.xz * .2) * .6 + .2; vec3 c = mix(vec3(.062, .118, .028), vec3(.125, .185, .052), n); if (d < 260.) { c *= .84 + .3 * vn(vW.xz * 1.3); c = mix(c, vec3(.2, .165, .085), .5 * smoothstep(.72, .92, vn(vW.xz * .5 + 9.))); } if (nr > .001) { float an = vn(vW.xz * 1.9) * 6.; vec2 bl = mat2(cos(an), -sin(an), sin(an), cos(an)) * vW.xz; c *= 1. + nr * ((vn(bl * vec2(120., 17.)) - .5) * .95 + (vn(bl.yx * vec2(95., 14.) + 5.) - .5) * .6 + (vn(vW.xz * 11.) - .5) * .4); } diffuseColor.rgb = c * mix(1., .7, uWet);`); }; const o = new THREE.Mesh(g, m); o.name = 'lawn'; o.receiveShadow = true; o.renderOrder = 2; scene.add(o); }
  // far countryside: a frame round the city
  const sh = new THREE.Shape([[-F, -F], [F, -F], [F, F], [-F, F]].map(p => new THREE.Vector2(...p))); sh.holes.push(new THREE.Path([[X0, Z0], [X0, Z1], [X1, Z1], [X1, Z0]].map(p => new THREE.Vector2(...p))));
  const fg2 = new THREE.ShapeGeometry(sh), fp = fg2.attributes.position, uv = new Float32Array(fp.count * 2); for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), z = fp.getY(i); fp.setXYZ(i, x, -0.2, z); uv[i * 2] = (x + F) / (2 * F); uv[i * 2 + 1] = (z + F) / (2 * F); fg2.attributes.normal.setXYZ(i, 0, 1, 0); }
  { const ix = fg2.index.array; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } } fg2.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const far = new THREE.Mesh(fg2, new THREE.MeshStandardMaterial({ map: farT, roughness: 1, color: 0xffffff })); far.renderOrder = 5; scene.add(far);
  // banks: stone slopes down to the water
  const bp = [], WY = -2.6, on = (a, b) => (Math.abs(a[0] - b[0]) < 1 && (Math.abs(a[0] - X0) < 1 || Math.abs(a[0] - X1) < 1)) || (Math.abs(a[1] - b[1]) < 1 && (Math.abs(a[1] - Z0) < 1 || Math.abs(a[1] - Z1) < 1));
  for (const w of L.w) w.forEach((r0, k) => { let r = dec(r0); let A = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; A += p[0] * q[1] - q[0] * p[1]; } if ((A > 0) !== (k === 0)) r = r.reverse(); // water on the same side for shores and islands
    const n = r.length, nm = r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; });
    const D = Math.abs(A) / 2 > 3000 ? 4.5 : 1.2;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r[i], b = r[j]; if (on(a, b)) continue; const c = [b[0] + nm[j][0] * D, b[1] + nm[j][1] * D], d = [a[0] + nm[i][0] * D, a[1] + nm[i][1] * D]; bp.push(a[0], 0.02, a[1], d[0], WY - 0.8, d[1], c[0], WY - 0.8, c[1], a[0], 0.02, a[1], c[0], WY - 0.8, c[1], b[0], 0.02, b[1]); } });
  const bgq = new THREE.BufferGeometry(); bgq.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bgq.computeVertexNormals();
  const bank = new THREE.Mesh(bgq, new THREE.MeshStandardMaterial({ color: 0x8f8877, roughness: 1, side: THREE.DoubleSide })); bank.receiveShadow = true; scene.add(bank);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate((X0 + X1) / 2, WY, (Z0 + Z1) / 2), new THREE.ShaderMaterial({ fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uSky: { value: new THREE.Color(0.55, 0.68, 0.82) }, uDeep: { value: new THREE.Color(0.17, 0.165, 0.105) } }]),
    vertexShader: '#include <common>\n#include <fog_pars_vertex>\nvarying vec3 vW; void main(){ vW = position; vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec3 vW; uniform float uTime, uNight; uniform vec3 uSun, uSky, uDeep; ${NOISE}
      float wv(vec2 p){ return vn(p * .12 + uTime * vec2(.18, .1)) * .9 + vn(p * .37 - uTime * vec2(.2, .33)) * .45 + vn(p * 1.1 + uTime * vec2(.5, -.4)) * .2; }
      void main(){ vec3 V = cameraPosition - vW; float d = length(V); V /= d; float a = 1. / (1. + d * .0022), e = .35 + d * .002;
        vec2 p = vW.xz; float h = wv(p); vec3 N = normalize(vec3((h - wv(p + vec2(e, 0.))) * a * 1.1, 1.2, (h - wv(p + vec2(0., e))) * a * 1.1));
        float f = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.); vec3 silt = uDeep * (.85 + .5 * fbm(p * .0025)) ; vec3 R = reflect(-V, N); vec3 sky = mix(uSky, uSky * vec3(.62, .75, 1.), clamp(R.y * 1.4, 0., 1.));
        if (uNight > .3) { float az = atan(-V.x, -V.z), lo = 1. - smoothstep(.0, .3, R.y); float st = pow(vn(vec2(az * 90., 3.)), 5.) * 1.5 + pow(vn(vec2(az * 260., 9.)), 6.) * 1.2; vec3 lc = mix(vec3(1., .62, .28), vec3(.7, .85, 1.), step(.78, vn(vec2(az * 90., 40.)))); sky += lc * st * lo * (.35 + .65 * vn(vec2(az * 400., d * .25 + uTime * .8))) * uNight * .9; }
        vec3 c = mix(silt * mix(1., .1, uNight), sky, clamp(f + .1, 0., 1.)); c += vec3(1., .9, .7) * pow(max(dot(R, uSun), 0.), 380.) * 5. * (1. - uNight);
        gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}` }));
  Object.assign(water.material.uniforms, { uTime: U.time, uNight: U.night, uSun: U.sun }); water.renderOrder = 4; scene.add(water);
  // how built-up each spot is: open lots turn to soil and weeds instead of paving
  const built = list => { const n = openN, a = new Float32Array(n * n), cx = W / n, cz = H / n; for (const b of list) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of b.ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); } const i0 = (x0 - X0) / cx | 0, i1 = (x1 - X0) / cx | 0, j0 = (z0 - Z0) / cz | 0, j1 = (z1 - Z0) / cz | 0, v = b.A / (cx * cz) / ((i1 - i0 + 1) * (j1 - j0 + 1)); for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(n - 1, i1); i++) a[j * n + i] += v; }
    const t = new Float32Array(n * n), r = 2; for (let k = 0; k < 2; k++) { for (let j = 0; j < n; j++) { let s = 0; for (let i = -r; i < n; i++) { if (i + r < n) s += a[j * n + i + r]; if (i - r - 1 >= 0) s -= a[j * n + i - r - 1]; if (i >= 0) t[j * n + i] = s / (2 * r + 1); } } for (let i = 0; i < n; i++) { let s = 0; for (let j = -r; j < n; j++) { if (j + r < n) s += t[(j + r) * n + i]; if (j - r - 1 >= 0) s -= t[(j - r - 1) * n + i]; if (j >= 0) a[j * n + i] = s / (2 * r + 1); } } }
    openA = new Uint8Array(n * n); for (let i = 0; i < n * n; i++) { const u = Math.min(1, Math.max(0, (.24 - a[i]) / .16)); openA[i] = 255 * u * u * (3 - 2 * u); } const x = new THREE.DataTexture(openA, n, n, THREE.RedFormat); x.magFilter = x.minFilter = THREE.LinearFilter; x.unpackAlignment = 1; x.needsUpdate = true; openU.value = x; };
  const G = { built, open(x, z) { if (!openA) return 0; const i = (x - X0) / W * openN | 0, j = (z - Z0) / H * openN | 0; return i < 0 || j < 0 || i >= openN || j >= openN ? 0 : openA[j * openN + i] / 255; }, parks: PK, lawn(x, z) { for (const r of lawnG.near(x, z, 1)) if (inRing(r, x, z)) return true; return false; }, land, water, frame: L.frame, canvas: bc, px: null, S, X0, Z0, bw, ok: 0,
    async load(prog) {
      G.ok = await mosaic(bc, bg, L.frame, 15, () => { baseT.needsUpdate = true; }, (n, t) => { if (t) G.total = t; prog && prog(n / G.total); });
      try { G.px = bg.getImageData(0, 0, bc.width, bc.height).data; } catch { G.px = null; }
      mosaic(fc, fg, farR, PHONE ? 11 : 12, () => { farT.needsUpdate = true; });
    },
    sample(x, z) { const d = G.px; if (!d) return null; const i = (clamp((z - Z0) * S | 0, 0, bc.height - 1) * bw + clamp((x - X0) * S | 0, 0, bw - 1)) * 4; return [d[i], d[i + 1], d[i + 2]]; },
    // sharper imagery round the viewer when close to the ground
    async near(x, z, h) {
      if (h > 900 || G.ok < 0.5) return; const c = G.nc; if (G.busy || (c && Math.hypot(c[0] - x, c[1] - z) < NR * 0.4)) return; G.busy = true; G.nc = [x, z]; const r = [x - NR, z - NR, x + NR, z + NR];
      const [t, tg] = cv(1536, 1536, '#888'); const ok = await mosaic(t, tg, r, 17); if (ok > 0.9) { ng.drawImage(t, 0, 0); nearT.needsUpdate = true; nu.value.set(r[0], r[1], NR * 2, 1); } G.busy = false;
    } };
  return G;
}
