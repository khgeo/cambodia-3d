// Landscape pieces for forests and shores, after reference forest-lake scenes: dead snags (bare grey trees), broken trees,
// fallen trunks with dead branches, twiggy dead bushes on the waterline, straw-coloured dry grass tufts and reeds.
// All vertex-coloured, sized in metres, base at y = 0.
import * as THREE from 'three';
import { mulberry32 } from './geo.js?v=131';
import { grassClump } from './grasskit.js?v=131';

const V = THREE.Vector3;
function Builder() { const pos = [], col = [], idx = []; return { pos, col, idx, v(p, c) { pos.push(p.x, p.y, p.z); col.push(c[0], c[1], c[2]); return pos.length / 3 - 1; } }; }
// tapered tube through points (radius per point), sides n
function tube(B, pts, rs, n, c0, c1, r) {
  const rows = [];
  for (let i = 0; i < pts.length; i++) {
    const T = (i < pts.length - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
    let a = new V().crossVectors(T, new V(0, 1, 0)); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = new V().crossVectors(T, a);
    const row = [], t = i / (pts.length - 1), shade = 0.9 + 0.2 * r();
    for (let s = 0; s < n; s++) { const q = s / n * 6.2832, c = c0.map((v, k) => (v + (c1[k] - v) * t) * shade * (0.92 + 0.08 * Math.cos(q * 3)));
      row.push(B.v(pts[i].clone().addScaledVector(a, Math.cos(q) * rs[i]).addScaledVector(b, Math.sin(q) * rs[i]), c)); }
    rows.push(row);
  }
  for (let i = 0; i < rows.length - 1; i++) for (let s = 0; s < n; s++) { const A = rows[i][s], Bn = rows[i][(s + 1) % n], C = rows[i + 1][s], D = rows[i + 1][(s + 1) % n]; B.idx.push(A, C, Bn, Bn, C, D); }
}
// a wandering limb from p along d, length L, radius r0, segments m; returns the points
function limb(B, r, p, d, L, r0, m, c0, c1, wob = 0.25, up = 0, tap = 0.85) {
  const pts = [p.clone()], rs = [r0]; let c = p.clone(), dd = d.clone().normalize();
  for (let i = 1; i <= m; i++) { dd.add(new V((r() - .5) * wob, (r() - .5) * wob * 0.6 + up, (r() - .5) * wob)).normalize(); c = c.clone().addScaledVector(dd, L / m); pts.push(c); rs.push(r0 * (1 - tap * i / m) + 0.004); }
  tube(B, pts, rs, r0 > 0.06 ? 6 : 4, c0, c1, r); return pts;
}
function finish(B) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3)); g.setIndex(B.idx); g.computeVertexNormals(); return g;
}
const GREY = [0.44, 0.41, 0.37], GREY2 = [0.56, 0.52, 0.47], BROWN = [0.4, 0.32, 0.25], TWIG = [0.6, 0.5, 0.4];

