// Wheel centres and radial/axial extents measured from the drive GLBs in metres.
import wheels from '../catalog/wheels.json' with { type: 'json' };
import { BUGGY } from '../handlingProfiles.js';
import { CLASSIFIED_CARS } from './classifiedCars.js';

const truck = CLASSIFIED_CARS.cfTwoTone.dims;
const stockBug = { handling: BUGGY, topSpeed: 90 * 0.44704, accelMul: 1, tire: wheels.find(w => w.id === 'stock').grip };
// Each axle is [left x, right x, hub height, z, radius, half-width].
const models = [
  { id: 'testBlackRaceTruck', name: 'Black race truck', group: 'Race trucks', file: 'VEH_M_BlackRaceTruck_Drive',
    size: [2.362, 4.898], eye: [0.402, 1.492, 0.458], front: [0.907, -0.907, 0.465, 1.628, 0.465, 0.194], rear: [0.907, -0.907, 0.465, -1.298, 0.465, 0.194] },
  { id: 'testRedRaceTruck', name: 'Red race truck', group: 'Race trucks', file: 'VEH_M_RedRaceTruck_Drive',
    size: [2.285, 5.0], eye: [0.388, 1.481, 0.461], front: [0.842, -0.842, 0.405, 1.681, 0.405, 0.164], rear: [0.858, -0.858, 0.44, -1.368, 0.44, 0.194] },
  { id: 'testDuneBuggy', name: 'Dune buggy', group: 'Buggies', file: 'VEH_M_DuneBuggy_Drive',
    size: [2.635, 4.4], eye: [0.448, 1.341, 0.263], front: [0.948, -0.952, 0.414, 1.614, 0.32, 0.146], rear: [1.155, -1.155, 0.403, -1.322, 0.403, 0.163] },
  { id: 'testWhiteBug', name: 'White Bug', group: 'Buggies', file: 'VEH_M_WhiteBug_Drive',
    size: [1.743, 4.1], eye: [0.296, 1.445, 0.179], front: [0.682, -0.686, 0.335, 1.322, 0.335, 0.094], rear: [0.682, -0.686, 0.335, -1.162, 0.335, 0.094] },
  { id: 'testCarnivalBug', name: 'Carnival-painted Bug', group: 'Buggies', file: 'VEH_M_CarnivalBug_Drive',
    size: [1.736, 4.1], eye: [0.295, 1.533, 0.194], front: [0.722, -0.722, 0.35, 1.353, 0.35, 0.108], rear: [0.722, -0.722, 0.35, -1.166, 0.35, 0.108] },
  { id: 'testExpeditionRig', name: 'Expedition rig', group: 'Rigs', file: 'VEH_M_ExpeditionRig_Drive',
    size: [2.035, 4.906], eye: [0.346, 1.788, 0.492], front: [0.833, -0.833, 0.445, 1.657, 0.445, 0.171], rear: [0.833, -0.833, 0.445, -1.255, 0.445, 0.171] },
  { id: 'testGoldTowRig', name: 'Gold tow rig', group: 'Rigs', file: 'VEH_M_GoldTowRig_Drive',
    size: [2.081, 5.6], eye: [0.354, 1.53, 0.46], front: [0.877, -0.877, 0.365, 1.884, 0.365, 0.141], rear: [0.877, -0.877, 0.365, -1.424, 0.365, 0.141] },
  { id: 'testWrecker', name: 'Old wrecker', group: 'Rigs', file: 'VEH_M_Wrecker_Drive',
    size: [2.585, 5.598], eye: [0.439, 2.125, 0.541], front: [0.981, -0.982, 0.435, 1.857, 0.435, 0.14], rear: [0.981, -0.982, 0.435, -1.433, 0.435, 0.14] },
  { id: 'testYellowTrailRig', name: 'Yellow trail rig', group: 'Rigs', file: 'VEH_M_YellowTrailRig_Drive',
    size: [2.089, 4.699], eye: [0.355, 1.9, 0.313], front: [0.851, -0.851, 0.455, 1.412, 0.455, 0.194], rear: [0.851, -0.851, 0.455, -1.336, 0.455, 0.194] },
  { id: 'testOldPickup', name: 'Old pickup', group: 'Trucks', file: 'VEH_OldPickup_Drive',
    size: [2.287, 5.1], eye: [0.389, 1.632, 0.589], front: [0.867, -0.867, 0.382, 1.772, 0.382, 0.128], rear: [0.867, -0.867, 0.382, -1.186, 0.382, 0.128] },
];

function vehicleOf({ id, name, group, file, size: [width, length], eye, front, rear }) {
  const shiftX = -(front[0] + front[1]) / 2;
  const mounts = [front, rear].flatMap(([left, right, y, z, radius, halfWidth], axle) =>
    [left, right].map((x, side) => ({
      name: (axle ? 'R' : 'F') + (side ? 'R' : 'L'), center: [x + shiftX, y, z], radius, halfWidth,
    })));
  const { handling, topSpeed, accelMul, tire } = group === 'Buggies' ? stockBug : truck;
  return { id, name, group, file, shiftX, width, length, kind: 'truck', testVehicle: true,
    dims: { handling, topSpeed, accelMul, tire, mounts, cabEye: eye, wheelbase: front[3] - rear[3],
      track: front[0] - front[1], lift: 0, bellyHeight: Math.min(front[4], rear[4]) - 0.03, offroad: true } };
}

export const TEST_VEHICLES = Object.fromEntries(models.map(model => [model.id, vehicleOf(model)]));
