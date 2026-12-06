import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGroundBlocks, groundBlocks } from './groundBlocks.js';
import { HIDDEN } from '../game/carBake.js';

const TILE = 300, HALF = 3000, mat = new THREE.MeshStandardMaterial();
function grid(group, n = 20) {   // n x n coarse tiles, geometry already in place (as the streaming builds them)
  const tiles = new Map();
  for (let iz = 0; iz < n; iz++) for (let ix = 0; ix < n; ix++) {
    const g = new THREE.PlaneGeometry(TILE, TILE, 2, 2).rotateX(-Math.PI / 2).translate(-HALF + (ix + 0.5) * TILE, 0, -HALF + (iz + 0.5) * TILE);
    const lo = new THREE.Mesh(g, mat); group.add(lo); tiles.set(ix + ',' + iz, { ix, iz, lo, hi: null });
  }
  return tiles;
}
const blockMeshes = g => g.children.filter(o => o.userData.groundBlock);
const drawn = m => m.layers.isEnabled(0);

test('far coarse tiles are drawn as 4 x 4 blocks; near ones stay tiles', () => {
  const group = new THREE.Group(), tiles = grid(group), step = createGroundBlocks({ perFrame: 100 }), p = { x: -HALF + 150, z: -HALF + 150 };   // in the corner tile
  const n = step(group, tiles, p, TILE, HALF);
  assert.ok(n > 10 && blockMeshes(group).every(m => m.userData.groundBlock === 16 && m.material === mat));
  assert.ok(drawn(tiles.get('0,0').lo) && drawn(tiles.get('3,3').lo));              // the block you're in: tiles
  assert.ok(!drawn(tiles.get('19,19').lo) && tiles.get('19,19').lo.layers.isEnabled(HIDDEN));   // far: in a block
  const b = blockMeshes(group).find(m => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.max.x === HALF; });
  assert.ok(b); assert.equal(b.geometry.attributes.position.count, 16 * 9);       // the tiles' own vertices, where they were
});

test('a block comes apart when its tiles change, and is built again; switching off puts every tile back', () => {
  const group = new THREE.Group(), tiles = grid(group), step = createGroundBlocks({ perFrame: 100 }), p = { x: -HALF + 150, z: -HALF + 150 };
  step(group, tiles, p, TILE, HALF);
  const t = tiles.get('17,17'), before = blockMeshes(group).length;
  t.lo.visible = false;                                                              // night: the view gets shorter
  step(group, tiles, p, TILE, HALF);
  assert.ok(drawn(tiles.get('16,16').lo) === false && blockMeshes(group).length === before);   // rebuilt without it, same frame (perFrame 100)
  t.hi = new THREE.Mesh(); t.lo.visible = true; step(group, tiles, p, TILE, HALF);  // a tile refined: its block rebuilt without it
  assert.ok(blockMeshes(group).find(m => m.userData.groundBlock === 15));
  const one = createGroundBlocks({ perFrame: 1 }), g2 = new THREE.Group(), t2 = grid(g2);
  assert.equal(one(g2, t2, p, TILE, HALF), 1);                                       // at most perFrame built a frame
  groundBlocks.on = false; step(group, tiles, p, TILE, HALF);
  assert.equal(blockMeshes(group).length, 0); assert.ok([...tiles.values()].every(x => drawn(x.lo))); groundBlocks.on = true;
});

test('the edge has a margin: a block merged at 1.3 km stays merged down to 1.1 km', () => {
  const group = new THREE.Group(), tiles = grid(group), step = createGroundBlocks({ perFrame: 100 });
  const c = { x: -HALF + 2 * 1200 + 600, z: -HALF + 600 };                           // the middle of block 2,0
  step(group, tiles, { x: c.x - 1350, z: c.z }, TILE, HALF); assert.ok(!drawn(tiles.get('9,1').lo));
  step(group, tiles, { x: c.x - 1200, z: c.z }, TILE, HALF); assert.ok(!drawn(tiles.get('9,1').lo));
  step(group, tiles, { x: c.x - 1000, z: c.z }, TILE, HALF); assert.ok(drawn(tiles.get('9,1').lo));
});
