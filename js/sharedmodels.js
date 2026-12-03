// Models sent from Rupa 3D (https://khgeo.github.io/rupa-3d/). Both apps live on khgeo.github.io, so they share this
// browser's IndexedDB: Rupa writes { id, name, created, faces, height, thumb, glb } and Cambodia 3D lists and places them.
// Models stay in this browser on this computer; to put one on the public map, add the GLB to the repo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DB = 'khgeo-shared', STORE = 'models';
function open() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no IndexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(STORE, mode), s = t.objectStore(STORE), q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
// list without the GLB bytes (newest first)
export async function listModels() {
  try { const all = await tx('readonly', s => s.getAll()); return (all || []).map(({ glb, ...m }) => m).sort((a, b) => (b.created || 0) - (a.created || 0)); }
  catch (e) { console.warn('shared models', e); return []; }
}
export const getModel = id => tx('readonly', s => s.get(id));
export const deleteModel = id => tx('readwrite', s => s.delete(id));

// loaded models, ready to clone: id → Promise<THREE.Group|null>
const cache = new Map();
export function loadShared(id) {
  if (!cache.has(id)) cache.set(id, (async () => {
    const rec = await getModel(id); if (!rec || !rec.glb) return null;
    const g = await new GLTFLoader().parseAsync(rec.glb, '');
    const root = g.scene; root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { if (m.alphaTest > 0 || m.transparent) { m.alphaTest = Math.max(m.alphaTest, 0.5); m.transparent = false; m.side = THREE.DoubleSide; } } } });
    root.userData.sharedModel = id; return root;
  })().catch(e => { console.warn('shared model', id, e); return null; }));
  return cache.get(id);
}
// a placed copy (geometry and materials are shared with the template; mark them so rebuilds don't dispose them)
export function placeCopy(template) {
  const c = template.clone(true); c.traverse(o => { o.userData.shared = true; }); return c;
}
