// Solid obstacles, loot spots and "press E" targets for the story sites and the scenery scattered over Baja County.
import { RXC, SCC, HCC, MAP_HCC, MAP_STAGES, PDC } from './county.js';
import { stompMask } from './stomp.js';
import { stadiumMask, stadiumColliders } from './stadium.js';
import { hillClimbMask, hillClimbColliders } from './hillclimb.js';
const hcMasks = [HCC, ...MAP_HCC, ...MAP_STAGES].filter(Boolean).map(hillClimbMask), hcMask = (x, z) => (hcMasks.some(m => m(x, z) > 0) ? 1 : 0);   // PG5 and M2: the hill climbs' roads, spectator spots and summit pads
import { paddockMask, paddockColliders } from './paddock.js';
const pdMask = paddockMask(PDC);   // PG6: the paddock, parking, camping field, MX pits and their lanes
import { SITES, toWorld, height, isRoad, baseHeight, surface, biomeMasks, SIZE, TOWN_D } from './county.js';
import { LOT_CIRCLES, LOT_SPOTS } from '../lot/CarLot.jsx';
import { LOOT_COLLIDERS } from '../game/loot.js';
import { TREE_COLLIDERS } from './flora.js';
import './cover.js';   // (lays out the farmland)
import { onFarmland } from './farmLayout.js';
import { REAL } from './world.js';
import { inTown } from './elCentro.js';
import { OFFICE, BREAKER } from './office.js';
import { SIDE_BAY, BUG_BAY } from './sideBay.js';
import { STORE, DOOR, COUNTER, SHELVES, COOLER } from './dustyLayout.js';

const rnd = seed => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const TALL = 99;

/** a row of wall circles along a straight run (site-local coordinates) */
function wall(s, a, b, r = 0.6, step = 1.0) {
  const out = [], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  for (let i = 0; i <= n; i++) { const t = i / n, [x, z] = toWorld(s, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); out.push([x, z, r, TALL]); }
  return out;
}
const blob = (s, lx, lz, r) => { const [x, z] = toWorld(s, lx, lz); return [x, z, r, TALL]; };

// ---- garage: 14 x 12 m, roller door in the +z face ----
const G = SITES.garage, GAR_W = 7, GAR_D = 6, GAR_DOOR = 3.5;
export const GARAGE = { w: GAR_W, d: GAR_D, door: GAR_DOOR };
// ---- barn: 16 x 22 m, big sliding doors in the +z face ----
const B = SITES.barn, BARN_W = 8, BARN_D = 11, BARN_DOOR = 3.7;
export const BARN = { w: BARN_W, d: BARN_D, door: BARN_DOOR };
// ---- gas station: store at the back, canopy + two pump islands in front ----
const S = SITES.gas;

const solid = [];
// garage walls + furniture
// (the right and back walls are dynamic: doorways can be cut through them, see openings.js and propObstacles in game/home.js)
solid.push(...wall(G, [-GAR_W, -GAR_D], [-GAR_W, OFFICE.inner.z0 - 0.6]), ...wall(G, [-GAR_W, OFFICE.inner.z1 + 0.6], [-GAR_W, GAR_D]),
  ...wall(G, [-GAR_W, GAR_D], [-GAR_DOOR, GAR_D]), ...wall(G, [GAR_DOOR, GAR_D], [GAR_W, GAR_D]),
  );   // (the workbench wall and the lift posts are now movable props with dynamic collision, game/home.js propObstacles; engine stand, compressor and the tire stack are now movable props, with dynamic collision)
// the side bay on the east wall (worlds/sideBay.js): outer, back and front walls with the roll-up opening; the shared wall is the shop's dynamic one
{ const B = SIDE_BAY, r = 0.3, st = 0.5;
  solid.push(...wall(G, [B.x1, B.z0], [B.x1, B.z1], r, st), ...wall(G, [B.x0, B.z0], [B.x1, B.z0], r, st),
    ...wall(G, [B.x0, B.z1], [B.door.x0, B.z1], r, st), ...wall(G, [B.door.x1, B.z1], [B.x1, B.z1], r, st)); }
// the office: back and front walls (the shared wall is the garage's, above); street door in the front face.
// (the far/west wall is dynamic: the "Office expansion" upgrade cuts a doorway through it, see openings.js WALLS.OW and propObstacles in game/home.js)
solid.push(...wall(G, [OFFICE.x0, OFFICE.z0], [OFFICE.x1, OFFICE.z0], 0.2, 0.3),
  ...wall(G, [OFFICE.x0 + 0.5, OFFICE.z1], [OFFICE.entry.x0 - 0.45, OFFICE.z1], 0.45), ...wall(G, [OFFICE.entry.x1 + 0.45, OFFICE.z1], [OFFICE.x1, OFFICE.z1], 0.45));
