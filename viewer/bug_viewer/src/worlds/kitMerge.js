// A model file's parts drawn as few meshes. GlbKit (worlds/GlbKit.jsx) draws each mesh in a GLB as its own instanced mesh: one draw per
// part (two with the sun's shadow), however many copies. The Proving Grounds models (ChatGPT's PG_*.glb) have no textures, and their
// materials differ only in colour, metalness and roughness, so the parts that share everything but the colour are merged into one mesh,
// the colour moved into the vertices (vertexColors): the team hauler goes from ~19 meshes to 4, the pit garage row from 20 to 1. The
// picture doesn't change (the colour was flat over each part anyway). Parts that light up at night, see-through parts and textured parts
// are left on their own. docs/PERFORMANCE_WORK.md
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** what must match for two parts to share one material (everything but the colour); null: never merge this part */
export function mergeKey(pt) {
  const m = pt.mat;
  if (pt.lit || pt.glass || m.transparent || m.map || m.alphaMap || m.normalMap || m.emissiveMap || m.alphaTest > 0) return null;
  const e = m.emissive ? m.emissive.getHexString() + ':' + m.emissiveIntensity : '-';
  return [m.type, pt.tinted ? 'tint' : 'plain', m.metalness, m.roughness, m.side, m.flatShading, e, m.wireframe, m.opacity].join('|');
}

/** the part's geometry with a vertex colour of its material's colour (times any vertex colour the material already used) */
function painted(pt, keep) {
  const g = pt.geo.clone(), n = g.getAttribute('position').count, c = pt.mat.color, had = pt.mat.vertexColors && g.getAttribute('color');
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r * (had ? had.getX(i) : 1); col[i * 3 + 1] = c.g * (had ? had.getY(i) : 1); col[i * 3 + 2] = c.b * (had ? had.getZ(i) : 1);
  }
  for (const k of Object.keys(g.attributes)) if (!keep.has(k)) g.deleteAttribute(k);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
  g.clearGroups();
  return g;
}

/**
 * parts: [{ geo, mat, tinted, lit, glass }] (GlbKit's, geometry already in model space) -> the same shape of list, parts that can share a
 * material merged. A merged part's material is a clone of its first part's with colour white and vertexColors on; tinted stays tinted
 * (the copies' tint multiplies the vertex colour, which is white for a tinted part since GlbKit set its colour white).
 */
export function mergeKitParts(parts) {
  const groups = new Map(), out = [];
  for (const pt of parts) {
    const k = mergeKey(pt);
    if (k === null) { out.push(pt); continue; }
    let g = groups.get(k); if (!g) { groups.set(k, (g = [])); out.push(g); } g.push(pt);
  }
  return out.map(g => {
    if (!Array.isArray(g)) return g;
    if (g.length === 1) return g[0];
    const keep = new Set(Object.keys(g[0].geo.attributes).filter(k => k !== 'color' && g.every(p => p.geo.getAttribute(k))));
    const geo = mergeGeometries(g.map(p => painted(p, keep)), false);
    if (!geo) return g;   // couldn't merge (attribute sizes differ): leave them as they were
    geo.computeBoundingSphere();
    const mat = g[0].mat.clone(); mat.color.set('#ffffff'); mat.vertexColors = true; mat.name = g.map(p => p.mat.name).join('+');
    return { geo, mat, tinted: g[0].tinted, lit: false, glass: false, merged: g.length };
  }).flat();
}
