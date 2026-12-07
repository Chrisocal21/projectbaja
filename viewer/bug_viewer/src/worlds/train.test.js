import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, newTrain, stepTrain, ends, leadS, lampEnd, crossingActive, RUN } from './train.js';

const LINE = 3200, { length: LEN, cars } = layout();

const run = (st, secs, blocked = () => Infinity, dt = 0.05) => { const seen = [st]; for (let t = 0; t < secs; t += dt) { st = stepTrain(st, dt, LINE, LEN, blocked(st)); seen.push(st); } return seen; };

test('the consist: locomotives at both ends, cars end to end', () => {
  assert.equal(cars[0].kind, 'loco'); assert.equal(cars[cars.length - 1].kind, 'loco'); assert.ok(cars[0].flip); assert.ok(cars.slice(1).every(c => !c.flip));   // both diesels face outward
  for (let i = 1; i < cars.length; i++) assert.ok(cars[i].at - cars[i - 1].at > (cars[i].len + cars[i - 1].len) / 2);
  assert.ok(LEN > 200 && LEN < 300, String(LEN));
});

test('it waits, runs to the far end, comes back through the yard to Calexico, and back up to the yard, never past a stop', () => {
  const e = ends(LINE, LEN), seen = run(newTrain(LINE, LEN, 5), 900);
  const phases = seen.map(s => s.phase).filter((p, i, a) => p !== a[i - 1]);
  assert.deepEqual(phases.slice(0, 7), ['yard', 'north', 'far', 'south', 'end', 'back', 'yard']);
  assert.ok(e.south < e.yard && e.yard < e.far);
  for (const s of seen) { assert.ok(s.s >= e.south - 1e-6 && s.s <= e.far + 1e-6); assert.ok(s.v <= RUN.vmax + 1e-9 && s.v >= 0); }
  for (const [ph, at] of [['far', e.far], ['end', e.south], ['yard', e.yard]]) assert.ok(seen.filter(s => s.phase === ph).every(s => Math.abs(s.s - at) < 1e-6 && s.v === 0), ph);
  assert.ok(Math.max(...seen.map(s => s.v)) > RUN.vmax - 0.01);   // it gets up to speed on the long run
  const atEnd = seen.filter(s => s.phase === 'end').length * 0.05; assert.ok(atEnd < 25, String(atEnd));   // only a moment at Calexico
});

test('it speeds up and slows down gently (no jumps in speed)', () => {
  const seen = run(newTrain(LINE, LEN, 0), 600);
  for (let i = 1; i < seen.length; i++) if (seen[i].phase === seen[i - 1].phase) assert.ok(Math.abs(seen[i].v - seen[i - 1].v) <= RUN.brake * 0.05 * 1.6 + RUN.accel * 0.05 + 1e-9);
});

test('it stops short of a car standing on the track, and goes on once it is gone', () => {
  const carAt = 1500; let gone = false;
  const blocked = st => (gone ? Infinity : carAt - leadS(st, LEN));
  let st = newTrain(LINE, LEN, 0), seen = run(st, 400, blocked);
  st = seen[seen.length - 1];
  assert.equal(st.v, 0); assert.ok(carAt - leadS(st, LEN) >= 12 - 1e-6 && carAt - leadS(st, LEN) < 20, String(carAt - leadS(st, LEN)));
  gone = true; seen = run(st, 60, blocked); assert.ok(seen[seen.length - 1].v > 0);
});

test('crossing gates come down ahead of the train and go up behind it', () => {
  const st = { phase: 'north', s: 1000, v: 16, wait: 0 };
  assert.ok(crossingActive(st, LEN, 1000 + LEN + 200)); assert.ok(!crossingActive(st, LEN, 1000 + LEN + 400));
  assert.ok(crossingActive(st, LEN, 1100)); assert.ok(!crossingActive(st, LEN, 500));
  assert.ok(!crossingActive({ phase: 'yard', s: 22, v: 0, wait: 10 }, LEN, 600));
});

test('the headlight is on the diesel that leads, or will lead next while standing', () => {
  assert.equal(lampEnd({ phase: 'yard' }), 'head'); assert.equal(lampEnd({ phase: 'north' }), 'head');
  assert.equal(lampEnd({ phase: 'far' }), 'tail'); assert.equal(lampEnd({ phase: 'south' }), 'tail');
  assert.equal(lampEnd({ phase: 'end' }), 'head'); assert.equal(lampEnd({ phase: 'back' }), 'head');
});
