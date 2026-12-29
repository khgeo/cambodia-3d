// node tools/statues.mjs : carves the museum's figures (sculpt.mjs) and packs them into data/statues.bin.gz. Needs the three package.
import { figure } from './sculpt.mjs';
import { writeFileSync } from 'fs';
import { gzipSync } from 'zlib';
import { fileURLToPath } from 'url';
const ids = ['garuda', 'vishnu', 'harihara', 'jaya', 'leper', 'wrestle', 'ganesha', 'buddha', 'court', 'deva'], H = [], parts = [];
for (const id of ids) { const P = [], N = [], A = [], I = []; for (const g of figure(id)) { const map = new Map(), o = i => { let k = map.get(i); if (k === undefined) { map.set(i, k = P.length / 3); for (let c = 0; c < 3; c++) { P.push(Math.round(g.pos[i * 3 + c] * 4000)); N.push(Math.round(g.nor[i * 3 + c] * 127)); } A.push(Math.round(g.ao[i] * 255)); } return k; }; for (const i of g.idx) I.push(o(i)); }
  const nv = P.length / 3, b = Buffer.alloc(nv * 10 + I.length * 2); let p = 0; for (let c = 0; c < 3; c++) { let q = 0; for (let i = 0; i < nv; i++, p += 2) { b.writeInt16LE(P[i * 3 + c] - q, p); q = P[i * 3 + c]; } } for (let c = 0; c < 3; c++) for (let i = 0; i < nv; i++) b.writeInt8(N[i * 3 + c], p++); for (const a of A) b.writeUInt8(a, p++); let q = 0; for (const i of I) { b.writeInt16LE(i - q, p); p += 2; q = i; } H.push([id, nv, I.length]); parts.push(b); }
const h = Buffer.from(JSON.stringify(H)), n = Buffer.alloc(4); n.writeUInt32LE(h.length); const z = gzipSync(Buffer.concat([n, h, ...parts]), { level: 9 }); writeFileSync(process.argv[2] || fileURLToPath(new URL('../data/statues.bin.gz', import.meta.url)), z); console.log(H.map(x => x.join(' ')).join('\n'), z.length);
