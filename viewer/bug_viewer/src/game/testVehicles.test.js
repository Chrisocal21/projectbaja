import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VEHICLE_TYPES, adminVehicleGroups } from './vehicleTypes.js';
import { TEST_VEHICLES } from './testVehicles.js';

test('Admin lists the entire drivable fleet exactly once, including the buildable Bug', () => {
  const ids = adminVehicleGroups().flatMap(([, types]) => types.map(t => t.id)).sort();
  assert.deepEqual(ids, Object.values(VEHICLE_TYPES).filter(t => t.id === 'bug' || t.dims).map(t => t.id).sort());
  assert.equal(Object.keys(TEST_VEHICLES).length, 10);
});

for (const t of Object.values(TEST_VEHICLES)) {
  test(t.name + ' matches its exported wheel geometry', () => {
    const bytes = readFileSync(new URL('../../public/models/' + t.file + '.glb', import.meta.url));
    const glb = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
    const d = t.dims;
    assert.equal(t.price, undefined);
    assert.ok(t.width > d.track && t.length > d.wheelbase && d.handling && d.topSpeed > 0);
    assert.deepEqual(d.mounts.map(m => m.name), ['FL', 'FR', 'RL', 'RR']);
    for (const m of d.mounts) {
      const n = glb.nodes.find(n => n.name === 'Wheel_' + m.name);
      const [x, y, z] = n.translation;
      const pos = glb.meshes[n.mesh].primitives.map(p => glb.accessors[p.attributes.POSITION]);
      const extent = i => (Math.max(...pos.map(a => a.max[i])) - Math.min(...pos.map(a => a.min[i]))) / 2;
      for (const [i, value] of [x + t.shiftX, y, z].entries()) assert.ok(Math.abs(m.center[i] - value) < 0.001);
      assert.ok(Math.abs(m.radius - extent(1)) < 0.001 && Math.abs(m.halfWidth - extent(0)) < 0.001);
    }
  });
}
