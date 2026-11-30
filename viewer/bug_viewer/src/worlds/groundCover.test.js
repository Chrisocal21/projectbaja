import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeValley, fieldAt, fieldState, coverFrom, clumpAt, windbreaks, CLUMP_CELL, vnoise, EMPTY } from './groundCover.js';
import { setLand } from './farmLayout.js';
import { landAt, frameToWorld } from './landLayout.js';
import { testLand } from './landLayout.fixture.js';
import { ROTATIONS, MIX, YEAR, cropState, isGrowing, dayFromHours, START_DAY, DAYS_PER_GAME_DAY, dateName } from './farmCrops.js';
import { projectPlace } from '../game/realPlaces.js';

const meta = JSON.parse(readFileSync(new URL('../../public/terrain/border.json', import.meta.url)));
const valley = makeValley(meta), at = (lat, lon) => { const p = projectPlace(lat, lon, meta); return valley(p.x, p.z); };

test('the farmland covers the real valley towns, not the desert round it', () => {
  for (const [lat, lon] of [[32.95, -115.55], [32.792, -115.563], [32.979, -115.53], [32.811, -115.38], [32.628, -115.454], [33.037, -115.621]]) assert.ok(at(lat, lon) > 0.9, `${lat},${lon}`);
  for (const [lat, lon] of [[32.77, -116.0], [32.95, -115.1], [33.4, -115.85], [32.4, -115.6], [34.0, -117.0]]) assert.equal(at(lat, lon), 0, `${lat},${lon}`);
});

const L = testLand(); setLand(L);
/** the middle of a field well inside the farmland, and a spot 1 m inside its edge */
const inner = L.parcels.filter(p => p.type === 'field' && p.u1 - p.u0 > 50 && p.v1 - p.v0 > 50 && landAt(L, p.x, p.z)?.parcel === p);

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

test('cover: bare on rock and paving, thin on open desert, greener in washes and ditches, crops in the valley', () => {
  assert.equal(coverFrom(0, 0, { surface: 'asphalt' }), EMPTY);
  assert.equal(coverFrom(0, 0, { surface: 'scrub', excluded: true }), EMPTY);
  const open = coverFrom(5, 5, { surface: 'scrub', slope: 0 }), wash = coverFrom(5, 5, { surface: 'scrub', slope: 0, wash: 1 }), ditch = coverFrom(5, 5, { surface: 'scrub', slope: 0, shoulder: 1 });
  assert.ok(open.dry > 0.2 && open.green < 0.05);
  assert.ok(wash.green > open.green + 0.3 && ditch.dry > open.dry);
  assert.ok(coverFrom(5, 5, { surface: 'scrub', slope: 0.6 }).dry < 0.05);   // steep: almost nothing
  const alfalfa = inner.find(p => p.crop === 'alfalfa' && landAt(L, ...frameToWorld(p.piece.block, p.u0 + 1 + (p.inner[0] ? 2.25 : 0), (p.v0 + p.v1) / 2))?.parcel === p);
  const june = Array.from({ length: 40 }, (_, k) => 150 + k).find(d => fieldState(alfalfa, d).look === 'alfalfa');
  const field = coverFrom(alfalfa.x, alfalfa.z, { surface: 'scrub', slope: 0, valley: 1, day: june });
  assert.equal(field.crop, 'alfalfa'); assert.ok(field.green > 0.8);
  const [ex, ez] = frameToWorld(alfalfa.piece.block, alfalfa.u0 + 1 + (alfalfa.inner[0] ? 2.25 : 0), (alfalfa.v0 + alfalfa.v1) / 2);   // (past the lane to the next field)
  const bank = coverFrom(ex, ez, { surface: 'scrub', slope: 0, valley: 1 });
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
  assert.equal(clumpAt(5, 5, () => ({ dry: 0, green: 0.9, crop: 'alfalfa', state: cropState('alfalfa', 160) })), null);   // low crops: the ground draws them, no clumps
  const crop = () => ({ dry: 0, green: 0.9, crop: 'wheat', state: cropState('wheat', 200) });   // tall sudan grass in July stands up
  const [fx, fz] = [inner[0].x, inner[0].z]; let row = null;
  for (let ix = Math.floor(fx / 1.6); !row; ix++) row = clumpAt(ix, Math.floor(fz / 1.6), crop);
  const f = fieldAt(row.x, row.z), across = f.rowsAlongU ? f.v : f.u;   // on a row of the field's own frame
  assert.ok(Math.abs(across / 1.6 - Math.round(across / 1.6)) < 1e-4);
});

test('value noise is smooth and in 0..1', () => {
  for (let i = 0; i < 200; i++) { const v = vnoise(i * 3.7, i * -2.1, 14, 7); assert.ok(v >= 0 && v <= 1); }
  assert.ok(Math.abs(vnoise(100, 100, 14, 7) - vnoise(100.2, 100, 14, 7)) < 0.05);
});

test('windbreaks: rows of trees along farm tracks, on the field banks, never where it is not clear', () => {
  const trees = windbreaks(L, (x, z) => x > 1200);
  assert.ok(trees.length > 30, String(trees.length));
  for (const [x, z, s, , type] of trees) { const f = landAt(L, x, z); assert.ok(x > 1200 && f?.parcel && s >= 0.65 && (type === 2 || type === 3), `${x},${z} ${f?.part}`); }
});
