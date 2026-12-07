import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHighways, HW_STYLE, DIG, DIG_BANK, DIG_IN } from './highways.js';
import { buildField } from './offroadFeatures.js';

test('the dug bed skips whole whoop sections including zero-height troughs with a 20 m feather', () => {
  const H = makeHighways([{ name: 'trail', kind: 'dirt', pts: [[0, -150], [0, 300]] }], () => 5);
  const F = buildField([{ kind: 'whoops', x: 0, z: 0, h: 0, L: 100, W: 12, lam: 10, A: 0.5 }]);
  H.setFeatureHeight(F.heightAt); H.setFeatureCutWeight(F.roadCutWeight);
  assert.equal(F.heightAt(0, 0), 0);
  for (let z = 0; z <= 100; z++) assert.ok(Math.abs(H.blend(0, z, 5) - 5) < 1e-9);
  assert.ok(Math.abs(H.blend(0, -20, 5) - (5 - DIG)) < 1e-9);
  assert.ok(Math.abs(H.blend(0, -10, 5) - (5 - DIG * F.roadCutWeight(0, -10))) < 1e-9);
  for (let z = -25; z < 0; z += 0.1) assert.ok(Math.abs(H.blend(0, z + 0.1, 5) - H.blend(0, z, 5)) < 0.004);
});

test('the dug bed runs through bends and up grades, and stops for mapped water (Dec 6: every dirt road is dug in)', () => {
  const bend = makeHighways([{ name: 'turn', kind: 'dirt', pts: [[0,-300],[0,0],[300,0]] }], () => 5);
  const turn = bend.roads[0].pts.reduce((a,b) => Math.hypot(a.x,a.z)<Math.hypot(b.x,b.z)?a:b);
  assert.ok(Math.abs(bend.blend(turn.x, turn.z, 5) - (5 - DIG)) < 0.03);
  const slope = makeHighways([{ name: 'hill', kind: 'dirt', pts: [[0,0],[0,1000]] }], (x,z)=>z*.12);
  assert.ok(Math.abs(slope.blend(0,500,60) - (slope.near(0,500).h - DIG)) < 0.02);
  const wet = makeHighways([{ name: 'ford', kind: 'dirt', pts: [[0,-200],[0,200]] }], ()=>5, {water:(x,z)=>Math.abs(z)<10?5:null});
  assert.equal(wet.blend(0,0,5),5);   // the ford is as it was
  assert.ok(Math.abs(wet.blend(0,60,5) - (5 - DIG)) < 1e-9);
});

test('a dirt road sits DIG below the ground beside it, with a bank, and eases out at an open end', () => {
  const H = makeHighways([{ name: 'trail', kind: 'dirt', pts: [[0, 0], [400, 0]] }], () => 5), st = HW_STYLE.dirt;
  const grade = H.near(200, 0).h;
  assert.ok(Math.abs(H.blend(200, 0, 5) - (grade - DIG)) < 0.02);
  assert.ok(Math.abs(H.blend(200, st.lanes, 5) - (grade - DIG)) < 0.02);   // the whole lane is down
  let prev = -Infinity; for (let d = st.lanes; d <= st.half + DIG_BANK; d += 0.2) { const y = H.blend(200, d, 5); assert.ok(y >= prev - 1e-9); prev = y; }
  assert.ok(H.blend(200, st.half + DIG_BANK + 0.5, 5) - H.blend(200, 0, 5) > DIG - 0.05, 'the bank climbs back out');
  assert.ok(Math.abs(H.blend(0.2, 0, 5) - grade) < 0.03 && grade - H.blend(3, 0, 5) < DIG / 4);   // an open end ramps out
  H.setFeatureHeight(() => 0.3);
  assert.ok(Math.abs(H.blend(200, 0, 5) - grade) < 0.02);
});

