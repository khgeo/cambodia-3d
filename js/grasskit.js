// Grass clumps for the near-camera grass: real curved blades (several segments, tapering to a point), not flat cards.
// Kinds, after reference grass sets: tall upright tufts with a few arching blades and seed heads, medium meadow clumps,
// low creeping grass with blades lying on the ground and curling up at the tips, plus small wildflower clumps.
import * as THREE from 'three';
import { mulberry32 } from './geo.js?v=128';

const C = h => new THREE.Color(h);
function finish(pos, col, idx) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeVertexNormals(); const n = g.attributes.normal; // bias normals up so thin blades light like a lawn, not like paper
  for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(n.getX(i), Math.abs(n.getY(i)) + 0.9, n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}

/* one clump: n blades from a small disc.
   o: { n, h (m), w (half width, m), segs, spread (disc radius), lie (share of lying blades), arch (share of arching blades),
        base, tip, dry (share of blades with dry straw tips), heads (seed heads per clump), seed } */
export function grassClump(o) {
  const r = mulberry32(o.seed || 1), pos = [], col = [], idx = [], S = o.segs || 4, cb = C(o.base || 0x4f7330), ct = C(o.tip || 0xb9d57a), dry = C(0xc8b06a);
  const push = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (let b = 0; b < o.n; b++) {
    const a = r() * 6.2832, rr = Math.sqrt(r()) * (o.spread || 0.08), x0 = Math.cos(a) * rr, z0 = Math.sin(a) * rr;
    const az = r() * 6.2832, lying = r() < (o.lie || 0), arch = !lying && r() < (o.arch || 0.2);
    const H = o.h * (lying ? 0.9 + r() * 0.5 : 0.55 + r() * 0.6), w = o.w * (0.7 + r() * 0.6);
    let tilt = lying ? 1.15 + r() * 0.3 : (arch ? 0.25 + r() * 0.3 : r() * 0.3); // radians from vertical
    const bendTot = lying ? -0.35 - r() * 0.5 : arch ? 0.9 + r() * 0.9 : 0.1 + r() * 0.35; // lying blades curl up at the tip, arching ones fall over
    const twist = (r() - 0.5) * 0.8, shade = 0.85 + r() * 0.3, dried = r() < (o.dry || 0.08), hue = r();
    const cB = cb.clone().multiplyScalar(shade), cT = (dried ? dry : ct).clone().lerp(cb, hue * 0.25).multiplyScalar(shade);
    let x = x0, y = 0, z = z0; const seg = H / S, row = [];
    for (let s = 0; s <= S; s++) {
      const t = s / S, ww = w * Math.pow(1 - t, 0.75) * (s === S ? 0 : 1) + (s === 0 ? w * 0.15 : 0);
      const sa = az + Math.PI / 2 + twist * t, sx = Math.cos(sa) * ww, sz = Math.sin(sa) * ww, c = cB.clone().lerp(cT, Math.pow(t, 0.8));
      row.push(s === S ? [push(x, y, z, c)] : [push(x - sx, y, z - sz, c), push(x + sx, y, z + sz, c)]);
      if (s < S) { const ang = tilt + bendTot * t; x += Math.cos(az) * Math.sin(ang) * seg; z += Math.sin(az) * Math.sin(ang) * seg; y = Math.max(0.004, y + Math.cos(ang) * seg); }
    }
    for (let s = 0; s < S; s++) { const A = row[s], B = row[s + 1];
      if (B.length === 1) idx.push(A[0], A[1], B[0]); else idx.push(A[0], A[1], B[1], A[0], B[1], B[0]); }
  }
  // seed heads: a thin stalk taller than the leaves with drooping spikelets (panicle), straw-green
  for (let k = 0; k < (o.heads || 0); k++) {
    const x0 = (r() - 0.5) * 0.06, z0 = (r() - 0.5) * 0.06, Hs = o.h * (1.2 + r() * 0.5), lean = (r() - 0.5) * 0.25, az = r() * 6.28, sc = C(0x9fb35c), hc = C(r() < 0.5 ? 0xc9b97a : 0xa9a466);
    const top = [x0 + Math.cos(az) * lean * Hs, Hs, z0 + Math.sin(az) * lean * Hs], ww = 0.0025;
    const s0 = push(x0 - ww, 0, z0, sc), s1 = push(x0 + ww, 0, z0, sc), s2 = push(top[0], top[1], top[2], sc); idx.push(s0, s1, s2);
    for (let q = 0; q < 9; q++) { const t = 0.72 + 0.28 * q / 8, px = x0 + (top[0] - x0) * t, py = Hs * t, pz = z0 + (top[2] - z0) * t, ba = r() * 6.28, L = 0.03 + 0.05 * (1 - (t - 0.72) / 0.28);
      const ex = px + Math.cos(ba) * L, ez = pz + Math.sin(ba) * L, ey = py - L * 0.6, sw = 0.006;
      const a1 = push(px, py, pz, hc), a2 = push(ex - Math.sin(ba) * sw, ey, ez + Math.cos(ba) * sw, hc), a3 = push(ex + Math.sin(ba) * sw, ey, ez - Math.cos(ba) * sw, hc); idx.push(a1, a2, a3); }
  }
  return finish(pos, col, idx);
}

