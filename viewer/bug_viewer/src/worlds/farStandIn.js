// A place seen from far off, drawn as a few merged meshes. Walt's place is ~775 meshes (garage, office, yard, props, junk, the parked
// cars), each its own draw and each checked by three every frame from anywhere on the map: from the farm valley it cost ~6 fps, from
// the paddock ~4. Past `near` m from the place, the meshes within `placeR` m that look the same (colour, finish, wear) are merged into one
// mesh per look, drawn with one of their own materials; the real ones stay where they are on layer 31 (HIDDEN), which nothing draws
// (the same trick as your car while you drive it, game/carBake.js). Nothing else changes: lights stay (taking a light out of the scene
// rebuilds every shader), groups stay, and `visible` is never touched (the game's own code sets it).
// Left as they are: anything that moves or changes its look (seen between two looks, or later), see-through parts and others carBake
// can't take, instanced sets, and glowing parts (the size cull keeps those at any distance by night). While merged, a few parts are re-checked every frame (still there, still
// shown, same place, same look); any change puts them all back and they are merged again once still. Coming back within `near` m puts
// them back at once. Things that appear later (a customer's car parking) are merged in at the next look round (every `refresh` s).
// docs/PERFORMANCE_WORK.md
import * as THREE from 'three';
import { mergeGeometries, deinterleaveGeometry } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HIDDEN, canBake, lookKey, geoKey, near as same, flipWinding } from '../game/carBake.js';
import { cullK, farLimit, glows } from './sizeCull.js';

/** switch for checking: farStandIn.on = false puts the real meshes back and stops merging (the picture must not change) */
export const farStandIn = { on: true };
if (typeof window !== 'undefined') window.__farStandIn = farStandIn;

const M = new THREE.Matrix4();
/** every mesh that could go in, with its place in root's space, found by walking only shown branches (local matrices, so exact) */
function scan(root, cx, cz, r2, moved, mine) {
  const out = new Map(), stack = [[root, null]];
  while (stack.length) {
    const [o, parentRel] = stack.pop();
    for (const c of o.children) {
      if (!c.visible || c.userData.farStandIn || c.userData.keepLive || c.isLight) continue;
      const rel = parentRel ? M.multiplyMatrices(parentRel, c.matrix).clone() : c.matrix.clone();
      if (c.children.length) stack.push([c, rel]);
      if (!c.isMesh || moved.has(c)) continue;
      if (c.layers.isEnabled(HIDDEN) && !mine?.has(c)) continue;   // another stand-in's (or your car's) part: not ours to take
      const e = rel.elements, dx = e[12] - cx, dz = e[14] - cz; if (dx * dx + dz * dz > r2) continue;
      if (!canBake(c) || glows(c.material)) continue;   // (glowing things the size cull keeps at any distance by night: left as they are)
      if (!c.geometry.boundingSphere) c.geometry.computeBoundingSphere();
      const sc = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
      out.set(c, { rel: e.slice(), geo: c.geometry, mat: c.material, look: lookKey(c.material), cast: c.castShadow, recv: c.receiveShadow, r: c.geometry.boundingSphere.radius * sc });
    }
  }
  return out;
}
/** the part's place in root's space now (null: no longer under root, or a branch above it is hidden) */
function placeNow(o, root) {
  M.copy(o.matrix);
  for (let q = o.parent; q !== root; q = q.parent) { if (!q || !q.visible) return null; M.premultiply(q.matrix); }
  return M.elements;
}