test('turning off the asphalt onto a dirt road you drop into its bed within DIG_IN m of the paved edge', () => {
  const H = makeHighways([{ name: 'CA-1', kind: 'secondary', pts: [[-500, 0], [500, 0]] }, { name: 'trail', kind: 'dirt', pts: [[0, 0], [0, 400]] }], () => 5);
  const T = H.roads.find(r => r.kind === 'dirt').pts, at = z => { const i = T.findIndex(p => p.z >= z), a = T[i - 1] || T[0], b = T[i] || a, f = b.z > a.z ? (z - a.z) / (b.z - a.z) : 0; return H.blend(a.x + (b.x - a.x) * f, z, 5); };   // on the trail's centre line
  const edge = HW_STYLE.secondary.half, top = at(edge);
  assert.ok(Math.abs(top - H.near(0, edge - 1).h) < 0.05, 'level with the asphalt at its edge');
  const deep = at(60);
  assert.ok(at(edge + DIG_IN + 1) - deep < 0.03, 'full depth soon after');
  assert.ok(top - at(edge + DIG_IN + 1) > DIG - 0.05);
  for (let z = edge; z < edge + DIG_IN + 2; z += 0.25) assert.ok(at(z) - at(z + 0.25) < 0.04, 'a ramp, not a step');
});

const hill = (x, z) => 20 * Math.exp(-((x - 500) ** 2) / 20000);   // a 20 m bump at x = 500

test('a highway follows its line and is paved there', () => {
  const H = makeHighways([{ name: 'I-8', kind: 'major', pts: [[0, 0], [1000, 0]] }], () => 5);
  assert.equal(H.roads.length, 1);
  const q = H.near(300, 2); assert.ok(q && q.d < 2.5 && Math.abs(q.h - 5) < 1e-6);
  assert.equal(H.surfaceKey(300, 1), 'asphalt');
  assert.equal(H.surfaceKey(300, HW_STYLE.freeway.half - 0.3), 'dirt');
  assert.equal(H.surfaceKey(300, 80), null);
  assert.equal(H.near(300, 200), null);
  assert.ok(H.isNear(300, 0) && !H.isNear(300, 40));
});

test('the grade smooths a bump and the ground eases onto it', () => {
  const H = makeHighways([{ name: 'X', kind: 'secondary', pts: [[0, 0], [1000, 0]] }], hill);
  const top = H.near(500, 0).h;
  assert.ok(top < 15 && top > 2, 'graded below the bump top: ' + top);
  assert.equal(H.blend(500, 0, 20), top);                 // on the road: road height
  assert.equal(H.blend(500, 300, 7), 7);                  // far away: untouched
  const mid = H.blend(500, HW_STYLE.secondary.half + 6, 20); assert.ok(mid > top && mid < 20);
});

test('a highway stays above water and bends round a keep-clear place', () => {
  const H = makeHighways([{ name: 'Y', kind: 'secondary', pts: [[0, 0], [1000, 0]] }], () => -10, { water: () => 0, avoid: [{ x: 500, z: 0, r: 80 }] });
  assert.ok(H.roads[0].pts.every(p => p.hs >= 1.2 - 1e-6));
  assert.ok(H.roads[0].pts.every(p => Math.hypot(p.x - 500, p.z) >= 79));
  assert.equal(H.surfaceKey(500, 0), null);
});

test('pavement spans a narrow waterway under either wheel track with a gentle grade', () => {
  const water = (x, z) => x > 410 && x < 590 && z > 2 && z < 7 ? 3 : null;
  const H = makeHighways([{ name: 'Crossing', kind: 'major', pts: [[0, 0], [1000, 0]] }], () => 0, { water });
  const pts = H.roads[0].pts;
  assert.ok(pts.some(p => p.x > 450 && p.x < 550 && p.hs >= 4.2));
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    assert.ok(Math.abs(pts[i].hs - pts[i - 1].hs) / d < 0.091);
  }
});

