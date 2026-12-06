// Models made with Rupa 3D Studio (https://khgeo.github.io/rupa-3d/), exported as GLB in metres with the base at 0:
// rice hills at each growth stage (drawn near the camera) cashew, mango, tamarind and sugar palm trees from young to old (Digitize → Tree / Orchard).
// Each model is merged into one geometry per material, given wind (the whole plant sways together, the base stays put)
// and drawn as instances. Loading is lazy; until a model is ready the old procedural plants are used.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BASE = 'models/rupa/', MODEL_V = 6; // bump when the GLB files are replaced, so browsers fetch the new ones
// rice stage kinds of the scene (RICE_SPEC) → Rupa rice model
export const RUPA_RICE = { germ: 'rice_germ', leaf: 'rice_leaf', tiller: 'rice_tiller', elong: 'rice_elong', boot: 'rice_boot', flower: 'rice_flower', milk: 'rice_milk', mature: 'rice_mature', stubble: 'rice_stubble',
  seedling: 'rice_tiller', vegetative: 'rice_elong', ripe: 'rice_mature' };
// tree kinds → model variants (each planted tree picks one, so an orchard is not a row of clones)
export const RUPA_TREES = {
  cashew: ['cashew_adult_a', 'cashew_adult_b', 'cashew_adult_c'],
  cashewYoung: ['cashew_young_a', 'cashew_young_b'],
  cashewOld: ['cashew_old_a', 'cashew_adult_b'],
  mango: ['mango_adult_a', 'mango_adult_b'],
  mangoYoung: ['mango_young_a'],
  mangoOld: ['mango_old_a', 'mango_adult_a'],
  tamarind: ['tamarind_adult_a'],
  tamarindYoung: ['tamarind_young_a'],
  tamarindOld: ['tamarind_old_a'],
  thnot: ['sugarpalm_adult_a'],
  thnotYoung: ['sugarpalm_young_a'],
  thnotOld: ['sugarpalm_old_a'],
  cocoD: ['coconut_adult_a'],
  cocoDYoung: ['coconut_young_a'],
  cocoDOld: ['coconut_old_a'],
  shadeT: ['shade_a'],
  diptT: ['dipt_a'],
  neemT: ['neem_a'],
  rainT: ['raintree_a'],
};
export const isRupaTree = k => !!RUPA_TREES[k];
// crops on lots by land use (Field Boundaries → Land owners): models for young and grown plants
export const RUPA_CROPS = {
  Cassava: { young: ['cassava_young'], grown: ['cassava_mid_a', 'cassava_mid_b', 'cassava_tall_a', 'cassava_tall_b'] },
  Vegetables: { young: ['bokchoy_young'], grown: ['bokchoy_a', 'bokchoy_b'] },
};

const cache = new Map(), failed = new Set();
let loader = null;
// sway: more at the top, each plant in its own rhythm; amp scales the sway (rice ~1, trees less per metre of height)
function windMat(m, wind, amp, key) {
  m.onBeforeCompile = sh => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 wp = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#else
vec3 wp = vec3(0.0);
#endif
float wh = max(position.y, 0.0) * ${amp.toFixed(3)}, wph = wp.x * 0.11 + wp.z * 0.07, gust = 0.6 + 0.4 * sin(uWind * 0.35 + wp.x * 0.004);
transformed.x += (sin(uWind * 1.3 + wph) * 0.025 + sin(uWind * 3.1 + wph * 1.7) * 0.008) * wh * gust;
transformed.z += (sin(uWind * 1.1 + wph * 1.3) * 0.018 + cos(uWind * 2.9 + wph) * 0.007) * wh * gust;`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}
async function build(name, wind) {
  loader = loader || new GLTFLoader();
  const g = await loader.loadAsync(BASE + name + '.glb?v=' + MODEL_V), sc = g.scene; sc.updateMatrixWorld(true);
  const isRice = name.startsWith('rice'), crop = /^(cassava|bokchoy)/.test(name), amp = isRice ? 1 : name.startsWith('cassava') ? 0.5 : name.startsWith('bokchoy') ? 0.25 : 0.35, byMat = new Map();
  sc.traverse(o => {
    if (!o.isMesh) return; const mats = Array.isArray(o.material) ? o.material : [o.material];
    const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
    for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) geo.deleteAttribute(a);
    const mt = mats[0], k = mt.name || mt.uuid; if (!byMat.has(k)) byMat.set(k, { src: mt, gs: [] }); byMat.get(k).gs.push(geo);
  });
  const parts = [], box = new THREE.Box3();
  for (const [k, { src, gs }] of byMat) {
    if (/^(water|soil)$/i.test(k)) continue;
    let geo = gs.length > 1 ? mergeGeometries(gs) : gs[0]; if (!geo) continue;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const alpha = src.alphaTest > 0 || src.transparent, leafy = alpha || /leav|leaf|panicle/i.test(k);
    if (leafy && (isRice || crop)) { const N = geo.attributes.normal; for (let i = 0; i < N.count; i++) { const v = new THREE.Vector3(N.getX(i), Math.abs(N.getY(i)) + 0.5, N.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y, v.z); } } // soft, sky-lit blades
    const m = new THREE.MeshStandardMaterial({ map: src.map || null, normalMap: src.normalMap || null, color: src.color ? src.color.clone() : 0xffffff, vertexColors: !!geo.attributes.color,
      roughness: Math.max(0.6, src.roughness ?? 0.85), metalness: 0, alphaTest: alpha ? 0.5 : 0, side: THREE.DoubleSide });
    windMat(m, wind, amp, 'rupa-' + name.split('_')[0] + (alpha ? '-a' : ''));
    const depth = windMat(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: alpha ? src.map : null, alphaTest: alpha ? 0.5 : 0 }), wind, amp, 'rupa-depth-' + name.split('_')[0] + (alpha ? 'a' : ''));
    geo.computeBoundingBox(); box.union(geo.boundingBox); parts.push({ geo, mat: m, depth, leafy });
  }
  if (!parts.length) throw new Error('empty model ' + name);
  return { name, parts, size: box.getSize(new THREE.Vector3()) };
}
// promise of a model (null if it could not be loaded)
export function loadRupa(name, wind) {
  if (!cache.has(name)) cache.set(name, build(name, wind).then(m => (cache.set(name, m), m)).catch(e => { console.warn('Rupa model', name, e); failed.add(name); cache.delete(name); return null; }));
  const v = cache.get(name); return v instanceof Promise ? v : Promise.resolve(v);
}
// the model if it is already loaded, else null (and start loading it unless it failed before)
export function rupaReady(name, wind) {
  const v = cache.get(name); if (v && !(v instanceof Promise)) return v;
  if (!v && !failed.has(name)) loadRupa(name, wind); return null;
}
export const rupaFailed = name => failed.has(name);
// instanced meshes for one model (one per material)
export function rupaInstances(model, n, { cast = true, receive = true } = {}) {
  return model.parts.map(p => { const m = new THREE.InstancedMesh(p.geo, p.mat, n); m.customDepthMaterial = p.depth; m.castShadow = cast; m.receiveShadow = receive; m.userData.shared = true; return m; });
}