// Service-wing fixtures have real tops, so upstairs walking is not blocked by downstairs furniture.
const lowWall = (a, b, top, radius = 0.15) => wall(G, a, b, radius, 0.25).map(c => [c[0], c[1], c[2], G.y + top]);
solid.push(...lowWall([-12.5, 1.7], [-11.1, 1.7], 1.22, 0.45),
  ...lowWall([-13.1, -2], [-12, -2], 2.7), ...lowWall([-10.7, -2], [-10.4, -2], 2.7),
  ...lowWall([-10.4, -5.8], [-10.4, -2], 2.7),
  ...lowWall([-12.35, -5.3], [-12.35, -4.8], 1.2, 0.3),
  ...lowWall([-12.7, -3], [-12.7, -3], 1.1, 0.3),
  ...lowWall([-8.7, -5.2], [-7.5, -5.2], 2.5, 0.25));
// barn walls + hay + stalls
solid.push(...wall(B, [-BARN_W, -BARN_D], [BARN_W, -BARN_D]), ...wall(B, [-BARN_W, -BARN_D], [-BARN_W, BARN_D]), ...wall(B, [BARN_W, -BARN_D], [BARN_W, BARN_D]),
  ...wall(B, [-BARN_W, BARN_D], [-BARN_DOOR, BARN_D]), ...wall(B, [BARN_DOOR, BARN_D], [BARN_W, BARN_D]),
  ...wall(B, [-6.6, -9], [-6.6, -2], 0.9), ...wall(B, [6.6, -9.5], [6.6, -3], 0.9), blob(B, 5.9, 4.5, 1.1), blob(B, -6, 6.5, 0.8));
// gas station
// Dusty's store is walk-in: thin walls with a doorway, and the counter, shelves and cooler are solid
{ const T = STORE, m = STORE.t / 2, run = (a, b, r = 0.2) => wall(S, a, b, r, 0.35), unit = u => run([u.x - u.w / 2 + u.d / 2, u.z], [u.x + u.w / 2 - u.d / 2, u.z], u.d / 2);
  solid.push(...run([T.x0, T.z0 + m], [T.x1, T.z0 + m]), ...run([T.x0 + m, T.z0], [T.x0 + m, T.z1]), ...run([T.x1 - m, T.z0], [T.x1 - m, T.z1]),
    ...run([T.x0, T.z1 - m], [DOOR.x0 - 0.12, T.z1 - m]), ...run([DOOR.x1 + 0.12, T.z1 - m], [T.x1, T.z1 - m]),
    ...unit(COUNTER), ...SHELVES.flatMap(unit), ...run([COOLER.x, COOLER.z - COOLER.d / 2 + 0.35], [COOLER.x, COOLER.z + COOLER.d / 2 - 0.35], COOLER.w / 2)); }
solid.push(blob(S, -7, 0.5, 0.45), blob(S, 7, 0.5, 0.45), blob(S, -7, 8.5, 0.45), blob(S, 7, 8.5, 0.45),
  blob(S, -3.6, 4.5, 0.85), blob(S, 3.6, 4.5, 0.85), blob(S, 12, -4, 1), blob(S, 13, -2.6, 0.7), blob(S, -13, -10, 1.2));
// old warehouse (24 x 16, roll door in +z) and two shacks (5.2 x 4.4, doorway in +z)
const WH = SITES.warehouse;
solid.push(...wall(WH, [-12, -8], [12, -8]), ...wall(WH, [-12, -8], [-12, 8]), ...wall(WH, [12, -8], [12, 8]), ...wall(WH, [-12, 8], [-4.2, 8]), ...wall(WH, [4.2, 8], [12, 8]), blob(WH, -3, 5.5, 0.9), blob(WH, 10.5, 6.5, 0.8));
for (const k of ['shack1', 'shack2', 'shack3']) { const s = SITES[k]; solid.push(...wall(s, [-2.6, -2.2], [2.6, -2.2], 0.45, 0.8), ...wall(s, [-2.6, -2.2], [-2.6, 2.2], 0.45, 0.8), ...wall(s, [2.6, -2.2], [2.6, 2.2], 0.45, 0.8), ...wall(s, [-2.6, 2.2], [-1.15, 2.2], 0.45, 0.8), ...wall(s, [1.15, 2.2], [2.6, 2.2], 0.45, 0.8)); }
solid.push(...LOOT_COLLIDERS);
// proving grounds HQ (12 x 8 m block) and the parts shop (9 x 6)
const PG = SITES.proving; solid.push(...wall(PG, [-6, -14], [6, -14]), ...wall(PG, [-6, -6], [-2.2, -6]), ...wall(PG, [2.2, -6], [6, -6]), ...wall(PG, [-6, -14], [-6, -6]), ...wall(PG, [6, -14], [6, -6]));
const SH = SITES.shop; solid.push(...wall(SH, [-4.5, -3], [4.5, -3]), ...wall(SH, [-4.5, 3], [4.5, 3]), ...wall(SH, [-4.5, -3], [-4.5, 3]), ...wall(SH, [4.5, -3], [4.5, 3]));
// grandpa's trailer + water tank
solid.push(...wall(G, [21, -4], [21, 6], 0.7), ...wall(G, [24, -4], [24, 6], 0.7), ...wall(G, [21, -4.5], [24, -4.5], 0.7), ...wall(G, [21, 6.5], [24, 6.5], 0.7), blob(G, 19.6, -8.6, 1.6));   // the water tank stands east of the side bay, clear of the drive round to the back
// the car lot's fence, office and props, moved into the world
const lot = SITES.lot;
for (const [x, z, r] of LOT_CIRCLES) { const [wx, wz] = toWorld(lot, x, z); solid.push([wx, wz, r, TALL]); }

