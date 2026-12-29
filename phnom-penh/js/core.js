// Shared state, decoding, noise and a small geometry builder.
import * as THREE from 'three';
const LITE = new WeakMap(); export function lite(g, size) { const p = g.attributes.position, key = p; let ix = LITE.get(key); if (!ix) { const m = new Map(), rep = new Uint32Array(p.count), I = g.index, n = I ? I.count : p.count, o = [], seen = new Set(); for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) / size) + ',' + Math.round(p.getY(i) / size) + ',' + Math.round(p.getZ(i) / size); let r = m.get(k); if (r === undefined) m.set(k, r = i); rep[i] = r; } for (let i = 0; i < n; i += 3) { const a = rep[I ? I.getX(i) : i], b = rep[I ? I.getX(i + 1) : i + 1], c = rep[I ? I.getX(i + 2) : i + 2]; if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); o.push(a, b, c); } ix = new THREE.BufferAttribute(p.count > 65535 ? new Uint32Array(o) : new Uint16Array(o), 1); LITE.set(key, ix); } const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(ix); if (!g.boundingSphere) g.computeBoundingSphere(); q.boundingSphere = g.boundingSphere; return q; }
export const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
export const U = { time: { value: 0 }, night: { value: 0 }, wet: { value: 0 }, sun: { value: new THREE.Vector3(0.4, 0.7, 0.5).normalize() }, cam: { value: new THREE.Vector3() }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, detail: { value: 0 } };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t));
export function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hash = (x, z) => { let h = Math.imul(Math.round(x * 7) | 0, 73856093) ^ Math.imul(Math.round(z * 7) | 0, 19349663); h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d); h = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
export function dec(a, s = 0) { const o = []; let x = 0, z = 0; for (let i = s; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o.push([x / 10, z / 10]); } return o; }
export function inRing(r, x, z) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
export const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });

// buckets of anything by square cell
export class Grid {
  constructor(s) { this.s = s; this.m = new Map(); }
  key(i, j) { return (i + 4096) * 8192 + j + 4096; }
  add(x, z, v) { const k = this.key(Math.floor(x / this.s), Math.floor(z / this.s)); const a = this.m.get(k); a ? a.push(v) : this.m.set(k, [v]); }
  addBox(x0, z0, x1, z1, v) { const s = this.s; for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) { const k = this.key(i, j), a = this.m.get(k); a ? a.push(v) : this.m.set(k, [v]); } }
  *near(x, z, r) { const s = this.s; for (let i = Math.floor((x - r) / s); i <= Math.floor((x + r) / s); i++) for (let j = Math.floor((z - r) / s); j <= Math.floor((z + r) / s); j++) { const a = this.m.get(this.key(i, j)); if (a) yield* a; } }
}

const _c = new THREE.Color();
export const rgb = h => { _c.set(h); return [_c.r, _c.g, _c.b]; };
export const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// collects coloured triangles; every shape goes through an optional matrix
export class Builder {
  constructor() { this.p = []; this.c = []; this.m = null; }
  v(x, y, z, c) { if (this.m) { const e = this.m.elements; this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); } else this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); }
  tri(a, b, c, k) { this.v(...a, k); this.v(...b, k); this.v(...c, k); }
  quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  geo(g, k) { const h = g.index ? g.toNonIndexed() : g, P = h.attributes.position; for (let i = 0; i < P.count; i++) this.v(P.getX(i), P.getY(i), P.getZ(i), k); return this; }
  box(w, h, d, x, y, z, k, ry = 0) { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return this.geo(g.translate(x, y + h / 2, z), k); } // y is the bottom
  cyl(r1, r0, h, x, y, z, k, n = 12) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), k); }
  lathe(pts, x, y, z, k, n = 20, sq) { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n); if (sq) g.rotateY(Math.PI / n); return this.geo(g.translate(x, y, z), k); }
  at(x, y, z, ry, fn) { const o = this.m, m = new THREE.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z); this.m = o ? o.clone().multiply(m) : m; fn(this); this.m = o; return this; }
  build(soft = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.computeVertexNormals();
    if (soft) { const N = g.attributes.normal.array, P = this.p, C = this.c, m = new Map(), n = P.length / 3, O = new Float32Array(N.length), K = new Array(n); for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 2000) + '_' + Math.round(P[i * 3 + 1] * 2000) + '_' + Math.round(P[i * 3 + 2] * 2000) + '_' + (C[i * 3] * 99 | 0) + (C[i * 3 + 1] * 99 | 0); K[i] = k; const a = m.get(k); a ? a.push(i) : m.set(k, [i]); } const c = Math.cos(soft); for (let i = 0; i < n; i++) { let x = 0, y = 0, z = 0; const a = N[i * 3], b = N[i * 3 + 1], d = N[i * 3 + 2]; for (const q of m.get(K[i])) { const e = N[q * 3], f = N[q * 3 + 1], h = N[q * 3 + 2]; if (a * e + b * f + d * h > c) { x += e; y += f; z += h; } } const l = Math.hypot(x, y, z) || 1; O[i * 3] = x / l; O[i * 3 + 1] = y / l; O[i * 3 + 2] = z / l; } g.setAttribute('normal', new THREE.BufferAttribute(O, 3)); } return g; }
}
export const NOISE = `float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return .5*vn(p)+.25*vn(p*2.03+7.1)+.15*vn(p*4.1+3.7)+.1*vn(p*8.3+1.3); }
float band(float a, float b, float x, float w){ return smoothstep(a-w, a+w, x) * (1. - smoothstep(b-w, b+w, x)); }\n`;
