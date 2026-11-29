import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeValley, fieldAt, fieldState, coverFrom, clumpAt, windbreaks, CLUMP_CELL, vnoise, EMPTY } from './groundCover.js';
import { BLOCK, CELL, LANE, blockAt, parcelRect, farmAt } from './farmLayout.js';
import { ROTATIONS, MIX, YEAR, cropState, isGrowing, dayFromHours, START_DAY, DAYS_PER_GAME_DAY, dateName } from './farmCrops.js';
import { yardItems, footprint } from './farmYards.js';
import { projectPlace } from '../game/realPlaces.js';

const meta = JSON.parse(readFileSync(new URL('../../public/terrain/border.json', import.meta.url)));
const valley = makeValley(meta), at = (lat, lon) => { const p = projectPlace(lat, lon, meta); return valley(p.x, p.z); };

test('the farmland covers the real valley towns, not the desert round it', () => {
  for (const [lat, lon] of [[32.95, -115.55], [32.792, -115.563], [32.979, -115.53], [32.811, -115.38], [32.628, -115.454], [33.037, -115.621]]) assert.ok(at(lat, lon) > 0.9, `${lat},${lon}`);
  for (const [lat, lon] of [[32.77, -116.0], [32.95, -115.1], [33.4, -115.85], [32.4, -115.6], [34.0, -117.0]]) assert.equal(at(lat, lon), 0, `${lat},${lon}`);
});

const blocks = []; for (let bx = -20; bx < 20; bx++) for (let bz = -20; bz < 20; bz++) blocks.push(blockAt(bx, bz));

test('farm blocks: every cell belongs to one parcel, sizes and shapes vary, and every crop is known', () => {
  const kinds = new Set(), sizes = new Set();
  for (const b of blocks) {
    kinds.add(b.kind);
    assert.equal(b.cells.filter(Boolean).length, BLOCK.nx * BLOCK.nz);
    assert.equal(b.parcels.reduce((s, p) => s + p.w * p.h, 0), BLOCK.nx * BLOCK.nz);   // no gaps, no overlaps
    for (const p of b.parcels) { sizes.add(p.w + 'x' + p.h); assert.ok(p.w >= 2 && p.h >= 2); assert.ok(p.type === 'yard' || p.type === 'pens' ? p.crop === null : ROTATIONS[p.crop]); }
  }
  for (const k of ['strips', 'mixed', 'big', 'pivot', 'farmstead', 'pens']) assert.ok(kinds.has(k), k);
  assert.ok(sizes.size > 20, String(sizes.size));
  for (const [id] of MIX) assert.ok(ROTATIONS[id], id);
  const p = blocks[3].parcels[0], r = parcelRect(p);
  assert.equal(fieldAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2).id, p.id);
});

test('farm tracks run along every block, fields have banks, pivot corners are left dry', () => {
  assert.equal(farmAt(BLOCK.w * 3 + 1, BLOCK.d * 2 + 100).part, 'lane');
  assert.equal(farmAt(BLOCK.w * 3 + 100, BLOCK.d * 2 + 1).part, 'lane');
  const pivot = blocks.find(b => b.kind === 'pivot'), r = parcelRect(pivot.parcels[0]);
  assert.equal(farmAt((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2).part, 'field');
  assert.equal(farmAt(r.x1 - 3, r.z1 - 3).part, 'corner');
});

test('the crop calendar: something is growing every week of the year, and fields change over time', () => {
  for (let day = 0; day < YEAR; day += 7) {
    const growing = MIX.filter(([id]) => isGrowing(cropState(id, day))).length;
    assert.ok(growing >= 2, `day ${day}: ${growing}`);
    for (const id of Object.keys(ROTATIONS)) { const s = cropState(id, day); assert.ok(s.label && s.rgb.every(v => v >= 0 && v <= 255) && s.cover >= 0 && s.cover <= 1, id); }
  }
  for (const [id] of MIX) if (id !== 'fallow') assert.ok(new Set(Array.from({ length: 52 }, (_, w) => cropState(id, w * 7).look)).size >= 3, id);
  assert.equal(cropState('wheat', 3).look === cropState('wheat', 3 + YEAR).look, true);
  assert.equal(dayFromHours(0), START_DAY);
  assert.equal(dayFromHours(24), START_DAY + DAYS_PER_GAME_DAY);
  assert.equal(dateName(START_DAY), 'March 1'); assert.equal(dateName(0), 'January 1'); assert.equal(dateName(364), 'December 31');
});

test('farmsteads: buildings stay inside their own yard, off the farm track, and do not run into each other', () => {
  let yards = 0;
  for (const b of blocks.filter(b => b.kind === 'farmstead')) {
    const r = parcelRect(b.parcels.find(p => p.type === 'yard')), items = yardItems(b.bx, b.bz).filter(it => it.kind !== 'culvert'); yards++;
    const solid = items.map(it => footprint(it));
    for (const list of solid) for (const [x, z, rad] of list) assert.ok(x - rad >= r.x0 + LANE && x + rad <= r.x1 && z - rad >= r.z0 + LANE && z + rad <= r.z1, `${b.bx},${b.bz}`);
    for (let a = 0; a < solid.length; a++) for (let c = a + 1; c < solid.length; c++) for (const p of solid[a]) for (const q of solid[c]) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > p[2] + q[2], `${items[a].kind} / ${items[c].kind}`);
  }
  assert.ok(yards > 40);
});