test('a race dirt turn banks its outside while ordinary dirt remains lightly cut', () => {
  const route = [[0, 0], [140, 0], [210, 30], [250, 100], [250, 230]];
  const H = makeHighways([{ name: 'Race', kind: 'dirt', course: 'loop', pts: route }], () => 5);
  const road = H.roads[0], k = road.pts.findIndex(p => p.x > 195 && p.z > 20);
  const p = road.pts[k], a = road.pts[k - 8], b = road.pts[k + 8];
  const turn = Math.sign(a.tx * b.tz - a.tz * b.tx), nx = p.tz, nz = -p.tx;
  const at = d => H.blend(p.x + nx * d, p.z + nz * d, 5);
  assert.ok(at(turn * 3) > at(0) + 0.2, `outside ${at(turn * 3)} centre ${at(0)}`);
  assert.ok(at(turn * 3) > at(-turn * 3) + 0.3);
});

test('junctions meet at one height', () => {
  const ground = (x, z) => (z > 0 ? z * 0.05 : 0);
  const H = makeHighways([
    { name: 'A', kind: 'major', pts: [[-800, 0], [800, 0]] },
    { name: 'B', kind: 'secondary', pts: [[0, 0], [0, 900]] },
  ], ground);
  const b = H.roads.find(r => r.name === 'B'), a = H.roads.find(r => r.name === 'A');
  const ai = a.pts.reduce((m, p, i) => (Math.abs(p.x) < Math.abs(a.pts[m].x) ? i : m), 0);
  assert.ok(Math.abs(b.pts[0].hs - a.pts[ai].hs) < 0.3, b.pts[0].hs + ' vs ' + a.pts[ai].hs);
});
test('a side road ending near a highway joins its centre line', () => {
  const H = makeHighways([
    { name: 'Main', kind: 'major', pts: [[-500, 0], [500, 0]] },
    { name: 'Side', kind: 'secondary', pts: [[20, 12], [20, 300]] },
  ], () => 0);
  const side = H.roads.find(r => r.name === 'Side');
  assert.ok(Math.hypot(side.pts[0].x - 20, side.pts[0].z) < 2);
  assert.ok(H.crossingDistance(side.pts[0].x, side.pts[0].z, side) < 2);
});
test('a short mapped gap at a paved junction is connected', () => {
  const H = makeHighways([
    { name: 'Through', kind: 'major', pts: [[-200, 0], [200, 0]] },
    { name: 'Approach', kind: 'secondary', pts: [[0, 45], [0, 200]] },
  ], () => 0);
  const approach = H.roads.find(r => r.name === 'Approach');
  assert.ok(Math.hypot(approach.pts[0].x, approach.pts[0].z) < 3);
});

test('a longer mapped gap joins even when the approach is built first', () => {
  const H = makeHighways([
    { name: 'Approach', kind: 'secondary', pts: [[30, 110], [30, 500]] },
    { name: 'Through', kind: 'secondary', pts: [[-400, 0], [400, 0]] },
  ], () => 0);
  const approach = H.roads.find(r => r.name === 'Approach');
  assert.ok(H.crossingDistance(approach.pts[0].x, approach.pts[0].z, approach) < 1);
  assert.ok(Math.abs(approach.pts[0].hs) < 0.01);
});
test('a sparse mapped paved spur joins a through road across a 220 m source gap', () => {
  const H = makeHighways([
    { name: 'Through', kind: 'major', pts: [[-500, 0], [500, 0]] },
    { name: 'Spur', kind: 'secondary', pts: [[0, 220], [0, 1000]] },
  ], () => 0);
  const spur = H.roads.find(r => r.name === 'Spur');
  assert.ok(H.crossingDistance(spur.pts[0].x, spur.pts[0].z, spur) < 1);
  assert.ok(Math.abs(spur.pts[0].hs) < 0.01);
});

