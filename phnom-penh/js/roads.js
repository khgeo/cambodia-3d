// Streets as painted ribbons, pavements, raised bridges, and the road graph for traffic.
import * as THREE from 'three';
import { U, dec, Grid, NOISE, clamp, Builder, rgb } from './core.js?v=10';
const WID = { 1: 14, 2: 7, 3: 13, 4: 6.5, 5: 12, 6: 6.5, 7: 10.5, 8: 6, 9: 8.5, 10: 5.5, 11: 6.5, 12: 6.5, 13: 5, 14: 4.2, 15: 6, 16: 3.6, 17: 2.2, 18: 1.6, 19: 2.4 };
export function makeRoads(D, scene) {
  const names = D.names, R = D.r.map(([c, l, w, f, n, p, h]) => { const pts = dec(p), one = !!(f & 1); let W = w > 0 ? w / 10 : l ? l * 3.3 : one && c <= 10 ? Math.max(6.5, WID[c] * 0.72) : WID[c] || 5; W = clamp(W, 1.4, 22); return { c, w: W, one, br: !!(f & 2), n, pts, h: h ? h.map(v => v / 10) : null }; });
  const cells = new Map(), CS = 900, walk = new Map(), seg = new Grid(60), deck = new Builder();
  const cell = (m, x, z) => { const k = Math.floor(x / CS) + ',' + Math.floor(z / CS); let c = m.get(k); if (!c) m.set(k, c = { p: [], u: [], a: [], i: [] }); return c; };
  function ribbon(m, r, w, y, type) { // mitred strip; one quad per segment so each lands in its own cell
    const P = r.pts, n = P.length, L = [], Q = []; let s = 0;
    for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], p = P[i]; let dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; let k = 1; if (i && i < n - 1) { const ex = p[0] - a[0], ez = p[1] - a[1], el = Math.hypot(ex, ez) || 1; k = 1 / Math.max(0.45, Math.abs((ex * dx + ez * dz) / el)); } if (i) s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); L.push(s); Q.push([-dz * w / 2 * k, dx * w / 2 * k]); }
    for (let i = 0; i < n - 1; i++) { const a = P[i], b = P[i + 1], c = cell(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), o = c.p.length / 3, ya = y + (r.h ? r.h[i] : 0), yb = y + (r.h ? r.h[i + 1] : 0);
      c.p.push(a[0] - Q[i][0], ya, a[1] - Q[i][1], a[0] + Q[i][0], ya, a[1] + Q[i][1], b[0] - Q[i + 1][0], yb, b[1] - Q[i + 1][1], b[0] + Q[i + 1][0], yb, b[1] + Q[i + 1][1]);
      c.u.push(-w / 2, L[i], w / 2, L[i], -w / 2, L[i + 1], w / 2, L[i + 1]); for (let k = 0; k < 4; k++) c.a.push(w / 2, type, r.one ? 1 : 0); c.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const node = new Map(), key = p => Math.round(p[0] * 5) + ',' + Math.round(p[1] * 5);
  R.forEach((r, i) => { r.pts.forEach((p, j) => { const k = key(p); let a = node.get(k); if (!a) node.set(k, a = []); a.push([i, j]); }); r.len = 0; for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j]; r.len += Math.hypot(a[0] - b[0], a[1] - b[1]); seg.addBox(Math.min(a[0], b[0]) - r.w / 2, Math.min(a[1], b[1]) - r.w / 2, Math.max(a[0], b[0]) + r.w / 2, Math.max(a[1], b[1]) + r.w / 2, [i, j]); } });
  const order = R.slice().sort((a, b) => b.c - a.c);
  let oi = 0; for (const r of order) { const yr = 0.06 + (20 - r.c) * 0.0028 + (oi++ % 9) * 0.0022; // crossing streets never share a plane
    const t = r.c >= 17 ? 3 : r.c === 16 ? 2 : r.c >= 14 ? 1 : r.c <= 10 ? 0 : 1; if (r.c >= 3 && r.c <= 12 && !r.br) ribbon(walk, r, r.w + (r.c <= 10 ? 5.5 : 2.6), 0.03, 4); r.c >= 17 && !r.br ? ribbon(walk, r, r.w, 0.04, 3) : ribbon(cells, r, r.w, yr, t); }
  // plain asphalt over the middle of junctions, so lane lines stop there
  for (const [, a] of node) { if (a.length < 2) continue; let arms = 0, w = 0, big = 0; for (const [i, j] of a) { const r = R[i]; if (r.br || r.c > 14) continue; arms += j && j < r.pts.length - 1 ? 2 : 1; w = Math.max(w, r.w); if (r.c <= 10) big = 1; } if (arms < 3 || !big) continue; const r = R[a[0][0]], p = r.pts[a[0][1]], c = cell(cells, p[0], p[1]), o = c.p.length / 3, n = 14, rad = w * 0.62; c.p.push(p[0], 0.132, p[1]); c.u.push(0, 0); c.a.push(50, 5, 0); for (let k = 0; k <= n; k++) { const t = k / n * Math.PI * 2; c.p.push(p[0] + Math.cos(t) * rad, 0.132, p[1] + Math.sin(t) * rad); c.u.push(p[0], p[1]); c.a.push(50, 5, 0); if (k) c.i.push(o, o + k + 1, o + k); } }
  const mk = (pass) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.92, polygonOffset: true, polygonOffsetFactor: pass ? -4 : -2, polygonOffsetUnits: pass ? -12 : -6, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.uniforms.uWet = U.wet;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aR; attribute vec2 aU; varying vec3 vR; varying vec2 vU; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = aR; vU = aU; vW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vR; varying vec2 vU; varying vec3 vW; uniform float uWet;\n' + NOISE).replace('#include <color_fragment>', `
        float x = vU.x, W = vR.x, e = W - abs(x), n = fbm(vW.xz * .25), g = vn(vW.xz * 9.), aw = max(fwidth(x), .02); vec3 c; float far = smoothstep(150., 900., distance(cameraPosition, vW));
        if (vR.y < 1.5 || vR.y > 4.5) { c = mix(vec3(.105,.107,.112), vec3(.165,.163,.158), n) * (.88 + .22 * g); if (vR.y > .5 && vR.y < 1.5) c = mix(c, vec3(.27,.262,.245), .45 + .35 * n);
          float pt = smoothstep(.66, .7, vn(vW.xz * .13 + 9.)); c *= 1. - .2 * pt;
          if (vR.y < .5) { float ln = 0.; ln += band(.28, .42, e, aw); if (vR.z < .5) ln += band(-.09, .09, x, aw); float lanes = floor(W * 2. / 3.3 + .3), lw = W * 2. / max(lanes, 1.), q = mod(x + W, lw); float dash = step(.55, fract(vU.y / 9.)); float ed = step(1.2, e); ln += ed * dash * (1. - smoothstep(.07, .07 + aw, min(q, lw - q))) * step(1.5, lanes) * (vR.z < .5 ? step(.5, abs(x)) : 1.);
            vec3 yl = vR.z < .5 && abs(x) < .4 ? vec3(.75,.55,.16) : vec3(.72); c = mix(c, yl, clamp(ln, 0., 1.) * (.62 + .3 * n) * (1. - far)); }
          c = mix(c, vec3(.2,.198,.193), far * .75);
        } else if (vR.y < 2.5) c = mix(vec3(.33,.2,.115), vec3(.42,.27,.16), n) * (.85 + .25 * g);
        else { vec2 t = abs(fract(vW.xz * 1.6) - .5); c = mix(vec3(.36,.33,.3), vec3(.47,.44,.4), n) * (.9 + .15 * g) * (1. - .2 * smoothstep(.44, .49, max(t.x, t.y)) * (1. - far)); if (vR.y > 3.5) c = mix(c, vec3(.58), band(.0, .16, e, aw) * 0.); }
        diffuseColor.rgb = c * mix(1., .55, uWet);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.92, .12 + .5 * smoothstep(.35, .65, vn(vW.xz * .22)), uWet);'); }; return m; };
  const group = new THREE.Group(); scene.add(group);
  for (const [m, pass] of [[walk, 0], [cells, 1]]) { const mt = mk(pass); for (const c of m.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3)); const nn = new Float32Array(c.p.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(c.u, 2)); g.setAttribute('aR', new THREE.Float32BufferAttribute(c.a, 3)); g.setIndex(c.i); const o = new THREE.Mesh(g, mt); o.receiveShadow = true; o.renderOrder = -3 + pass; group.add(o); } }
  // bridges: sides, underside, parapets, piers
  const con = rgb(0xb3aea3), dark = rgb(0x77736a), rail = rgb(0xd8d3c6);
  for (const r of R) { if (!r.br || !r.h || Math.max(...r.h) < 0.4) continue; const P = r.pts; let acc = 0;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, W = r.w / 2 + 0.25, ya = r.h[i], yb = r.h[i + 1];
      for (const s of [-1, 1]) { const A = [a[0] + nx * W * s, a[1] + nz * W * s], B = [b[0] + nx * W * s, b[1] + nz * W * s], I = [a[0] + nx * (W - .25) * s, a[1] + nz * (W - .25) * s], J = [b[0] + nx * (W - .25) * s, b[1] + nz * (W - .25) * s];
        const qd = (p, q, y0, y1, z0, z1, k) => { const v = [[p[0], y0, p[1]], [q[0], z0, q[1]], [q[0], z1, q[1]], [p[0], y1, p[1]]]; deck.quad(...v, k); deck.quad(v[3], v[2], v[1], v[0], k); };
        qd(A, B, Math.max(-3, ya - 1.1), ya + .85, Math.max(-3, yb - 1.1), yb + .85, con); qd(I, J, ya, ya + .85, yb, yb + .85, rail); const v = [[A[0], ya + .85, A[1]], [B[0], yb + .85, B[1]], [J[0], yb + .85, J[1]], [I[0], ya + .85, I[1]]]; s > 0 ? deck.quad(v[3], v[2], v[1], v[0], rail) : deck.quad(...v, rail); }
      const q = (u, y, s) => [u[0] + nx * W * s, y - 1.1, u[1] + nz * W * s]; if (ya > 1.3) deck.quad(q(a, ya, -1), q(b, yb, -1), q(b, yb, 1), q(a, ya, 1), dark);
      acc += l; if (acc > 34 && ya > 3.2) { acc = 0; const an = Math.atan2(-(nz), nx); for (const s of [-1, 1]) deck.cyl(.85, .85, ya + 6, a[0] + nx * W * .55 * s, -7, a[1] + nz * W * .55 * s, dark, 10); deck.at(a[0], ya - 2, a[1], an, b2 => b2.box(r.w * .95, 1, 1.8, 0, 0, 0, dark)); } } }
  const dm = new THREE.Mesh(deck.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })); dm.castShadow = dm.receiveShadow = true; scene.add(dm);
  // nearest road point; opts.max distance, opts.drive for vehicle streets only
  const api = { R, names, node, key, seg, group,
    nearest(x, z, max = 60, drive = false, named = false) { let bd = max, best = null; for (const [i, j] of seg.near(x, z, Math.min(max, 240))) { const r = R[i]; if ((drive && (r.c > 14 || r.c < 3)) || (named && !r.n)) continue; const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = { i, j, r, t, x: px, z: pz, d, dx, dz }; } } return best; },
    height(x, z, y) { let h = 0, on = false; for (const [i, j] of seg.near(x, z, 1)) { const r = R[i]; if (!r.br || !r.h) continue; const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1); if (t < -0.02 || t > 1.02) continue; const d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z), H = r.h[j - 1] + (r.h[j] - r.h[j - 1]) * t; if (d < r.w / 2 + 0.3 && H < y + 1.6 && H >= h) { h = H; on = r; } } return [h, on]; } };
  return api;
}
