import { OFFROAD_TRUCK } from '../handlingProfiles.js';
import { CLASSIFIED_CARS } from './classifiedCars.js';

import { TEST_VEHICLES } from './testVehicles.js';

export const TRUCK_DIMS = {
  wheelbase: 3.22, track: 1.92, cabEye: [-0.4, 1.68, 0.12], lift: 0, bellyHeight: 0.36, offroad: true, handling: OFFROAD_TRUCK,
  topSpeed: 38, accelMul: 0.85, tire: { mu: 1.05, rr: 1, surf: {} },
  mounts: [['FL', 0.96, 1.61], ['FR', -0.96, 1.61], ['RL', 0.94, -1.61], ['RR', -0.94, -1.61]].map(([name, x, z]) => ({ name, radius: 0.51, center: [x, 0.513, z], halfWidth: 0.14 })),
};

/** the El Cajon (rules/vehicles.js CAJON: hubs at x +-0.9, z 1.8 / -1.3, radius 0.38). Driver sits on the left (+x) like the Bug. PROPOSAL numbers: a 1960s coupe-utility, heavier and slower than the Bug, a little less grip. */
export const CAJON_DIMS = {
  wheelbase: 3.1, track: 1.8, cabEye: [0.4, 1.55, -0.05], lift: 0, bellyHeight: 0.34, offroad: true, handling: OFFROAD_TRUCK,
  topSpeed: 31, accelMul: 0.75, tire: { mu: 1.0, rr: 1, surf: {} },
  mounts: [['FL', 0.9, 1.8], ['FR', -0.9, 1.8], ['RL', 0.9, -1.3], ['RR', -0.9, -1.3]].map(([name, x, z]) => ({ name, radius: 0.38, center: [x, 0.38, z], halfWidth: 0.12 })),
};

/** every vehicle in the game. `storage`: what fits where (sizes add up; `max` = biggest single item) */
export const VEHICLE_TYPES = {
  cajon: { id: 'cajon', name: 'El Cajon', length: 5.5, width: 2.0, kind: 'truck', dims: CAJON_DIMS, model: 'cajon',   // not for sale: Dusty's gift, rebuilt in Walt's yard (game/cajonGift.js)
    storage: { cab: { cap: 16, max: 3, label: 'cab' }, bed: { cap: 60, max: 4, label: 'bed' } }, pitch: "Dusty's old coupe-utility, rebuilt." },   // Nov 26: generous room, PROPOSAL
  bug: { id: 'bug', name: "'71 Bug", length: 4.1, width: 1.6, kind: 'build' },
  pickup84: { id: 'pickup84', name: "'84 4x4 Pickup", length: 5.4, width: 2.0, price: 4800, kind: 'truck', dims: TRUCK_DIMS,
    storage: { cab: { cap: 16, max: 3, label: 'cab' }, bed: { cap: 80, max: 4, label: 'bed' } },   // Nov 26: generous room, PROPOSAL
    pitch: "Runs, drives, hauls an engine in the bed. Bald tires, no radio.", condition: { Paint: 44, Interior: 52, Engine: 81, Frame: 77 } },
  pickup78: { id: 'pickup78', name: "'78 Half-ton", length: 5.1, width: 1.95, price: 2300, kind: 'project', dims: null,
    pitch: 'Good bones, no motor. A project for later.', condition: { Paint: 22, Interior: 30, Engine: 0, Frame: 64 } },
  ...TEST_VEHICLES,
  ...CLASSIFIED_CARS,   // trucks private sellers post in the phone's Classifieds: delivered to Walt's yard
};

export function adminVehicleGroups() {
  const groups = new Map();
  for (const t of Object.values(VEHICLE_TYPES)) {
    if (t.kind !== 'build' && !t.dims) continue;
    const group = t.group || ({ bug: 'The Bug', cajon: 'El Cajon' }[t.id] || 'Trucks');
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(t);
  }
  return ['The Bug', 'El Cajon', 'Trucks', 'Race trucks', 'Buggies', 'Rigs'].map(group => [group, groups.get(group) || []]);
}
