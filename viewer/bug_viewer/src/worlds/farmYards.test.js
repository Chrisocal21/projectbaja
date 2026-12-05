import test from 'node:test';
import assert from 'node:assert/strict';
import { WORK, BUILDINGS, footprint } from './farmYards.js';

test('packing sheds and hay yards fit the smallest yard (126 x 60 m), their pieces apart', () => {
  for (const [use, list] of Object.entries(WORK)) {
    const solid = list.filter(([k]) => BUILDINGS[k]).map(([kind, x, z, turns]) => footprint({ kind, x, z, ry: turns * Math.PI / 2 }));
    for (const c of solid) for (const [x, z, r] of c) assert.ok(x - r >= 0 && x + r <= 126 && z - r >= 0 && z + r <= 60, `${use} ${x},${z}`);
    for (let a = 0; a < solid.length; a++) for (let b = a + 1; b < solid.length; b++) for (const p of solid[a]) for (const q of solid[b]) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > p[2] + q[2], `${use} ${a} ${b}`);
  }
});
