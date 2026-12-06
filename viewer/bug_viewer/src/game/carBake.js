// Your own car was ~220 draws a frame (and ~145 more in the sun's shadow), a quarter of the whole frame's, because every part is its
// own mesh with its own copy of its material (so each panel can be painted, chipped and worn on its own) and three draws each one
// separately. While you are in the car nothing is being worked on, so this merges the parts that don't move and look the same (same
// colour, finish, wear) into one mesh per look, drawn with one of their own materials. The parts themselves stay where they are,
// only moved to a layer nothing looks at (HIDDEN: no camera, shadow camera or raycaster sees it). Anything that changes (a chip,
// paint, a part taken off or put on, a lid opened, a part that turns out to move) puts them all back and it is merged again once
// things have been still for a moment; getting out puts them back at once, so picking parts on foot sees the real ones.
// Left as they are: moving parts (wheels, suspension, steering wheel), see-through ones (drawn back to front), and anything with a
// draw hook other than the wear pattern's (weather.js; it is passed on to the merged mesh). docs/PERFORMANCE_WORK.md
import * as THREE from 'three';
import { mergeGeometries, deinterleaveGeometry } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const HIDDEN = 31;
/** switch for checking: carBake.on = false puts the parts back and stops merging (the picture must not change) */
export const carBake = { on: true };
if (typeof window !== 'undefined') window.__carBake = carBake;   // test hook
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap', 'lightMap', 'envMap'];
const PROPS = ['metalness', 'roughness', 'opacity', 'side', 'alphaTest', 'vertexColors', 'flatShading', 'wireframe', 'fog', 'toneMapped', 'depthWrite',
  'depthTest', 'emissiveIntensity', 'envMapIntensity', 'blending', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'colorWrite', 'dithering',
  'aoMapIntensity', 'bumpScale', 'lightMapIntensity', 'visible'];
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** everything about a material that shows: two materials with the same key draw the same */
export function lookKey(m) {
  const c = m.color, e = m.emissive, n = m.normalScale;
  let k = `${m.type}|${c?.r},${c?.g},${c?.b}|${e?.r},${e?.g},${e?.b}|${n?.x},${n?.y}`;
  for (const p of PROPS) k += '|' + m[p];
  for (const p of MAPS) k += '|' + (m[p]?.uuid || '');
  return k + '|' + (m.userData.weathered || '') + '|' + (m.userData.wearRoot || '') + '|' + m.customProgramCacheKey();
}

export function geoKey(g) {
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return null;
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity || !g.attributes.position) return null;
  let k = g.index ? 'i' : 'n';
  for (const n of Object.keys(g.attributes).sort()) { const a = g.attributes[n]; k += `|${n}:${a.itemSize}:${a.normalized}:${(a.isInterleavedBufferAttribute ? a.data : a).array.constructor.name}`; }
  return k;
}

/** can this mesh be merged at all (whatever it looks like): a plain opaque single-material mesh with no draw hooks but the wear pattern's */
export function canBake(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.isBatchedMesh || o.userData.noBake) return false;
  const m = o.material;
  if (!m || Array.isArray(m) || m.type !== 'MeshStandardMaterial' || m.transparent) return false;
  const worn = !!m.userData.weathered;
  if (own(o, 'onBeforeRender') && !worn) return false;
  if (own(m, 'onBeforeCompile') && !worn) return false;
  return geoKey(o.geometry) != null;
}

// the mesh's place in root's space from the local matrices alone (exact, the same every frame for a part that doesn't move)
export function relTo(o, root, out) {
  out.copy(o.matrix);
  for (let q = o.parent; q && q !== root; q = q.parent) out.premultiply(q.matrix);
  return out;
}
export const near = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return false; return true; };

export function flipWinding(g) {
  if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } return; }
  for (const a of Object.values(g.attributes)) {
    const s = a.itemSize, arr = a.array;
    for (let i = 0; i < a.count; i += 3) for (let c = 0; c < s; c++) { const t = arr[(i + 1) * s + c]; arr[(i + 1) * s + c] = arr[(i + 2) * s + c]; arr[(i + 2) * s + c] = t; }
  }
}

/**
 * a merger for one car: call step(root, inCar, dt) each frame. While inCar, every `every` s it looks over root's meshes; once the
 * mergeable ones have looked the same for `settle` s it builds the merged meshes, `budgetMs` a frame, and swaps them in all at once
 * (see the top of this file). What it built is kept, by which parts went into it and where they sit, so getting back in, or a change
 * to one look, rebuilds only what changed. step returns the number of merged meshes in place; step.undo() puts the parts back,
 * step.dispose() also frees what was built (when the car goes away).
 */