// wildflowers: kind 'yellow' = a few buttercup-like stems with 5-petal cups; 'white' = umbels of tiny white florets
export function flowerClump(kind, seed) {
  const r = mulberry32(seed || 3), pos = [], col = [], idx = [], push = (x, y, z, c) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const stem = C(0x5d7d34), leaf = C(0x557a2e), Y = C(0xf2c21b), Yc = C(0xd9901a), W = C(0xf4f2e8), Wc = C(0xdcdcc8);
  const n = kind === 'yellow' ? 5 + Math.floor(r() * 3) : 3 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, rr = r() * 0.12, x0 = Math.cos(a) * rr, z0 = Math.sin(a) * rr, H = kind === 'yellow' ? 0.3 + r() * 0.25 : 0.45 + r() * 0.3, lx = (r() - 0.5) * 0.12, lz = (r() - 0.5) * 0.12;
    const tx = x0 + lx, tz = z0 + lz, w = 0.003; const s0 = push(x0 - w, 0, z0, stem), s1 = push(x0 + w, 0, z0, stem), s2 = push(tx, H, tz, stem); idx.push(s0, s1, s2);
    // two small leaves on the stem
    for (let q = 0; q < 2; q++) { const t = 0.2 + 0.25 * q, px = x0 + lx * t, py = H * t, pz = z0 + lz * t, la = r() * 6.28, L = 0.06;
      const l1 = push(px, py, pz, leaf), l2 = push(px + Math.cos(la) * L - Math.sin(la) * 0.015, py + 0.02, pz + Math.sin(la) * L + Math.cos(la) * 0.015, leaf), l3 = push(px + Math.cos(la) * L + Math.sin(la) * 0.015, py + 0.02, pz + Math.sin(la) * L - Math.cos(la) * 0.015, leaf); idx.push(l1, l2, l3); }
    if (kind === 'yellow') { const R = 0.03 + r() * 0.012, c0 = push(tx, H + 0.004, tz, Yc), ring = [];
      for (let p = 0; p < 10; p++) { const pa = p / 10 * 6.2832, rad = p % 2 ? R * 0.55 : R; ring.push(push(tx + Math.cos(pa) * rad, H + 0.006 + (p % 2 ? 0 : 0.006), tz + Math.sin(pa) * rad, Y)); }
      for (let p = 0; p < 10; p++) idx.push(c0, ring[p], ring[(p + 1) % 10]);
    } else { for (let f = 0; f < 22; f++) { const fa = r() * 6.28, fr = Math.sqrt(r()) * 0.075, fx = tx + Math.cos(fa) * fr, fz = tz + Math.sin(fa) * fr, fy = H + 0.012 - fr * 0.3, s = 0.014, c = r() < 0.8 ? W : Wc;
      const q1 = push(fx - s, fy, fz, c), q2 = push(fx + s, fy, fz - s * 0.5, c), q3 = push(fx, fy + 0.002, fz + s, c); idx.push(q1, q2, q3); } }
  }
  return finish(pos, col, idx);
}

// the near / far clump set used by GrassField
export function grassKit(mobile) {
  const q = mobile ? 0.6 : 1, n = v => Math.max(4, Math.round(v * q));
  return {
    tall: grassClump({ n: n(22), h: 0.55, w: 0.0055, segs: mobile ? 3 : 5, spread: 0.1, arch: 0.25, dry: 0.12, heads: mobile ? 0 : 1, seed: 11, base: 0x3f6a28, tip: 0xa6c967 }),
    mid: grassClump({ n: n(22), h: 0.32, w: 0.005, segs: mobile ? 3 : 4, spread: 0.14, arch: 0.2, dry: 0.06, seed: 12, base: 0x456f2b, tip: 0xadcd6e }),
    low: grassClump({ n: n(26), h: 0.2, w: 0.005, segs: 3, spread: 0.2, lie: 0.65, dry: 0.04, seed: 13, base: 0x426d2a, tip: 0x9cc260 }),
    far: grassClump({ n: 9, h: 0.42, w: 0.011, segs: 2, spread: 0.12, arch: 0.2, seed: 5, base: 0x557a33, tip: 0xc4d886 }),
    yellow: flowerClump('yellow', 21), white: flowerClump('white', 22)
  };
}
