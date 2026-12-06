// The ground far off in blocks. The terrain streams as 300 m tiles (worlds/County.jsx StreamTerrain), each its own mesh: ~150-230 of
// them drawn every frame, the most draws of any one thing in the frame. Past ~1.2 km nothing about a coarse tile changes as you drive,
// so this draws each 4 x 4 block of them (1.2 km square) as one mesh, built from the tiles' own geometry and drawn with the same
// material (no new shader). The tiles themselves stay where they are on layer 31 (HIDDEN), which nothing draws, so the streaming code
// carries on as before (it sets their `visible`, adds, drops and refines them); a block is rebuilt when the set of its tiles that would
// be drawn changes (a tile streams in or out, night shortens the view), at most `perFrame` blocks a frame. Near blocks are left as
// tiles (fine tiles come and go there). docs/PERFORMANCE_WORK.md
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HIDDEN } from '../game/carBake.js';

/** switch for checking: groundBlocks.on = false draws the tiles one by one again (the picture must not change) */
export const groundBlocks = { on: true };
if (typeof window !== 'undefined') window.__groundBlocks = groundBlocks;

/**
 * step(group, tiles, p, tile) once a frame after the streaming has set the tiles' visibility. tiles: Map of { ix, iz, lo, hi } (lo / hi
 * meshes, children of group); p = { x, z } where you are; tile = tile size (m); half = how far the grid's 0 is from the map's middle.
 * A block merges once its middle is more than `from` m from you and comes apart under `to` m. Returns the number of block meshes.
 */
export function createGroundBlocks({ block = 4, from = 1300, to = 1100, perFrame = 1 } = {}) {
  const blocks = new Map();   // block key -> { sig, mesh, members }
  const undoBlock = (k, b) => { for (const m of b.members) m.layers.set(0); b.mesh?.removeFromParent(); b.mesh?.geometry.dispose(); blocks.delete(k); };
  function step(group, tiles, p, tile, half) {
    if (!groundBlocks.on) { for (const [k, b] of blocks) undoBlock(k, b); return 0; }
    const want = new Map(), span = tile * block;
    for (const t of tiles.values()) {
      if (!t.lo || t.hi || !t.lo.visible || t.lo.parent !== group) continue;   // only coarse tiles that would be drawn
      const bx = Math.floor(t.ix / block), bz = Math.floor(t.iz / block), k = bx + ',' + bz;
      let w = want.get(k); if (!w) want.set(k, (w = { bx, bz, list: [] })); w.list.push(t.lo);
    }
    // which blocks are far enough to merge (with a margin so the edge doesn't flicker)
    for (const [k, w] of want) {
      const cx = -half + (w.bx + 0.5) * span, cz = -half + (w.bz + 0.5) * span, d = Math.hypot(cx - p.x, cz - p.z);
      if (!(d > from || (blocks.has(k) && d > to)) || w.list.length < 2) want.delete(k);
    }
    for (const [k, b] of blocks) {   // gone, too near, or its tiles changed: tiles back now
      const w = want.get(k);
      if (!w || sigOf(w.list) !== b.sig) undoBlock(k, b);
    }
    let built = 0;
    for (const [k, w] of want) {
      if (blocks.has(k)) continue;
      if (built >= perFrame) break;
      const geo = mergeGeometries(w.list.map(m => m.geometry), false); if (!geo) continue;
      const mesh = new THREE.Mesh(geo, w.list[0].material); mesh.receiveShadow = w.list[0].receiveShadow; mesh.castShadow = w.list[0].castShadow;
      mesh.name = 'groundBlock'; mesh.userData.groundBlock = w.list.length; mesh.matrixAutoUpdate = false; mesh.raycast = () => {};
      group.add(mesh); for (const m of w.list) m.layers.set(HIDDEN);
      blocks.set(k, { sig: sigOf(w.list), mesh, members: w.list }); built++;
    }
    return blocks.size;
  }
  step.dispose = () => { for (const [k, b] of blocks) undoBlock(k, b); };
  return step;
}
const sigOf = list => list.map(m => m.geometry.uuid).sort().join(',');
