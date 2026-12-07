import test from 'node:test';
import assert from 'node:assert/strict';
import { flowReport, checkFlow, makePath, PG_FLOW, offLine, crossings, KINK } from './courseFlow.js';

const arc = (cx, cz, r, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });

test('the yardstick: a 40 m circle is R 40 all round, with no kinks and no braking', () => {
  const c = arc(0, 0, 40, 0, 2 * Math.PI * (23 / 24), 24), r = flowReport(makePath(c, true), c);
  assert.ok(Math.abs(r.minR - 40) < 1.5, String(r.minR)); assert.equal(r.kinks.length, 0); assert.equal(r.drop, 0);
});
test('the yardstick: a straight that goes straight into a tight arc is a kink and a big braking drop; a long easing curve is neither', () => {
  const straight = Array.from({ length: 21 }, (_, i) => [-400 + i * 20, 0]);
  const sharp = [...straight, ...arc(0, 15, 15, -Math.PI / 2, Math.PI / 2, 8).slice(1), [-60, 30], [-200, 30]];
  const r1 = flowReport(makePath(sharp, false), sharp);
  assert.ok(r1.kinks.length > 0 && r1.kinks[0].rate > KINK); assert.ok(r1.drop > 60, String(r1.drop)); assert.ok(r1.kinks[0].ctrl != null);
  const easy = arc(0, 300, 300, -Math.PI / 2, 0, 30), r2 = flowReport(makePath(easy, false), easy);
  assert.equal(r2.kinks.length, 0); assert.equal(r2.drop, 0);
});
test('checkFlow names what fails', () => {
  const rep = { len: 800, minR: 12, minAt: [1, 2], minCtrl: 3, kinks: [{ x: 5, z: 6, ctrl: 7 }], brakes: [{ from: 120, to: 50, drop: 70, R: 12, x: 1, z: 2, ctrl: 3 }], drop: 70 };
  const { ok, fails } = checkFlow(rep, { minR: 20, kinks: 0, drop: 55, minLen: 1000 });
  assert.equal(ok, false); assert.equal(fails.length, 4);
  assert.ok(checkFlow(rep, {}).ok);
});

// The courses against their targets. A course with a ChatGPT step is a "todo" until that step makes it pass: then take its `step` off in
// PG_FLOW (worlds/courseFlow.js) so the test guards it from then on. `node src/worlds/courseFlowReport.mjs` prints the details.
for (const c of PG_FLOW) {
  test(`flow: ${c.name}`, { todo: c.step ? `ChatGPT Step ${c.step}` : undefined }, () => {
    const { ok, fails } = checkFlow(flowReport(makePath(c.ctrl, c.closed), c.ctrl), c.target);
    assert.ok(ok, fails.join('\n'));
  });
}

test('every feature spot lies on its course line (within 3 m)', () => {
  for (const c of PG_FLOW) { const path = makePath(c.ctrl, c.closed); for (const p of c.spots || []) assert.ok(offLine(path, p) <= 3, `${c.name}: spot ${p} is ${offLine(path, p).toFixed(1)} m off the line`); }
});
test('the rallycross leaves and rejoins the circuit on its start straight, and crosses it square (45 degrees or more)', () => {
  const rx = PG_FLOW.find(c => c.id === 'rx'), circuit = makePath(PG_FLOW.find(c => c.id === 'circuit').ctrl, true), path = makePath(rx.ctrl, false);
  assert.ok(Math.hypot(rx.ctrl[0][0] - 1898, rx.ctrl[0][1] + 1665) < 3, 'leaves the start straight 100 m after the line');
  assert.ok(Math.hypot(rx.ctrl.at(-1)[0] - 1785, rx.ctrl.at(-1)[1] + 1665) < 3, 'rejoins the start straight 15 m before the line');
  const xs = crossings(path, circuit).filter(x => x.s > 30 && x.s < path.total - 30);
  assert.ok(xs.length >= 2, `crosses the circuit ${xs.length} times`);
  for (const x of xs) assert.ok(x.angle >= 45, `crosses at ${x.x},${x.z} at only ${x.angle} degrees`);
});
test('every course stays in its plot: off the roads, pads, stomping grounds and other courses round it', async () => {
  const { PLOTS } = await import('./courseFlow.js'), { ARENA, SC } = await import('./stadium.js'), { STOMP } = await import('./stomp.js'), { PADS } = await import('./paddock.js');
  const A = PLOTS.stadium;
  assert.equal(ARENA.x - ARENA.hx, A.west, 'the west wall stays at x 1920 (the paddock lane ends at its gate)'); assert.equal(ARENA.z, A.z);
  assert.ok(ARENA.x + ARENA.hx <= A.maxEast, 'the east wall stays off the stomping grounds'); assert.ok(ARENA.hz <= A.maxHz, 'north and south walls stay off the off-road loop and the rallycross');
  for (const id of ['mx', 'mx-mid', 'rx', 'rx-joker']) {
    const c = PG_FLOW.find(q => q.id === id), P = PLOTS[id.split('-')[0]], path = makePath(c.ctrl, c.closed);
    for (const p of path.pts) {
      assert.ok(p.x >= P.x0 && p.x <= P.x1 && p.z >= P.z0 && p.z <= P.z1, `${c.name} leaves its plot at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
      for (const [k, Q] of Object.entries(PADS)) assert.ok(!(p.x > Q.x0 - 12 && p.x < Q.x1 + 12 && p.z > Q.z0 - 12 && p.z < Q.z1 + 12), `${c.name} runs onto the ${k} pad at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
      if (id.startsWith('rx')) assert.ok(((p.x - STOMP.x) / (STOMP.rx + 15)) ** 2 + ((p.z - STOMP.z) / (STOMP.rz + 15)) ** 2 > 1, `${c.name} runs into the stomping grounds at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
      if (id.startsWith('rx')) assert.ok(!(Math.abs(p.x - ARENA.x) < ARENA.hx + ARENA.stand + 12 && Math.abs(p.z - ARENA.z) < ARENA.hz + ARENA.stand + 12), `${c.name} runs into the stadium at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
    }
  }
});