// ---- scenery: boulders + cacti scattered over the open desert, never on a road or at a site ----
const r = rnd(777), keepOut = (x, z, pad) => Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < s.r + 14 + pad) || isRoad(x, z) || Math.hypot(x, z) < 60;
// boulders gather on the hill slopes and in the canyon (they roll down off the ridges); `m` picks the rock model
export const BOULDERS = [], CACTI = [];
const EXT = SIZE - 240;
const slopeAt = (x, z) => { const h = baseHeight(x, z); return Math.abs(baseHeight(x + 2, z) - h) / 2 + Math.abs(baseHeight(x, z + 2) - h) / 2; };
for (let tries = 0; BOULDERS.length < 2600 && tries < 90000; tries++) {
  const x = (r() - 0.5) * EXT, z = (r() - 0.5) * EXT, m = biomeMasks(x, z), coin = r(), coin2 = r();
  if (m.lake > 0.3 || m.pg > 0.5 || m.town > 0.4 || (m.dunes > 0.5 && coin < 0.85) || keepOut(x, z, 3)) continue;
  const sl = slopeAt(x, z); if (sl > 0.9 || baseHeight(x, z) > 70 || (m.canyon < 0.2 && sl < 0.12 && coin2 < 0.55)) continue;
  const big = r() < 0.1 + m.canyon * 0.2 + sl * 0.3, sc = big ? 2.2 + r() * 1.6 : 0.5 + r() * 1.2;
  BOULDERS.push({ x, z, s: sc, ry: r() * 6, k: r(), m: Math.floor(r() * 12) });
}
for (let tries = 0; CACTI.length < 1700 && tries < 90000; tries++) {
  const x = (r() - 0.5) * EXT, z = (r() - 0.5) * EXT, sc = 0.7 + r() * 1.2, m = biomeMasks(x, z);
  if (m.lake > 0.2 || m.dunes > 0.3 || m.pg > 0.6 || m.town > 0.5 || m.farm > 0.4 || keepOut(x, z, 1) || baseHeight(x, z) > 45 || slopeAt(x, z) > 0.4) continue;
  CACTI.push({ x, z, s: sc, ry: r() * 6, arms: r() < 0.6 });
}
// the stomping grounds (worlds/stomp.js) are open ground to drive anywhere: no rocks or cacti in them
for (const list of [BOULDERS, CACTI]) for (let i = list.length - 1; i >= 0; i--) if (stompMask(list[i].x, list[i].z) > 0 || stadiumMask(list[i].x, list[i].z) > 0 || hcMask(list[i].x, list[i].z) > 0 || pdMask(list[i].x, list[i].z) > 0) list.splice(i, 1);
// the valley's farmland is cleared ground: take the rocks and cacti out of it (after the scatter, so everything else stays put)
for (const list of [BOULDERS, CACTI]) for (let i = list.length - 1; i >= 0; i--) if (onFarmland(list[i].x, list[i].z) || (REAL && inTown(list[i].x, list[i].z, 4))) list.splice(i, 1);   // and El Centro's streets, yards and school fields
const scenery = [...BOULDERS.map(b => [b.x, b.z, b.s * 1.05, height(b.x, b.z) + b.s * 0.9]), ...CACTI.map(c => [c.x, c.z, 0.45 * c.s, height(c.x, c.z) + c.s * 2])];