export function createCarBake({ every = 0.25, settle = 0.5, budgetMs = 4, now = () => performance.now() } = {}) {
  const moved = new WeakSet(), place = new WeakMap(), fickle = new WeakMap(), m4 = new THREE.Matrix4();
  const cache = new Map();   // which parts, where -> their merged geometry (null: they can't be merged)
  let wait = 0, last = null, still = 0, plan = null, baked = null, out = null;   // plan: being built; baked: { snap, merged, hidden, parts }

  // the parts that could be merged now, with what they look like and where they are
  function scan(root) {
    const snap = new Map();
    root.traverse(o => {
      if (o.userData.carBake) return;
      if (!o.isMesh || moved.has(o) || !canBake(o)) return;
      if (!(o.layers.mask === 1 || baked?.parts.has(o))) return;
      for (let q = o; q && q !== root; q = q.parent) if (!q.visible) return;
      const rel = relTo(o, root, m4).elements.slice(), p = place.get(o);
      if (p && !near(p, rel)) { moved.add(o); return; }
      place.set(o, rel);
      if (fickleOut(o)) return;
      snap.set(o, `${o.geometry.uuid}|${o.material.uuid}|${o.castShadow}|${o.receiveShadow}|${lookKey(o.material)}`);
    });
    return snap;
  }
  // a part whose look keeps changing (a lamp that blinks) is left out: it would undo the merge every time
  function fickleOut(o) { const f = fickle.get(o); return !!f && f.n >= 3 && now() - f.t0 < 20000; }
  function changed(a, b) {
    let diff = a.size !== b.size;
    for (const [o, s] of a) if (b.get(o) !== s) {
      diff = true;
      if (b.has(o)) { let f = fickle.get(o); if (!f || now() - f.t0 > 20000) fickle.set(o, (f = { n: 0, t0: now() })); f.n++; }
    }
    return diff;
  }

  // the parts sorted by look; only looks shared by two or more are worth merging
  function planFor(snap) {
    const groups = new Map();
    for (const [o] of snap) {
      const k = lookKey(o.material) + '#' + geoKey(o.geometry) + '#' + o.castShadow + o.receiveShadow;
      let g = groups.get(k); if (!g) groups.set(k, (g = [])); g.push(o);
    }
    const todo = [];
    for (const list of groups.values()) if (list.length > 1) todo.push({ list, id: list.map(o => o.geometry.uuid + ':' + place.get(o).join(',')).join(';') });
    return todo.length ? { snap, todo, i: 0 } : null;
  }
  function build({ list, id }) {
    if (cache.has(id)) return;
    const geos = list.map(o => {
      const g = o.geometry.clone(), M = new THREE.Matrix4().fromArray(place.get(o));
      deinterleaveGeometry(g);   // models often keep position and normal side by side in one buffer; merging wants them apart
      g.applyMatrix4(M); if (M.determinant() < 0) flipWinding(g);
      return g;
    });
    cache.set(id, mergeGeometries(geos, false)); geos.forEach(g => g.dispose());
  }
  function swapIn(root, p) {
    const merged = [], hidden = [], used = new Set();
    for (const { list, id } of p.todo) {
      const geo = cache.get(id); used.add(id);
      if (!geo) continue;
      const rep = list[0], mesh = new THREE.Mesh(geo, rep.material);
      mesh.name = 'carBake'; mesh.userData.carBake = list.length;
      mesh.castShadow = rep.castShadow; mesh.receiveShadow = rep.receiveShadow;
      mesh.raycast = () => {};
      if (own(rep, 'onBeforeRender')) mesh.onBeforeRender = (...a) => rep.onBeforeRender(...a);   // the wear pattern follows its car
      root.add(mesh); merged.push(mesh);
      for (const o of list) { hidden.push([o, o.layers.mask]); o.layers.set(HIDDEN); }
    }
    for (const [id, g] of cache) if (!used.has(id)) { g?.dispose(); cache.delete(id); }
    return merged.length ? { snap: p.snap, merged, hidden, parts: new Set(hidden.map(h => h[0])) } : null;
  }

  function undo() {
    plan = null;
    if (!baked) return;
    for (const [o, mask] of baked.hidden) o.layers.mask = mask;
    for (const m of baked.merged) m.removeFromParent();
    baked = null;
  }
  function dispose() { undo(); for (const g of cache.values()) g?.dispose(); cache.clear(); }
  const count = () => baked ? baked.merged.length : 0;

  function step(root, inCar, dt) {
    if (!root || !inCar || !carBake.on) { undo(); last = null; still = 0; wait = 0; return 0; }
    if (out && out !== root) { dispose(); last = null; still = 0; }
    out = root;
    if (plan) {
      const t0 = now(); let n = 0;
      while (plan.i < plan.todo.length && (n === 0 || now() - t0 < budgetMs)) { build(plan.todo[plan.i++]); n++; }
      if (plan.i < plan.todo.length) return 0;
      const p = plan; plan = null;
      root.updateMatrixWorld(true);
      const snap = scan(root);   // still the same as when it started?
      if (changed(p.snap, snap)) { last = snap; still = 0; return 0; }
      baked = swapIn(root, p); wait = every;
      if (!baked) still = -Infinity;   // nothing could be merged: don't try again till something changes
      return count();
    }
    if ((wait -= dt) > 0) return count();
    wait = every;
    root.updateMatrixWorld(true);
    const snap = scan(root);
    if (baked) {
      if (!changed(baked.snap, snap)) return count();
      undo(); last = snap; still = 0; return 0;
    }
    if (last && !changed(last, snap)) still += every; else still = 0;
    last = snap;
    if (still >= settle) { plan = planFor(snap); if (!plan) still = -Infinity; }
    return 0;
  }
  step.undo = undo; step.dispose = dispose;
  return step;
}