// dead snag: tall bare tree, pale grey, broken leader, a few upturned dead limbs with twigs
export function snagGeo(seed = 1) {
  const r = mulberry32(seed), B = Builder(), H = 7 + r() * 5, lean = new V((r() - .5) * 0.15, 1, (r() - .5) * 0.15).normalize();
  const trunk = limb(B, r, new V(0, -0.2, 0), lean, H, 0.26, 8, BROWN, GREY2, 0.12, 0.02, 0.75);
  for (let k = 0; k < 7; k++) { const t = 0.35 + 0.6 * r(), i = Math.floor(t * (trunk.length - 1)), a = r() * 6.28, L = (1.2 + r() * 2.2) * (1.1 - t * 0.5);
    const br = limb(B, r, trunk[i], new V(Math.cos(a), 0.7 + r() * 0.6, Math.sin(a)), L, 0.06 * (1.2 - t), 4, GREY, GREY2, 0.5, 0.05);
    for (let q = 0; q < 3; q++) { const p = br[1 + Math.floor(r() * (br.length - 1))], b = r() * 6.28; limb(B, r, p, new V(Math.cos(b), 0.5 + r(), Math.sin(b)), 0.3 + r() * 0.6, 0.012, 2, GREY, GREY2, 0.6); } }
  return finish(B);
}
// broken tree: a 2-4 m trunk snapped off, jagged pale top, one or two stubs
export function brokenGeo(seed = 2) {
  const r = mulberry32(seed), B = Builder(), H = 2 + r() * 2.2;
  const tr = limb(B, r, new V(0, -0.2, 0), new V((r() - .5) * 0.2, 1, (r() - .5) * 0.2), H, 0.28, 5, BROWN, GREY, 0.1, 0, 0.25);
  const top = tr[tr.length - 1], c = [0.85, 0.75, 0.6];
  for (let s = 0; s < 6; s++) { const a = s / 6 * 6.28, b = new V(Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08); const p0 = B.v(top.clone().add(b), c), p1 = B.v(top.clone().add(new V(Math.cos(a + 1.05) * 0.08, 0, Math.sin(a + 1.05) * 0.08)), c), p2 = B.v(top.clone().add(new V(0, 0.15 + r() * 0.35, 0)).add(b.multiplyScalar(0.5)), c); B.idx.push(p0, p2, p1, p0, p1, p2); }
  for (let k = 0; k < 2; k++) { const a = r() * 6.28; limb(B, r, tr[2 + k], new V(Math.cos(a), 0.4, Math.sin(a)), 0.4 + r() * 0.5, 0.04, 2, GREY, GREY, 0.3); }
  return finish(B);
}
// fallen tree: a long trunk lying from its broken stump, top resting on the ground, dead branches sticking up
export function fallenGeo(seed = 3) {
  const r = mulberry32(seed), B = Builder(), L = 6 + r() * 6, h0 = 0.6 + r() * 0.8;
  limb(B, r, new V(0, -0.1, 0), new V(0, 1, 0), h0, 0.32, 2, BROWN, GREY, 0.05, 0, 0.1);
  const tr = limb(B, r, new V(0.05, h0 * 0.9, 0), new V(1, -h0 / L * 1.2, 0), L, 0.3, 8, BROWN, GREY2, 0.08, 0, 0.6);
  for (let k = 0; k < 8; k++) { const i = 2 + Math.floor(r() * (tr.length - 2)), a = (r() - .5) * 2.6;
    const br = limb(B, r, tr[i], new V(0.3, Math.cos(a), Math.sin(a)), 0.8 + r() * 1.6, 0.04, 3, GREY, GREY2, 0.5);
    limb(B, r, br[br.length - 1], new V(r() - .5, 0.6, r() - .5), 0.3 + r() * 0.4, 0.012, 2, GREY, GREY2, 0.6); }
  return finish(B);
}
// twiggy dead bush at the waterline: many thin pale-brown stems fanning up and out
export function twigsGeo(seed = 4) {
  const r = mulberry32(seed), B = Builder();
  for (let k = 0; k < 14; k++) { const a = r() * 6.28, d = new V(Math.cos(a) * (0.3 + r() * 0.6), 1, Math.sin(a) * (0.3 + r() * 0.6)), p = new V((r() - .5) * 0.3, -0.05, (r() - .5) * 0.3);
    const st = limb(B, r, p, d, 0.6 + r() * 0.9, 0.012, 3, BROWN, TWIG, 0.5);
    for (let q = 0; q < 2; q++) { const b = r() * 6.28; limb(B, r, st[1 + Math.floor(r() * (st.length - 1))], new V(Math.cos(b), 0.8, Math.sin(b)), 0.2 + r() * 0.3, 0.006, 2, TWIG, TWIG, 0.7); } }
  return finish(B);
}
// grass-material kinds (sway in the wind): straw dry tufts and reeds
export function dryTuftGeo(mobile) { return grassClump({ n: mobile ? 26 : 44, h: 0.75, w: 0.006, segs: mobile ? 3 : 4, spread: 0.22, arch: 0.45, dry: 0.7, heads: mobile ? 0 : 2, seed: 31, base: 0x8a8550, tip: 0xe3d39a }); }
export function reedGeo(mobile) { return grassClump({ n: mobile ? 14 : 24, h: 1.5, w: 0.009, segs: mobile ? 3 : 4, spread: 0.18, arch: 0.1, dry: 0.25, heads: mobile ? 0 : 2, seed: 32, base: 0x5b7438, tip: 0xb9c47c }); }
