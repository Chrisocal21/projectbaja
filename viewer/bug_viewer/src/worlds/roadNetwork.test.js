import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHighways } from './highways.js';
import { correction, clusterNodes, CLUSTER_SPAN, EXTRA, mouthCover, edgeLine } from './roadNetwork.js';

test('a side road meeting a through road gets one mouth: rounded corners, the edge line opened, lanes left alone', () => {
  const H = makeHighways([
    { name: 'Through', kind: 'major', pts: [[-600, 0], [600, 0]] },
    { name: 'Side', kind: 'secondary', pts: [[0, 0], [0, 600]] },
  ], () => 0);
  assert.equal(H.mouths.length, 1);
  const m = H.mouths[0], A = H.roads.find(r => r.name === 'Through').style, B = H.roads.find(r => r.name === 'Side').style;
  assert.ok(Math.abs(m.u.z - 1) < 0.01, 'the leg runs off along the side road');
  assert.ok(m.stop > A.half && m.stop < A.half + 4, 'the stop line sits just clear of the through road: ' + m.stop.toFixed(1));
  const at = (x, z) => mouthCover(m, x, z);
  assert.equal(at(0, 0), 0, "the through road's lanes stay as they are");
  assert.equal(at(30, A.lanes - 2), 0);
  assert.ok(at(m.wB + 1.5, m.wA + 1.5) > 0.9, 'the corner outside both roads is paved');
  assert.ok(at(-m.wB - 1.5, m.wA + 1.5) > 0.9, 'both corners');
  assert.ok(at(m.wB + 4, edgeLine(H.roads.find(r => r.name === 'Through'))) > 0.95, "the through road's edge line is covered where the side road opens");
  assert.equal(at(60, A.lanes), 0, '...but carries on away from it');
  assert.equal(at(0, -A.lanes), 0, '...and on the far side');
  assert.equal(at(0, m.stop + 6), 0, "the side road's own lanes and lines past the stop line stay");
  assert.equal(at(B.half + 14, A.half + 14), 0, 'the rounding stays near the corner');
  assert.equal(H.surfaceKey(m.wB + 1.5, m.wA + 1.5), 'asphalt', 'and you drive on asphalt there');
});

test("a divided road's line that ends on its other line at a slant curves in to join it: a smooth Y, no stop line", () => {
  const H = makeHighways([
    { name: 'I-8', kind: 'major', pts: [[-800, 0], [800, 0]] },
    { name: 'I-8', kind: 'major', pts: [[-500, 420], [0, 0]] },   // meets at about 40 degrees
  ], () => 0);
  assert.equal(H.network.joined, 1);
  assert.equal(H.mouths.length, 0);
  const side = H.roads.filter(r => r.name === 'I-8').sort((a, b) => a.total - b.total)[0], end = side.pts.at(-1), near = side.pts.at(-4);
  assert.ok(Math.abs(end.z) < 1, 'it ends on the other line');
  assert.ok(Math.abs(end.tz) < 0.1 && end.tx > 0.9, 'heading along it');
  for (let i = 2; i < side.pts.length; i++) {   // no kink on the way in
    const a = side.pts[i - 2], b = side.pts[i - 1], c = side.pts[i];
    const turn = Math.abs(Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)));
    assert.ok(turn < 0.12, 'a turn of ' + turn.toFixed(3) + ' rad at ' + b.x.toFixed(0) + ',' + b.z.toFixed(0));
  }
  void near;
});

test('no mouth where a road forks off along another, or where two roads just end on each other', () => {
  const fork = makeHighways([
    { name: 'Main', kind: 'major', pts: [[-600, 0], [600, 0]] },
    { name: 'Fork', kind: 'secondary', pts: [[0, 0], [400, 120]] },
  ], () => 0);
  assert.equal(fork.mouths.length, 0);
  const bend = makeHighways([
    { name: 'East', kind: 'secondary', pts: [[0, 0], [500, 0]] },
    { name: 'North', kind: 'secondary', pts: [[0, 0], [0, -500]] },
  ], () => 0);
  assert.equal(bend.mouths.length, 0);
});

/** a road's graded height under (x, z), from its nearest segment */
function gradeAt(road, x, z) {
  let best = null;
  for (let i = 0; i < road.pts.length - 1; i++) {
    const a = road.pts[i], b = road.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)), d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
    if (!best || d < best.d) best = { d, h: a.hs + (b.hs - a.hs) * t };
  }
  return best.h;
}
const ridge = x => 20 * Math.exp(-(x * x) / (2 * 150 * 150));   // a ridge running north-south along x = 0
const crossing = [
  { name: 'Across', kind: 'major', pts: [[-900, 0], [900, 0]] },     // climbs over the ridge: graded well under its top
  { name: 'Along', kind: 'secondary', pts: [[0, -900], [0, 900]] },  // runs along the top
];