test('pavement owns a dirt-road crossing in surface and grade', () => {
  const H = makeHighways([
    { name: 'Main', kind: 'major', pts: [[-500, 0], [500, 0]] },
    { name: 'Dirt', kind: 'dirt', pts: [[0, -300], [0, 300]] },
  ], (x, z) => z === 0 ? 2 : 8);
  assert.equal(H.surfaceKey(0, 0), 'asphalt');
  assert.equal(H.pavedAt(0, 0), true);
  assert.equal(H.surfaceKey(0, 100), 'dirt');
  assert.equal(H.crossingDistance(0, 0, H.roads.find(r => r.kind === 'major')), Infinity);
  const paved = makeHighways([{ name: 'Main', kind: 'major', pts: [[-500, 0], [500, 0]] }], (x, z) => z === 0 ? 2 : 8);
  assert.ok(Math.abs(H.blend(0, 0, 2) - paved.blend(0, 0, 2)) < 0.01);
});

test('a regional dirt branch meets the final paved alignment', () => {
  const H = makeHighways([
    { name: 'Main', kind: 'major', pts: [[-500, 0], [500, 0]] },
    { name: 'Dirt road', kind: 'dirt', pts: [[40, 120], [40, 600]] },
  ], () => 0);
  const dirt = H.roads.find(r => r.kind === 'dirt');
  assert.ok(H.crossingDistance(dirt.pts[0].x, dirt.pts[0].z, dirt) < 1);
  assert.equal(H.surfaceKey(dirt.pts[0].x, dirt.pts[0].z), 'asphalt');
});

test('a dirt branch connects its far end only when another road is nearby', () => {
  const H = makeHighways([
    { name: 'Main', kind: 'major', pts: [[-500, 0], [500, 0]] },
    { name: 'Cross trail', kind: 'dirt', pts: [[-300, 480], [300, 480]] },
    { name: 'Dirt road', kind: 'dirt', pts: [[40, 90], [40, 450]] },
  ], () => 0);
  const branch = H.roads.find(r => r.name === 'Dirt road');
  const far = branch.pts.at(-1);
  const cross = H.roads.find(r => r.name === 'Cross trail');
  assert.ok(Math.min(...cross.pts.map(p => Math.hypot(p.x - far.x, p.z - far.z))) < 5);
});

test('a baked trail reaches paved roads at both ends', () => {
  const H = makeHighways([
    { name: 'South', kind: 'major', pts: [[-500, 0], [500, 0]] },
    { name: 'North', kind: 'secondary', pts: [[-500, 500], [500, 500]] },
    { name: 'Dirt road', kind: 'dirt', pts: [[35, 25], [60, 260], [40, 465]] },
  ], () => 0);
  const trail = H.roads.find(r => r.name === 'Dirt road');
  assert.ok(H.crossingDistance(trail.pts[0].x, trail.pts[0].z, trail) < 1);
  assert.ok(H.crossingDistance(trail.pts.at(-1).x, trail.pts.at(-1).z, trail) < 1);
});

test('a mapped mountain road grades through a ridge without a sheer fill', () => {
  const ground = (x) => 100 - 96 * Math.max(0, Math.min(1, (x + 500) / 900)) ** 0.5;
  const H = makeHighways([{ name: 'Mex 2D', kind: 'major', pts: [[-500, 0], [400, 0]] }], ground);
  const p = H.roads[0].pts;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z);
    assert.ok(Math.abs(p[i].hs - p[i - 1].hs) / d <= 0.141);
    assert.ok(Math.abs(p[i].hs - ground(p[i].x)) <= 35.1);
  }
});

test('one paved road carries through a junction while the other stops at it', () => {
  const H = makeHighways([
    { name: 'Through', kind: 'major', pts: [[-200, 0], [200, 0]] },
    { name: 'Joining', kind: 'secondary', pts: [[0, -200], [0, 200]] },
  ], () => 0);
  const through = H.roads.find(r => r.name === 'Through');
  const joining = H.roads.find(r => r.name === 'Joining');
  assert.equal(H.higherRoadAt(0, 0, joining), true);
  assert.equal(H.higherRoadAt(0, 0, through), false);
  assert.equal(H.higherRoadAt(0, 20, joining), false);
});