/** size bands (m): the distance out to which the size cull would draw a part sorts it into the first band it is under */
const BANDS = [700, 1800, Infinity];
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap', 'lightMap', 'envMap'];
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** a plain standard material: its colour, roughness and metalness can ride on the vertices of a merged mesh */
const finishable = m => m.type === 'MeshStandardMaterial' && !m.vertexColors && !m.userData.weathered && !own(m, 'onBeforeCompile') && !own(m, 'customProgramCacheKey');
/** lookKey without colour, roughness and metalness */
const baseKey = m => lookKey(m).split('|').filter((_, i) => i !== 1 && i !== 4 && i !== 5).join('|');
/** a part's geometry in root's space, flattened (no index), with position, normal, uv (if the group has maps), and its colour and finish per vertex */
function finishGeometry(src, rel, mat, uv) {
  const T = new THREE.Matrix4().fromArray(rel), g0 = src.index ? src.toNonIndexed() : src, n = g0.attributes.position.count, g = new THREE.BufferGeometry();
  const copy = (a, size) => { const out = new Float32Array(n * size); for (let i = 0; i < n; i++) { out[i * size] = a.getX(i); out[i * size + 1] = a.getY(i); if (size > 2) out[i * size + 2] = a.getZ(i); } return new THREE.BufferAttribute(out, size); };
  g.setAttribute('position', copy(g0.attributes.position, 3));
  if (g0.attributes.normal) g.setAttribute('normal', copy(g0.attributes.normal, 3)); else g.computeVertexNormals();
  if (uv) g.setAttribute('uv', g0.attributes.uv ? copy(g0.attributes.uv, 2) : new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const col = new Float32Array(n * 3), rm = new Float32Array(n * 2), c = mat.color;
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; rm[i * 2] = mat.roughness; rm[i * 2 + 1] = mat.metalness; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('rm', new THREE.BufferAttribute(rm, 2));
  if (g0 !== src) g0.dispose();
  g.applyMatrix4(T); if (T.determinant() < 0) flipWinding(g);
  return g;
}
/** the group's material: the first part's, white, with colour (vertex colours) and roughness / metalness (attribute rm) from each vertex */
function finishMaterial(rep) {
  const m = rep.clone();
  m.color.setRGB(1, 1, 1); m.roughness = 1; m.metalness = 1; m.vertexColors = true; m.userData = { farStandIn: true };
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm;\nvarying vec2 vRM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM = rm;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRM;')
      .replace('#include <roughnessmap_fragment>', THREE.ShaderChunk.roughnessmap_fragment.replace('float roughnessFactor = roughness;', 'float roughnessFactor = vRM.x;'))
      .replace('#include <metalnessmap_fragment>', THREE.ShaderChunk.metalnessmap_fragment.replace('float metalnessFactor = metalness;', 'float metalnessFactor = vRM.y;'));
  };
  m.customProgramCacheKey = () => 'farStandInFinish';
  return m;
}

/**
 * one place: call step(root, camera, dt, gl) each frame (gl: the renderer, to know when the merged meshes' shaders are built). center = [x, z] in root's space; placeR = how far round it counts as the place;
 * near = closer than this the real meshes are drawn (gap: how much further you go before it merges again, so the edge doesn't flicker).
 * Returns the number of merged meshes in place. step.undo() puts the real meshes back, step.dispose() also frees what was built.
 */
