import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLand, landAt, yardFrame, TRACK, VERGE, SPACING, LANE, LANE_CLEAR } from './landLayout.js';
import { ROTATIONS } from './farmCrops.js';
import { yardItems, footprint } from './farmYards.js';
import { TEST_WORLD, testLand } from './landLayout.fixture.js';


const L = testLand();
const cellXZ = k => { const i = k % L.nx, j = (k - i) / L.nx; return [L.x0 + (i + 0.5) * L.res, L.z0 + (j + 0.5) * L.res]; };
const blockAt = (x, z) => landAt(L, x, z)?.parcel?.piece.block;

test('no field reaches or crosses a road, a yard or a creek: the fields are laid out round them', () => {
  let fields = 0;
  for (let k = 0; k < L.id.length; k++) {
    if (!L.id[k] || L.id[k] === 65535) continue; fields++;
    assert.ok(L.roadD[k] >= VERGE * 4, `field cell ${cellXZ(k)} on a road's verge`);
    assert.ok(L.cls[k] !== 2 && L.cls[k] !== 5, `field cell ${cellXZ(k)} in a yard or creek`);
  }
  assert.ok(fields * L.res * L.res > 6e6, String(fields));   // most of the 10 km² is fields
  // the fields come right round a yard (a field wrapped round it is judged by its own ground, not its middle, which is the yard)
  for (const [x, z] of [[1470, 545], [1625, 545], [1545, 465], [1545, 625]]) assert.ok(landAt(L, x, z)?.parcel, `${x},${z} beside the yard: ${landAt(L, x, z)?.part}`);
  // either side of every road is a different field (the diagonal road ends inside its block: the field it cuts is two fields)
  for (const [ax, az, bx, bz] of [[1080, 700, 1120, 700], [2000, 1280, 2000, 1320], [400, 1400, 460, 1460]]) {
    const a = landAt(L, ax, az)?.parcel, b = landAt(L, bx, bz)?.parcel;
    assert.ok(a && b && a !== b, `${ax},${az} / ${bx},${bz}`);
  }
});

test('fields line up with the roads round them', () => {
  const diag = blockAt(560, 1300);   // just east of the diagonal road (it runs at 30 degrees to the grid)
  assert.ok(Math.abs(diag.deg - 30.3) < 2, String(diag.deg));
  assert.equal(blockAt(2000, 600).deg, 0);   // the blocks along the highway and the T road are square to them
  assert.equal(blockAt(1500, 2000).deg, 0);
});

test('farm tracks keep the spacing, carry on across a road, and never run into a yard', () => {
  const west = blockAt(950, 300), east = blockAt(2000, 600), north = blockAt(2000, 2000);
  for (const B of [east, north]) for (const [axis, S] of [[0, SPACING.u], [1, SPACING.v]]) for (const t of B.lines[axis]) assert.equal(t.at % S, 0);
  const across = east.lines[1].map(t => t.at).filter(v => west.lines[1].some(t => t.at === v));
  assert.ok(across.length > 0, 'an east-west track lines up either side of the highway');
  for (let x = 1450; x < 1640; x += 2) for (let z = 450; z < 640; z += 2) {
    const f = landAt(L, x, z); if (f?.part === 'track' && !f.lane) assert.fail(`track at ${x},${z} beside the yard`);
    if (f?.lane && f.siteE < LANE_CLEAR) assert.fail(`lane at ${x},${z} runs up to the yard`);   // lanes between fields stop short of it
  }
  // pieces between tracks: none of them a sliver
  for (const pc of L.pieces) assert.ok(Math.min(pc.U1 - pc.U0, pc.V1 - pc.V0) > 40, `${pc.U1 - pc.U0} x ${pc.V1 - pc.V0}`);
});