test('two roads that cross meet at one height, and far from the crossing they keep their own grade', () => {
  const loose = makeHighways(crossing, x => ridge(x), { level: false }), H = makeHighways(crossing, x => ridge(x));
  const gap = r => gradeAt(r.roads.find(q => q.name === 'Across'), 0, 0) - gradeAt(r.roads.find(q => q.name === 'Along'), 0, 0);
  assert.ok(Math.abs(gap(loose)) > 3, 'the test needs a real gap to start with: ' + gap(loose));
  assert.ok(Math.abs(gap(H)) < 0.05, 'left ' + gap(H));
  const far = (r, name, x, z) => gradeAt(r.roads.find(q => q.name === name), x, z);
  assert.ok(Math.abs(far(H, 'Along', 0, 850) - far(loose, 'Along', 0, 850)) < 0.01);
  assert.ok(Math.abs(far(H, 'Across', 850, 0) - far(loose, 'Across', 850, 0)) < 0.01);
  assert.ok(H.network.clusters.length === 1 && H.network.spread < 0.05);
});

test('the levelling eases in no steeper than the road has room for', () => {
  const H = makeHighways(crossing, x => ridge(x)), along = H.roads.find(q => q.name === 'Along');
  for (let i = 5; i < along.pts.length; i++) {
    const a = along.pts[i - 5], b = along.pts[i];
    assert.ok(Math.abs(b.hs - a.hs) / (b.s - a.s) <= 0.10 + 1e-6, `grade ${(Math.abs(b.hs - a.hs) / (b.s - a.s)).toFixed(3)} at ${b.z}`);
  }
});

test('a road that runs on top of another joins its line, hides there, and shares its height', () => {
  const H = makeHighways([
    { name: 'Main', kind: 'major', pts: [[-700, 0], [700, 0]] },
    { name: 'Spur', kind: 'secondary', pts: [[-700, 90], [-260, 7], [260, 7], [700, 90]] },   // 7 m off Main's line for 500 m
  ], (x, z) => 2 + x * 0.02 + z * 0.05);
  const main = H.roads.find(r => r.name === 'Main'), spur = H.roads.find(r => r.name === 'Spur');
  assert.ok(H.network.merged >= 1);
  const mid = spur.pts.filter(p => Math.abs(p.x) < 120);
  assert.ok(mid.length && mid.every(p => Math.abs(p.z) < 0.5), 'joined onto the line: ' + Math.max(...mid.map(p => Math.abs(p.z))).toFixed(2));
  for (const p of mid) assert.ok(Math.abs(p.hs - gradeAt(main, p.x, p.z)) < 0.05);
  assert.ok(spur.hidden?.length && spur.hidden.some(([a, b]) => spur.pts[a].x < 0 && spur.pts[b].x > 0), 'the shared middle is not drawn twice');
  assert.ok(spur.pts[0].z > 80 && spur.pts.at(-1).z > 80, 'both ends still leave on their own');
});

test('a correction is exact at its pins, back to zero beyond its reach, and continuous', () => {
  const c = correction([{ s: 100, d: 4 }, { s: 160, d: 3 }, { s: 1200, d: -2 }]);
  assert.ok(Math.abs(c(100) - 4) < 1e-9 && Math.abs(c(160) - 3) < 1e-9 && Math.abs(c(1200) + 2) < 1e-9);
  const reach = 1.5 * 4 / EXTRA;
  assert.equal(c(100 - reach - 1), 0);
  assert.ok(Math.abs(c(700)) < 1e-9, 'fades out across a wide gap');
  for (let s = -200; s < 1400; s += 0.5) assert.ok(Math.abs(c(s + 0.5) - c(s)) < 0.5 * (EXTRA + 0.02));
  const one = correction([{ s: 0, d: 6, extra: 0.02 }]);   // a steep road gets the long, gentle version
  for (let s = 0; s < 600; s += 1) assert.ok(Math.abs(one(s + 1) - one(s)) <= 0.02 + 1e-9);
});

test('junctions gather with their neighbours but a dense grid does not become one big flat', () => {
  const nodes = Array.from({ length: 12 }, (_, i) => ({ x: i * 30, z: 0, pins: [] }));
  const clusters = clusterNodes(nodes);
  assert.ok(clusters.length > 1 && clusters.length < 12);
  for (const c of clusters) { const xs = c.nodes.map(n => n.x); assert.ok(Math.max(...xs) - Math.min(...xs) <= CLUSTER_SPAN); }
});