export function createFarStandIn({ center, placeR = 120, near = 200, gap = 25, settle = 1, refresh = 20, checksPerFrame = 20, budgetMs = 4, warmMax = 3,
  now = () => performance.now() } = {}) {
  const [cx, cz] = center, r2 = placeR * placeR, moved = new WeakSet(), cache = new Map(), cam = new THREE.Vector3();
  let far = false, first = null, wait = 0, plan = null, warming = null, baked = null, sinceLook = 0, ci = 0;
  const stats = { scans: 0, builds: 0, undos: 0, lastWhy: '' };

  function undo(why) {
    plan = null; first = null; wait = 0;
    if (warming) { for (const { mesh } of warming.merged) mesh.removeFromParent(); warming = null; }
    if (!baked) return;
    for (const o of baked.parts) o.layers.mask = baked.mask.get(o);
    for (const m of baked.merged) m.removeFromParent();
    baked = null; stats.undos++; stats.lastWhy = why || '';
  }
  function dispose() { undo('dispose'); for (const c of cache.values()) free(c); cache.clear(); }

  // parts go together when they look the same apart from colour, roughness and metalness, which the merged mesh carries per vertex
  // (one plain material per group, see finishMaterial); worn parts (the wear pattern's hooks) only with parts that look exactly the same
  // and by how far off the size cull would still draw them (worlds/sizeCull.js): a part too small to see from `near` m is only hidden,
  // the rest go in size bands, each merged mesh drawn out to where the biggest part in it would be
  function planFor(snap) {
    const groups = new Map(), drop = [], k = cullK();
    for (const [o, s] of snap) {
      const lim = k ? farLimit(s.r, k) : Infinity;
      if (lim < near) { drop.push(o); continue; }
      const band = BANDS.findIndex(b => lim < b);
      const key = (finishable(s.mat) ? 'F' + baseKey(s.mat) : 'L' + s.look + '#' + geoKey(s.geo)) + '#' + s.cast + s.recv + '#' + band;
      let g = groups.get(key); if (!g) groups.set(key, (g = { list: [], lim: 0 })); g.list.push(o); g.lim = Math.max(g.lim, lim);
    }
    const todo = [];
    for (const [key, { list, lim }] of groups) todo.push({ list, lim, finish: key[0] === 'F', id: key[0] + list.map(o => { const s = snap.get(o); return o.geometry.uuid + ':' + (key[0] === 'F' ? s.look : '') + ':' + s.rel.map(v => v.toFixed(4)).join(','); }).join(';') });
    return todo.length || drop.length ? { snap, todo, drop, k, i: 0 } : null;
  }
  function build({ list, id, finish }, snap) {
    if (cache.has(id)) return;
    if (!finish) {
      const geos = list.map(o => { const g = o.geometry.clone(), T = new THREE.Matrix4().fromArray(snap.get(o).rel); deinterleaveGeometry(g); g.applyMatrix4(T); if (T.determinant() < 0) flipWinding(g); return g; });
      cache.set(id, { geo: mergeGeometries(geos, false), mat: null }); geos.forEach(g => g.dispose());
    } else {
      const rep = list[0].material, uv = MAPS.some(k => rep[k]);
      const geos = list.map(o => finishGeometry(o.geometry, snap.get(o).rel, o.material, uv));
      cache.set(id, { geo: mergeGeometries(geos, false), mat: finishMaterial(rep) }); geos.forEach(g => g.dispose());
    }
    stats.builds++;
  }
  const free = c => { c?.geo?.dispose(); c?.mat?.dispose(); };
  // the merged meshes go into the scene on the hidden layer first, so their shaders are built in the background (game/shaderWarmup.js)
  // before they are drawn; then swapped in
  function stage(root, p) {
    const merged = [], used = new Set();
    for (const t of p.todo) {
      const c = cache.get(t.id); used.add(t.id); if (!c?.geo) continue;
      const rep = t.list[0], mesh = new THREE.Mesh(c.geo, c.mat || rep.material);
      mesh.name = 'farStandIn'; mesh.userData.farStandIn = t.list.length; mesh.castShadow = rep.castShadow; mesh.receiveShadow = rep.receiveShadow;
      mesh.matrixAutoUpdate = false; mesh.raycast = () => {}; mesh.layers.set(HIDDEN); mesh.userData.limit = t.lim;
      if (!c.mat && Object.prototype.hasOwnProperty.call(rep, 'onBeforeRender')) mesh.onBeforeRender = (...a) => rep.onBeforeRender(...a);   // a worn part's pattern
      root.add(mesh); merged.push({ mesh, list: t.list });
    }
    for (const [id, c] of cache) if (!used.has(id)) { free(c); cache.delete(id); }
    return { p, merged, t: 0 };
  }
  function ready(gl, merged) {
    if (!gl) return true;
    for (const { mesh } of merged) { const prog = gl.properties.get(mesh.material)?.currentProgram; if (!prog || !prog.isReady()) return false; }
    return true;
  }
  function swapIn(root, w) {
    for (const [o, s] of w.p.snap) {   // changed while it was being built? (a part that moved or changed is left out from now on; one gone just drops out)
      const e = placeNow(o, root); const bad = !e || o.layers.isEnabled(HIDDEN) ? 'gone' : !same(e, s.rel) || o.geometry !== s.geo || o.material !== s.mat ? 'changed' : '';   // (hidden meanwhile: another stand-in took it)
      if (bad) { if (bad === 'changed') moved.add(o); for (const { mesh } of w.merged) mesh.removeFromParent(); return null; }
    }
    const merged = [], parts = [], mask = new Map(), hide = o => { mask.set(o, o.layers.mask); o.layers.set(HIDDEN); parts.push(o); };
    for (const { mesh, list } of w.merged) { mesh.layers.set(0); merged.push(mesh); list.forEach(hide); }
    w.p.drop.forEach(hide);   // too small to see from here: drawn by nothing
    return parts.length ? { snap: w.p.snap, merged, parts, mine: new Set(parts), mask, k: w.p.k } : null;
  }
  // a few parts a frame: still under root and shown, same place, same mesh and material, same look
  function check(root) {
    const n = Math.min(checksPerFrame, baked.parts.length);
    for (let k = 0; k < n; k++) {
      const o = baked.parts[ci = (ci + 1) % baked.parts.length], s = baked.snap.get(o);
      if (!o.visible) return 'hidden';
      const e = placeNow(o, root); if (!e) return 'gone';
      if (!same(e, s.rel)) { moved.add(o); return 'moved'; }
      if (o.geometry !== s.geo || o.material !== s.mat || lookKey(o.material) !== s.look) { moved.add(o); return 'look'; }   // a part whose look changes (a lamp) is left out from now on
    }
    return '';
  }

  function step(root, camera, dt, gl) {
    if (!root || !camera || !farStandIn.on) { undo('off'); far = false; return 0; }
    camera.getWorldPosition(cam);
    const d = Math.hypot(cam.x - root.matrixWorld.elements[12] - cx, cam.z - root.matrixWorld.elements[14] - cz);
    far = far ? d > near : d > near + gap;
    if (!far) { undo('near'); return 0; }
    if (baked) {
      const k = cullK(); if (k && baked.k && Math.abs(k / baked.k - 1) > 0.25) { undo('screen'); return 0; }   // a bigger or smaller window: re-sort by size
      const why = check(root); if (why) { undo(why); return 0; }
      for (const m of baked.merged) { const on = d < m.userData.limit; if (on !== m.layers.isEnabled(0)) m.layers.set(on ? 0 : HIDDEN); }
      if ((sinceLook += dt) < refresh) return baked.merged.length;
      sinceLook = 0; stats.scans++;
      const snap = scan(root, cx, cz, r2, moved, baked.mine);
      for (const o of snap.keys()) if (!baked.snap.has(o)) { undo('new'); return 0; }   // something new to take in
      return baked.merged.length;
    }
    if (plan) {
      const t0 = now(); let n = 0;
      while (plan.i < plan.todo.length && (n === 0 || now() - t0 < budgetMs)) { build(plan.todo[plan.i++], plan.snap); n++; }
      if (plan.i < plan.todo.length) return 0;
      warming = stage(root, plan); plan = null;
    }
    if (warming) {
      warming.t += dt;
      if (!ready(gl, warming.merged) && warming.t < warmMax) return 0;
      baked = swapIn(root, warming); warming = null; sinceLook = 0;
      if (!baked) first = null;
      return baked ? baked.merged.length : 0;
    }
    if ((wait -= dt) > 0) return 0;
    stats.scans++;
    const snap = scan(root, cx, cz, r2, moved);
    if (!first) { first = snap; wait = settle; return 0; }   // look twice, `settle` s apart: what moved in between is left out
    for (const [o, s] of snap) { const f = first.get(o); if (f && !same(f.rel, s.rel)) { moved.add(o); snap.delete(o); } }
    first = null;
    plan = planFor(snap); if (!plan) wait = refresh;
    return 0;
  }
  step.undo = undo; step.dispose = dispose; step.stats = stats;
  return step;
}