test('cover: bare on rock and paving, thin on open desert, greener in washes and ditches, crops in the valley', () => {
  assert.equal(coverFrom(0, 0, { surface: 'asphalt' }), EMPTY);
  assert.equal(coverFrom(0, 0, { surface: 'scrub', excluded: true }), EMPTY);
  const open = coverFrom(5, 5, { surface: 'scrub', slope: 0 }), wash = coverFrom(5, 5, { surface: 'scrub', slope: 0, wash: 1 }), ditch = coverFrom(5, 5, { surface: 'scrub', slope: 0, shoulder: 1 });
  assert.ok(open.dry > 0.2 && open.green < 0.05);
  assert.ok(wash.green > open.green + 0.3 && ditch.dry > open.dry);
  assert.ok(coverFrom(5, 5, { surface: 'scrub', slope: 0.6 }).dry < 0.05);   // steep: almost nothing
  const alfalfa = blocks.flatMap(b => b.parcels).find(p => p.type === 'field' && p.crop === 'alfalfa' && p.i0 > 0 && p.j0 > 0), r = parcelRect(alfalfa), mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
  const june = Array.from({ length: 40 }, (_, k) => 150 + k).find(d => fieldState(alfalfa, d).look === 'alfalfa');
  const field = coverFrom(mx, mz, { surface: 'scrub', slope: 0, valley: 1, day: june });
  assert.equal(field.crop, 'alfalfa'); assert.ok(field.green > 0.8);
  const bank = coverFrom(r.x0 + 1, mz, { surface: 'scrub', slope: 0, valley: 1 });
  assert.ok(bank.edge && !bank.crop && bank.dry > 0.5);
});

test('clumps are deterministic, sit in their cell (or on a crop row) and only where cover allows', () => {
  const cover = () => ({ dry: 0.6, green: 0.3, crop: null, edge: false });
  let n = 0;
  for (let ix = 0; ix < 40; ix++) for (let iz = 0; iz < 40; iz++) {
    const c = clumpAt(ix, iz, cover); if (!c) continue; n++;
    assert.deepEqual(c, clumpAt(ix, iz, cover));
    assert.ok(c.x >= ix * CLUMP_CELL && c.x <= (ix + 1) * CLUMP_CELL && c.s > 0.5);
  }
  assert.ok(n > 300 && n < 1600, String(n));
  assert.equal(clumpAt(3, 3, () => EMPTY), null);
  const crop = () => ({ dry: 0, green: 0.9, crop: 'alfalfa', state: cropState('alfalfa', 160) });
  let row = null; for (let ix = 5; !row; ix++) row = clumpAt(ix, 9, crop);
  const f = fieldAt(row.x, row.z), across = f.rowsAlongX ? row.z : row.x;
  assert.ok(Math.abs(across / 1.6 - Math.round(across / 1.6)) < 1e-6);
});

test('value noise is smooth and in 0..1', () => {
  for (let i = 0; i < 200; i++) { const v = vnoise(i * 3.7, i * -2.1, 14, 7); assert.ok(v >= 0 && v <= 1); }
  assert.ok(Math.abs(vnoise(100, 100, 14, 7) - vnoise(100.2, 100, 14, 7)) < 0.05);
});

test('windbreaks: rows of trees inside the valley, never where it is not clear', () => {
  const trees = windbreaks(valley, (x, z) => x > 0);
  assert.ok(trees.length > 200, String(trees.length));
  for (const [x, z, s, , type] of trees) { assert.ok(x > 0 && valley(x, z) >= 0.6 && s >= 0.65 && (type === 2 || type === 3)); }
});