test('what is at a spot: field, bank, track, verge, nothing', () => {
  const p = L.parcels.find(q => q.type === 'field' && q.u1 - q.u0 > 60 && q.v1 - q.v0 > 60 && q.piece.block.deg === 0 && q.piece.track[2] && !q.inner[2]);
  const B = p.piece.block, at = (u, v) => landAt(L, u * B.ca - v * B.sa, u * B.sa + v * B.ca);
  assert.equal(at((p.u0 + p.u1) / 2, (p.v0 + p.v1) / 2).part, 'field');
  assert.equal(at((p.u0 + p.u1) / 2, (p.v0 + p.v1) / 2).parcel, p);
  assert.equal(at((p.u0 + p.u1) / 2, p.v0 + 1).part, 'bank');
  assert.equal(at((p.u0 + p.u1) / 2, p.piece.V0 + 0.5).part, 'track');
  assert.equal(at((p.u0 + p.u1) / 2, p.piece.V0 - 0.5).part, 'track');   // the other half of the track
  assert.equal(landAt(L, 1100 + 5.5 + 6, 700).part, 'verge');           // 6 m off the highway's edge
  assert.equal(landAt(L, 1100, 700).part, 'verge');
  assert.equal(landAt(L, -500, 700), null);
  assert.ok(TRACK > 3);
  // two fields side by side in one piece: a dirt lane between them (each field has half), then the bank (Chris, Nov 29)
  const q = L.parcels.find(r => r.type === 'field' && r.inner[0] && r.v1 - r.v0 > 80 && r.piece.block.deg === 0), QB = q.piece.block, qat = (u, v) => landAt(L, u * QB.ca - v * QB.sa, u * QB.sa + v * QB.ca);
  const mv = (q.v0 + q.v1) / 2;
  assert.equal(qat(q.u0 + 0.5, mv).part, 'track'); assert.equal(qat(q.u0 - 1.5, mv).part, 'track');
  assert.notEqual(qat(q.u0 - 1.5, mv).parcel, q);
  assert.equal(qat(q.u0 + LANE / 2 + 1, mv).part, 'bank');
});

test('the farmland ends in whole fields with straight edges', () => {
  let edgeFields = 0;
  for (const p of L.parcels) {
    if (TEST_WORLD.valley(p.x, p.z) > 0.9) continue;
    edgeFields++;
    const B = p.piece.block; let hits = 0, n = 0;
    for (let u = p.u0 + 1; u < p.u1 - 1; u += 4) for (let v = p.v0 + 1; v < p.v1 - 1; v += 4) {
      const x = u * B.ca - v * B.sa, z = u * B.sa + v * B.ca, f = landAt(L, x, z); n++;
      const k = Math.floor((z - L.z0) / L.res) * L.nx + Math.floor((x - L.x0) / L.res);
      if (f || L.cls[k] !== 0) hits++;   // a hole: open ground inside a kept field (a road or creek across it is not one)
    }
    assert.ok(hits / n > 0.995, `field at ${Math.round(p.x)},${Math.round(p.z)}: ${hits}/${n}`);
  }
  assert.ok(edgeFields > 10, String(edgeFields));
});

test('fields: a fair size, every crop known, all sorts of shapes', () => {
  const kinds = new Set(L.pieces.map(pc => pc.kind)), sizes = new Set();
  for (const p of L.parcels) {
    assert.ok(p.cells * L.res * L.res >= 900, String(p.cells));
    sizes.add(Math.round((p.u1 - p.u0) / 20) + 'x' + Math.round((p.v1 - p.v0) / 20));
    assert.ok(p.type === 'yard' || p.type === 'pens' ? p.crop === null : ROTATIONS[p.crop], p.crop);
  }
  for (const k of ['strips', 'mixed', 'big']) assert.ok(kinds.has(k), k);
  assert.ok(sizes.size > 25, String(sizes.size));
});

test('farmsteads open onto a road or track, and their buildings stay in the yard and apart', () => {
  const yards = L.parcels.filter(p => p.type === 'yard');
  assert.ok(yards.length >= 2, String(yards.length));
  for (const y of yards) {
    assert.ok(y.piece.road[y.front] || y.piece.track[y.front]);
    const F = yardFrame(y), solid = yardItems(y).filter(it => it.kind !== 'culvert').map(it => footprint(it));
    for (const list of solid) for (const [x, z, r] of list) {
      const { lx, lz } = F.local(x, z);
      assert.ok(lx - r >= -0.01 && lx + r <= F.width + 0.01 && lz - r >= -0.01 && lz + r <= F.depth + 0.01, `${lx.toFixed(1)},${lz.toFixed(1)} in ${F.width.toFixed(0)} x ${F.depth.toFixed(0)}`);
    }
    for (let a = 0; a < solid.length; a++) for (let c = a + 1; c < solid.length; c++) for (const p of solid[a]) for (const q of solid[c]) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > p[2] + q[2]);
  }
});

test('round fields stay inside their own land, and the layout is the same every time', () => {
  for (const p of L.parcels.filter(q => q.type === 'pivot')) {
    const B = p.piece.block, r = Math.min(p.u1 - p.u0, p.v1 - p.v0) / 2 - 6, mu = (p.u0 + p.u1) / 2, mv = (p.v0 + p.v1) / 2;
    for (let a = 0; a < 16; a++) { const u = mu + Math.cos(a) * r, v = mv + Math.sin(a) * r; assert.ok(landAt(L, u * B.ca - v * B.sa, u * B.sa + v * B.ca)?.parcel === p); }
  }
  const again = testLand();
  assert.equal(again.parcels.length, L.parcels.length);
  let diff = 0; for (let k = 0; k < L.id.length; k += 7) if (again.id[k] !== L.id[k]) diff++;
  assert.equal(diff, 0);
});