// ---- Dry Wells: storefronts along main street (z = 300). front faces the street ----
export const TOWN = [
  { x: 495, z: 328, w: 9, d: 6, h: 4.6, color: '#c9b48a', trim: '#7a2f26', name: 'DRY WELLS DINER', sub: 'pie · coffee · gossip' },
  { x: 528, z: 330, w: 7, d: 5, h: 4, color: '#a9b6b0', trim: '#2f4a63', name: 'POST OFFICE', sub: 'US MAIL' },
  { x: 800, z: 332, w: 12, d: 7, h: 5, color: '#d8cfb4', trim: '#3f6b3a', name: 'FEED & SUPPLY', sub: 'hay · tack · ammo' },
  { x: 850, z: 334, w: 10, d: 6, h: 4.2, color: '#b79b7a', trim: '#5b3a22', name: 'MOTEL', sub: 'vacancy · color TV' },
  { x: 495, z: 272, w: 10, d: 6, h: 4.4, color: '#8f8a7a', trim: '#4a4f52', name: 'COUNTY SHERIFF', sub: 'sub-station' },
  { x: 700, z: 270, w: 11, d: 6, h: 4.8, color: '#9c6040', trim: '#2c3234', name: 'THE RUSTY PISTON', sub: 'cold beer · pool' },
  { x: 860, z: 272, w: 9, d: 6, h: 4, color: '#bfb7a2', trim: '#6e3a24', name: 'LAUNDROMAT', sub: 'closed' },
].map(b => ({ ...b, rot: b.z > 300 ? Math.PI : 0, x: b.x + TOWN_D[0], z: b.z + TOWN_D[1] }));   // laid out round the old town centre
for (const t of TOWN) { const s = { x: t.x, z: t.z, rot: t.rot }, w = t.w / 2, d = t.d / 2; solid.push(...wall(s, [-w, -d], [w, -d]), ...wall(s, [-w, d], [w, d]), ...wall(s, [-w, -d], [-w, d]), ...wall(s, [w, -d], [w, d])); }

/** [x, z, radius, top] circles the car and the walker collide with */
// the rallycross tire walls and apex stacks (worlds/rallycross.js): a stack of three tires stands 0.8 m, an apex stack of five 1.3 m
const rxTires = [...RXC.tires.map(t => [t.x, t.z, 0.42, height(t.x, t.z) + 0.8]), ...RXC.apex.map(t => [t.x, t.z, 0.42, height(t.x, t.z) + 1.3])];
const stadium = stadiumColliders(SCC).map(([x, z, r, top]) => [x, z, r, SCC.floor + top]);   // PG4: K-rails, the wall, the grandstands, light towers
const hillClimb = [HCC, ...MAP_HCC, ...MAP_STAGES].filter(Boolean).flatMap(L => hillClimbColliders(L, height));   // PG5 and M2: guardrail posts, hay bales
const paddock = paddockColliders(PDC).map(([x, z, r, top]) => [x, z, r, height(x, z) + top]);   // PG6: garages, haulers, stands, cars, RVs, tents, poles
export const OBSTACLES = [...solid, ...scenery, ...TREE_COLLIDERS, ...rxTires, ...stadium, ...hillClimb, ...paddock];

// ---- things you can walk / drive up to and press E on. car: usable from the driver's seat; face: must be looking at it ----
const T = (id, s, lx, lz, rad, opt = {}) => { const [x, z] = toWorld(s, lx, lz); return { id, x, z, r: rad, face: true, car: false, ...opt }; };
export const TARGETS = [
  T('tarp', lot, LOT_SPOTS.tarp.x, LOT_SPOTS.tarp.z, 5.5),
  T('al', lot, LOT_SPOTS.al.x, LOT_SPOTS.al.z, 4),
  T('bench', G, -3, -4, 3.4),   // E spot of the workbench in its original place; Walker.jsx follows the workbench prop instead (game/fixtures.js benchSpot)
  T('breaker', G, BREAKER.x - 0.3, BREAKER.z, 2.2),   // aimed at a point just in front of the panel: the panel itself sits inside the wall's collision circles, which hid it from the aim ray
  T('openSwitch', G, 5.4, 6.6, 2.0),
  T('pump', S, -3.6, 6.2, 5, { car: true, face: false }),
  T('pump', S, 3.6, 6.2, 5, { car: true, face: false }),
  T('store', S, COUNTER.x + 0.4, COUNTER.z + COUNTER.d / 2 + 0.25, 2.4),   // at the counter, inside; aimed just in front of it so its own collision does not hide it
];
export const BUG_SPOT = (() => { const [x, z] = toWorld(lot, LOT_SPOTS.bug.x, LOT_SPOTS.bug.z); return { x, z, h: LOT_SPOTS.bug.r }; })();
/** a new game starts on foot in grandpa's yard, looking at the garage door */
export const WALK_START = (() => { const [x, z] = toWorld(G, 1.5, 21); return { x, z, yaw: G.rot }; })();
// grandma's Bug stands in the side bay (sideBay.js)
export const GARAGE_DRIVE = (() => { const [x, z] = toWorld(G, BUG_BAY.x, BUG_BAY.z); return { x, z, h: G.rot }; })();
