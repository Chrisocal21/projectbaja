import test from 'node:test';
import assert from 'node:assert/strict';
import { condRows, vehicleReport } from './condition.js';
import { FRESH } from '../wear.js';
test('a fresh car reads full and clear; heat, wear and flats raise the levels', () => {
  const ok = condRows({ temp: 80, damage: 0, wear: FRESH(), psi: 22 });
  assert.deepEqual(ok.map(r => r.label), ['TEMP', 'ENGINE', 'TIRES', 'SUSPENSION', 'ALIGNMENT']); assert.ok(ok.every(r => r.level === '')); assert.equal(ok[2].note, '22 PSI');
  const bad = condRows({ temp: 125, damage: 0.5, wear: { ...FRESH(), tires: 0.2, flat: { FL: true }, shocks: 0.8 }, psi: 12 });
  assert.equal(bad[0].level, 'bad'); assert.equal(bad[1].level, 'warn'); assert.equal(bad[2].level, 'bad'); assert.match(bad[2].note, /1 FLAT/); assert.equal(bad[3].level, 'bad');
});

test("the phone's Vehicle report: every HUD tile plus fuel, the mechanic's words under each, and which corner is hurt", () => {
  const ok = vehicleReport({ temp: 80, wear: FRESH(), psi: 22, fuel: 20, tank: 40 });
  assert.deepEqual(ok.map(r => r.key), ['TEMP', 'ENGINE', 'TIRES', 'SUSPENSION', 'ALIGNMENT', 'FUEL']);
  assert.ok(ok.every(r => r.level === '' && r.lines.length && r.name)); assert.equal(ok[5].value, '20 of 40 L');
  const r = vehicleReport({ temp: 125, wear: { ...FRESH(), flat: { RL: true }, shockC: { FL: 0.5, FR: 0, RL: 0, RR: 0 }, align: 0.5 }, psi: 30, fuel: 2, tank: 40, fuelWord: 'LOW' });
  const k = Object.fromEntries(r.map(x => [x.key, x]));
  assert.equal(k.TEMP.level, 'bad'); assert.match(k.TEMP.lines[0], /Overheating/);
  assert.equal(k.TIRES.corners.RL, 'bad'); assert.equal(k.TIRES.corners.FL, ''); assert.ok(k.TIRES.lines.some(l => /rear-left tire has a hole/.test(l))); assert.ok(k.TIRES.lines.some(l => /pressure is high/.test(l)));
  assert.equal(k.SUSPENSION.corners.FL, 'bad'); assert.ok(k.SUSPENSION.lines.some(l => /front-left damper/.test(l)));
  assert.match(k.ALIGNMENT.lines[0], /^Toe is well out/); assert.equal(k.FUEL.level, 'bad'); assert.match(k.FUEL.lines[0], /LOW/);
});
