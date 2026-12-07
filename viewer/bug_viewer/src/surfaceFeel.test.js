// Asphalt and dirt feel different (Chris, Dec 6: "going from road to dirt road needs to feel like its 100% different terrain", "tires in the
// rear slide a bit more"). Headless runs of the Bug on its buggy balance: the tail moves more on loose ground but a lift-off does not spin it,
// and the wheels chatter over a dirt road's fine texture while asphalt rides smooth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBody, stepBody, readBody } from './rigid.js';
import { envFor } from './driveMeasure.js';
import { tireGround, feelOf, SURFACE_FEEL } from './wheelGround.js';
import { surfaceCharacter, BUGGY } from './handlingProfiles.js';
import { SURFACES } from './worlds/kit.js';
import { massModel } from './vehiclePhysics.js';

const STEP = 1 / 120, TIRE = { mu: 1, rr: 1, surf: {} }, R0 = 0.345717;
/** the stock Bug's drive dims (as physicsFacility.test.js bugDims() builds them; imported, that file's tests would run twice) */
function bugDims() {
  const m = massModel({ body: 'classic', parts: {} }, 2.38), x = 0.65163;
  return { wheelbase: 2.38, track: 2 * x, lift: 0, bellyHeight: 0.14, cabEye: [0.31, 1.32, -0.15], offroad: false, mass: m.mass, cgY: m.cgY, cgFromRear: m.cgFromRear,
    mounts: ['FL', 'FR', 'RL', 'RR'].map(name => ({ name, radius: R0, center: [name.endsWith('L') ? x : -x, R0, name.startsWith('F') ? 1.19 : -1.19], halfWidth: 0.132 })) };
}
const ground = key => tireGround({ ...SURFACES[key], key }, { psi: 30, tire: TIRE });
/** drive at v0, ease the wheel to `steer` and hold it; returns the worst rear slip angle (deg), the end sideways speed and the body's vertical shake */
function run(key, { v0, steer, thr, secs = 3 }) {
  const d = { ...bugDims(), handling: BUGGY }, g = ground(key), e = { ...envFor('dirt'), mu: g.mu, rr: g.rr, tireAt: () => g }, b = createBody(d, { y: 0.3 });
  for (let i = 0; i < 2 / STEP; i++) stepBody(b, d, { throttle: 0, brake: false, steer: 0 }, e, STEP);
  b.vel.set(0, 0, v0);
  let slip = 0, vy = b.vel.y, acc2 = 0, n = 0;
  for (let i = 0; i < secs / STEP; i++) {
    stepBody(b, d, { throttle: thr, brake: false, steer: steer * Math.min(1, i * STEP / 0.25) }, e, STEP);
    slip = Math.max(slip, b.slip); if (i * STEP > 0.5) { const a = (b.vel.y - vy) / STEP; acc2 += a * a; n++; } vy = b.vel.y;
  }
  return { slipDeg: slip * 57.3, lat: Math.abs(readBody(b, {}).lateralV), shake: Math.sqrt(acc2 / n) };
}

test('every surface the worlds use has a feel, and sealed ground is the tightest', () => {
  for (const key of Object.keys(SURFACES)) { const f = feelOf(SURFACES[key]); assert.ok(f.loose >= 0 && f.loose <= 1 && f.rough >= 0 && f.rough <= 1, key); }
  assert.equal(feelOf({ key: 'nothing-like-it', gk: 'sand' }), SURFACE_FEEL.sand);
  assert.equal(feelOf({ key: 'nothing-like-it' }), SURFACE_FEEL.dirt);
  assert.deepEqual(surfaceCharacter(null), { slip: 1, rear: 1, boost: 1 });   // no per-wheel ground: exactly as before
  const a = surfaceCharacter(SURFACE_FEEL.asphalt.loose), d = surfaceCharacter(SURFACE_FEEL.dirt.loose);
  assert.ok(a.slip < 1 && d.slip > 1 && a.rear > d.rear && a.boost === 1 && d.boost < 1);
  assert.equal(ground('dirt').loose, SURFACE_FEEL.dirt.loose);
  assert.equal(tireGround({ ...SURFACES.asphalt, key: 'asphalt' }, { psi: 30, tire: TIRE, wade: 0.3 }).loose, 1);   // in a creek every tyre is loose
});

test('the tail slides more on dirt than on asphalt, most on gravel, and a lift-off mid-corner does not spin it', () => {
  const turn = { v0: 25, steer: 0.12, thr: 0.3 }, lift = { v0: 25, steer: 0.12, thr: 0 };
  const A = run('asphalt', turn), D = run('dirt', turn), Gv = run('gravel', turn);
  assert.ok(D.slipDeg > A.slipDeg * 1.6 && Gv.slipDeg > D.slipDeg, JSON.stringify({ A, D, Gv }));
  for (const key of ['asphalt', 'dirt', 'looseDirt', 'gravel']) { const r = run(key, lift); assert.ok(r.lat < 5 && r.slipDeg < 30, key + ' ' + JSON.stringify(r)); }
  for (const key of ['dirt', 'gravel']) { const r = run(key, { v0: 38, steer: 0.06, thr: 0 }); assert.ok(r.lat < 4, key + ' at 137 km/h ' + JSON.stringify(r)); }
});

test('a dirt road chatters under the wheels and asphalt rides smooth', () => {
  const straight = { v0: 20, steer: 0, thr: 0.25 }, A = run('asphalt', straight), D = run('dirt', straight), Gv = run('gravel', straight);
  assert.ok(A.shake < 0.2, 'asphalt ' + A.shake);
  assert.ok(D.shake > 0.6 && D.shake < 2.5 && Gv.shake > D.shake && Gv.shake < 3.5, JSON.stringify({ D: D.shake, Gv: Gv.shake }));
});
