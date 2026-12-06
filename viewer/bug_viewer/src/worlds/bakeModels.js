// Static model copies baked into one mesh: each copy's parts moved into place and merged, the materials' colours carried on the
// vertices, so a whole group of buildings is one draw (World plan G: the rest stops). Only plain-coloured models (no textures,
// nothing see-through): the merged mesh is drawn with one vertex-coloured material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * scenes: { file: THREE.Object3D } (each GLB's scene); copies: [{ file, x, y, z, ry }].
 * Returns one BufferGeometry (position, normal, color) or null when there is nothing to bake.
 */
export function bakeModels(scenes, copies) {
  const parts = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  const meshesOf = new Map();
  for (const t of copies) {
    let meshes = meshesOf.get(t.file);
    if (!meshes) { const root = scenes[t.file]; meshes = []; root.updateMatrixWorld(true); root.traverse(o => { if (o.isMesh) meshes.push(o); }); meshesOf.set(t.file, meshes); }
    m.compose(new THREE.Vector3(t.x, t.y, t.z), q.setFromAxisAngle(Y, t.ry || 0), one);
    for (const o of meshes) {
      const g0 = o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(m);
      for (const k of Object.keys(g0.attributes)) if (k !== 'position' && k !== 'normal') g0.deleteAttribute(k);
      const g = g0.index ? g0.toNonIndexed() : g0, n = g.attributes.position.count, col = new Float32Array(n * 3);
      c.copy(o.material.color);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      parts.push(g);
    }
  }
  if (!parts.length) return null;
  const out = mergeGeometries(parts); out.computeBoundingSphere(); return out;
}
