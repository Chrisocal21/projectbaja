import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { systemOf, newTally, addDraw, budgetRows, budgetLines, countFrame, frameTotal, BUDGETS } from './drawBudget.js';

test('a draw counts for the nearest system up its parents; the shadow pass apart; over budget is marked', () => {
  const root = new THREE.Group(); root.userData.budget = 'roads';
  const inner = new THREE.Group(), m = new THREE.Mesh(); root.add(inner); inner.add(m);
  assert.equal(systemOf(m), 'roads'); assert.equal(systemOf(new THREE.Mesh()), 'untagged');
  const t = newTally(); addDraw(t, 'roads', 1, 500, false); addDraw(t, 'roads', 1, 500, true); addDraw(t, 'sky', 1, 20, false);
  const rows = budgetRows(t, { roads: { draws: 1, ktris: 10 }, sky: { draws: 5, ktris: 10 } });
  assert.deepEqual(rows.map(r => [r.name, r.draws, r.shadowDraws, r.over]), [['roads', 1, 1, 'draws'], ['sky', 1, 0, '']]);
  assert.match(budgetLines(rows)[0], /^roads +1 \(\+1 sh\)  1k  OVER draws$/);
  assert.deepEqual(frameTotal(rows), { draws: 2, shadowDraws: 1, tris: 1020 });
  for (const [k, b] of Object.entries(BUDGETS)) assert.ok(b.draws > 0 && b.ktris > 0, k);
});

test('countFrame counts what each draw adds to the renderer counters, then puts the renderer back', () => {
  const info = { render: { calls: 0, triangles: 0 } };
  const gl = { info, renderBufferDirect(c, s, g, mat, o) { info.render.calls++; info.render.triangles += o.tris; } };
  const orig = gl.renderBufferDirect, g = new THREE.Group(); g.userData.budget = 'town';
  const a = new THREE.Mesh(); a.tris = 12; g.add(a); const b = new THREE.Mesh(); b.tris = 5;
  const stop = countFrame(gl); assert.equal(countFrame(gl), null);   // one count at a time
  gl.renderBufferDirect(null, null, null, new THREE.MeshStandardMaterial(), a);
  gl.renderBufferDirect(null, null, null, new THREE.MeshDepthMaterial(), a);
  gl.renderBufferDirect(null, null, null, new THREE.MeshBasicMaterial(), b);
  const t = stop();
  assert.equal(gl.renderBufferDirect, orig);
  assert.deepEqual(t.town, { draws: 1, tris: 12, shadowDraws: 1, shadowTris: 12 }); assert.deepEqual(t.untagged, { draws: 1, tris: 5, shadowDraws: 0, shadowTris: 0 });
  assert.ok(countFrame(gl));
});
