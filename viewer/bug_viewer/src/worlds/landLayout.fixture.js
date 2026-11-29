// A made-up valley for the farmland tests (landLayout.test.js, groundCover.test.js, farmRoads.test.js). Not used by the game.
import { buildLand } from './landLayout.js';

// a made-up valley 3600 x 2800 m: a north-south highway, a road meeting it at a T, a diagonal dirt road, a yard and a creek
const line = (list, step = 4) => {
  const out = [];
  for (let i = 1; i < list.length; i++) {
    const [ax, az] = list[i - 1], [bx, bz] = list[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let s = i === 1 ? 0 : 1; s <= n; s++) out.push({ x: ax + (bx - ax) * s / n, z: az + (bz - az) * s / n });
  }
  return out;
};
export const TEST_WORLD = {
  bounds: { x0: 0, x1: 3600, z0: 0, z1: 2800 },
  valley: (x, z) => (x > 0 && x < 3600 && z > 0 && z < 2800 ? Math.min(1, Math.min(x, 3600 - x, z, 2800 - z) / 140) : 0),
  roads: [
    { pts: line([[1100, -100], [1100, 2900]]), half: 5.5 },        // the highway
    { pts: line([[1100, 1300], [3700, 1300]]), half: 4.5 },        // a road meeting it at a T
    { pts: line([[-100, 2300], [900, 600]]), half: 3.5 },          // a diagonal dirt road west of the highway
  ],
  wet: [{ pts: line([[2600, 1400], [2900, 2900]]), half: 14 }],     // a creek with its banks and trees
  sites: [{ x0: 1500, x1: 1590, z0: 500, z1: 590 }],               // a yard
};
export const testLand = () => buildLand(TEST_WORLD);
