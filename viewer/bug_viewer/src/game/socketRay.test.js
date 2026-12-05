import test from 'node:test';
import assert from 'node:assert/strict';
import { socketsOnRay, fitTargetKey } from './socketRay.js';
test('a fit hold cannot transfer to another hub, vehicle or item, or finish after cancellation', () => {
  const state = { onFoot: true, target: 'car:fit', work: { id: 'bug' }, carPlan: { uid: 8 }, fitSocket: { slot: { id: 'wheelFL' } } };
  const started = fitTargetKey(state);
  assert.ok(started);
  for (const change of [
    { fitSocket: { slot: { id: 'wheelRR' } } }, { work: { id: 'p2' } },
    { carPlan: { uid: 9 } }, { target: null }, { onFoot: false }, { paused: true },
  ]) assert.notEqual(fitTargetKey({ ...state, ...change }), started);
});
test('a farther hub under the crosshair wins over an offset near hub',()=>{
  const result=socketsOnRay([{id:'near',center:[0.45,0,1]},{id:'far',center:[0,0,3]}],[0,0,0],[0,0,1]);
  assert.deepEqual(result.map(s=>s.id),['far','near']);
});
test('magnet excludes sockets outside reach, behind the eye and outside its radius',()=>{
  assert.deepEqual(socketsOnRay([[0,0,-1],[0,0,7],[0.61,0,1]].map(center=>({center})),[0,0,0],[0,0,1]),[]);
});
