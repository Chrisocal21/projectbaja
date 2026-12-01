import test from 'node:test';
import assert from 'node:assert/strict';
import { yardDressing, YARD_LOOK } from './waltsYard.js';

const YARD = { x0: -42, x1: 42, z0: -36, z1: 60 }, PROP = { x0: -30, x1: 30, z0: -23, z1: 39 };
const drive = { pts: [{ x: 0, z: 40 }, { x: 0.5, z: 130 }], half: 2.5 };
test("Walt's yard: a fence round it with a gate where the driveway goes out, a windbreak behind, shade trees in front; trees stay off the property", () => {
  const D = yardDressing(YARD, PROP, [drive]);
  assert.equal(D.gates.length, 1, 'one gate: the driveway');
  const g = D.gates[0]; assert.ok(Math.abs(g.x - 0.25) < 1 && Math.abs(g.z - (YARD.z1 - YARD_LOOK.inset)) < 0.01 && Math.abs(g.w - 2 * (2.5 + YARD_LOOK.gateGap)) < 0.5, 'the gate sits on the front fence, as wide as the drive plus room');
  for (const [x, z] of D.posts) assert.ok(Math.abs(x - g.x) > g.w / 2 - 0.01 || Math.abs(z - g.z) > 0.5, 'no post in the gateway');
  const fence = D.runs.reduce((s, r) => s + Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), 0), edge = 2 * (82 + 94);
  assert.ok(Math.abs(fence - (edge - g.w)) < 1, `the fence runs right round except the gate (${fence.toFixed(1)} m)`);
  assert.ok(D.posts.length > edge / YARD_LOOK.postGap - 4 && D.posts.length < edge / YARD_LOOK.postGap + 8, 'a post about every 3 m');
  assert.ok(D.trees.filter(t => t[4] === 3).length >= 14 && D.trees.filter(t => t[4] === 1).length === 3, 'a windbreak of tall trees and three shade trees');
  for (const [x, z] of D.trees) assert.ok(!(x > PROP.x0 - 2 && x < PROP.x1 + 2 && z > PROP.z0 - 2 && z < PROP.z1 + 2) && x > YARD.x0 && x < YARD.x1 && z > YARD.z0 && z < YARD.z1, 'inside the yard, off the build grid');
  assert.equal(yardDressing(YARD, PROP, []).gates.length, 0, 'no road, no gate');
  assert.equal(yardDressing(YARD, PROP, [drive], () => false).trees.length, 0, 'no tree where clear() says no');
});
