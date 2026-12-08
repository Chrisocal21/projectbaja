import { WATER_NAME } from './wildFeatures.js';
// Baja County - the official open-world map (pure JS, no three.js). 6 x 6 km.
// The land itself is a real eroded desert heightmap (ridges, washes, alluvial fans: public/terrain/height.bin, baked by
// assets/pipeline/build_world_assets.py). Low hills fill the open desert, a range of real mountains walls the county in, and the
// story places sit in the flats with graded roads between them. Grandpa's garage is at the origin, in the big central basin:
//   Home  ->  Old Mill Rd (gravel, east-west)  ->  Highway 9 (asphalt, north-south)  ->  Dry Wells (town: Al's lot, Dusty's, parts shop)
//   Old Mill Rd west    ->  Sidewinder Dunes             Lakebed Rd south  ->  Bitter Lake (dry lakebed, flat-out speed)
//   Canyon Rd north     ->  Hollis farm (barn) + Red Rock Canyon (mesas, rock trail)
//   Highway 9 south     ->  the Proving Grounds (the old test center: circuit, off-road track, washboard strip) + the salvage warehouse
// Places are clusters: a town, the Proving Grounds, the farm keep their own layout and only move as a whole (`at`).
import { createBiomes } from './biomes/index.js';
import { WORLD_SIZE, HM_SIZE, DRIVE_LIMIT, SURFACE_CELL, DRIVE, ringMetric as ringMetric0, REAL } from './world.js';
import { loadBorder } from './border.js';
import { makeHighways, DIG, DIG_BANK, DIG_END } from './highways.js';
import { steepest } from './roadNetwork.js';
import { makeBadlands } from './badlands.js';
import { makePavedCover } from './roadCover.js';
import { buildJunctions } from './junctions.js';
import { regionalDirtRoads } from './regionalRoads.js';
import { buildRoadside } from './roadside.js';
import { buildShops } from './shopSites.js';
import { REAL_PLACES, projectPlace } from '../game/realPlaces.js';
import { railPath, offsetPath, lineIndex, ballastAt, crossings as railCrossingsOf, SIDINGS, BALLAST, STEP as RAIL_STEP } from './railLine.js';
import { buildRaceCourses } from './raceCourses.js';
import { townStreets, MAIN_Z as MAIN_Z_EC } from './elCentro.js';
import { layoutRallycross, CIRCUIT_CTRL, bankCircuit } from './rallycross.js';
import { layoutMX } from './mx.js';
import { stompHeight, stompSurface, STOMP } from './stomp.js';
import { layoutStadium, stadiumSurface } from './stadium.js';
import { layoutHillClimb, layoutMapClimb, MAP_CLIMBS } from './hillclimb.js';
import { layoutStage, STAGES } from './rallyStage.js';
import { layoutPaddock } from './paddock.js';
import { pgCourses } from './raceTiming.js';
import { tableHeight, planFeatures, planRoadFeatures, planHighwayFeatures, buildField } from './offroadFeatures.js';
const ringMetric = REAL ? () => 0 : ringMetric0;   // the real map has real mountains: no made-up rim
export { DRIVE as DRIVE_BOUNDS };
import { softKind } from './softGround.js';
import { makeValley } from './groundCover.js';
import { SURFACES, SID, smooth, clamp, makePath, createRaster, toWorld, offsetPts, boxBlur, rampFromStops } from './kit.js';
export { SURFACES, toWorld };

export const SIZE = WORLD_SIZE, CELL = SURFACE_CELL, HALF = SIZE / 2, HALF_DRIVE = DRIVE_LIMIT;   // sizes live in worlds/world.js
const R = createRaster(SIZE, CELL);

// ---------------- the heightmap: 1025 x 1025, row = z, column = x, 0..1 ----------------
const HN = 1025;
const HM = await (async () => {
  const buf = await (await fetch('/terrain/height.bin')).arrayBuffer(), u = new Uint16Array(buf), f = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) f[i] = u[i] / 65535;
  return f;
})();
const HMB = boxBlur(HM, HN, 9);
/** ?realmap: the real border slice (worlds/border.js), loaded before anything is built */
const BD = REAL ? await loadBorder() : null;
/** ?realmap: the real highways (worlds/highways.js), built once the sites are placed (they bend round them) */
const HWJ = REAL ? await (await fetch('/terrain/highways.json')).json() : null;
/** ?realmap: long dirt trails that follow washes and mountain grades, baked by tools/build_trails.mjs (public/terrain/trails.json) */
/** ?realmap: CA-86's x where it runs north-south through El Centro (worlds/elCentro.js lays the blocks either side of it) */
export const EC_SPINE = REAL ? (() => {
  for (const r of HWJ.roads) if (r.name === 'CA-86') for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
    if ((az - MAIN_Z_EC) * (bz - MAIN_Z_EC) <= 0 && az !== bz && Math.abs(ax + 49) < 120) return ax + (bx - ax) * (MAIN_Z_EC - az) / (bz - az);
  }
  return -72;
})() : null;
const TRAILJ = REAL ? await fetch('/terrain/trails.json').then(r => r.json()).catch(() => ({ trails: [] })) : { trails: [] };
let badlands = null;
let HW = null, JN = null, RACE = null, FEAT = null, FIELD = null;   // FEAT/FIELD: whoops, jumps, berms and mini tracks beside the roads (offroadFeatures.js)
export const highways = () => HW;
/** ?realmap: how the highways were built (time, junctions found, how far the levelling moved them, the largest height gap left) */
export const roadStats = {};
/** ?realmap: the race courses (worlds/raceCourses.js): SCORE routes that mix dirt with the highways, and MDR dirt loops. [{ id, series, name, kind, start, finish, line, dirtLength, ... }] */
export const raceCourses = () => RACE?.courses || [];
/** The baked desert connectors and long dirt routes after their ends are joined to pavement. */
export const trailRoutes = () => HW?.roads.filter(r => r.kind === 'dirt' && ['Dirt road', 'Desert wash trail', 'Badlands shelf trail'].includes(r.name)) || [];
/** ?realmap: ramps and signs at the real junctions ({ ramps, furniture, junctions, deadEnds }) */
export const junctions = () => JN;   // ~55 m average: washes sit below it, ridges above
function hmAt(arr, x, z) {
  x = mirror(x); z = mirror(z);   // the file covers HM_SIZE; beyond it the relief is mirrored (identical inside)
  const fx = clamp((x + HM_SIZE / 2) / HM_SIZE * (HN - 1), 0, HN - 1.0001), fz = clamp((z + HM_SIZE / 2) / HM_SIZE * (HN - 1), 0, HN - 1.0001);
  const c = fx | 0, r = fz | 0, tx = fx - c, tz = fz - r, i = r * HN + c;
  return (arr[i] * (1 - tx) + arr[i + 1] * tx) * (1 - tz) + (arr[i + HN] * (1 - tx) + arr[i + HN + 1] * tx) * tz;
}

// ---------------- biomes ----------------
// cluster anchors moved out from the old 3 km layout; each place keeps its own internal layout
const TOWN_D = [680, 300], PG_D = [950, -880], FARM_D = [-480, 470], CANYON_D = [-180, 1080];
const at = (d, x, z) => [x + d[0], z + d[1]];
export const BIOMES = {
  home:    { name: "Grandpa's place", x: 0, z: 0, r: 300 },
  town:    { name: 'Dry Wells', x: 1360, z: 600, r: 300 },
  proving: { name: 'Proving Grounds', x: 1900, z: -1760, r: 520 },
  dunes:   { name: 'Sidewinder Dunes', x: -1980, z: 500, r: 620 },
  lake:    { name: 'Bitter Lake', x: -920, z: -1720, rx: 600, rz: 380 },
  canyon:  { name: 'Red Rock Canyon', x: -360, z: 2160, r: 700 },
  farm:    { name: 'Hollis farm', x: -960, z: 940, r: 220 },
};
if (REAL) {   // PROPOSAL: natural places move onto their real look-alikes; built places keep the home layout (they now stand on real ground)
  Object.assign(B0().dunes, { x: 1950, z: -250, r: 650 });            // the Algodones Dunes, east of the valley
  Object.assign(B0().lake, { x: -750, z: 2500, rx: 650, rz: 420 });   // Laguna Salada, a real dry lakebed south of the border
  Object.assign(B0().canyon, { x: -250, z: 2150 });                   // the Sierra Cucapah, next to it
}
function B0() { return BIOMES; }
/** organic noise from the heightmap itself, resampled at another scale and offset (mirror-tiled, so it never runs off the edge) */
const mirror = v => { const p = 2 * HM_SIZE, t = (((v + HM_SIZE / 2) % p) + p) % p; return (t > HM_SIZE ? p - t : t) - HM_SIZE / 2; };
const warp = (x, z, s = 0.55, ox = 1300, oz = -900) => hmAt(HMB, mirror(x * s + ox), mirror(z * s + oz)) - 0.4;
const B = BIOMES, dist = (b, x, z) => Math.hypot(x - b.x, z - b.z) * (1 + 0.3 * warp(x, z) + 0.35 * warp(x, z, 2.2, 400, 1700));   // ragged edges, not circles
const lakeE = (x, z) => Math.hypot((x - B.lake.x) / B.lake.rx, (z - B.lake.z) / B.lake.rz) * (1 + 0.25 * warp(x, z, 0.8, -700, 400) + 0.3 * warp(x, z, 2.6, 2500, -300));
// flat-topped, banded mesas (canyon country + a few landmarks elsewhere): [x, z, radius, height]
export const MESAS = [[-420, 1000, 90, 32], [-60, 1260, 115, 42], [70, 950, 66, 24], [-310, 1310, 80, 36], [-260, 815, 58, 20], [160, 1210, 62, 28],
  [-900, -330, 70, 22], [300, -1170, 90, 30], [1210, 620, 100, 34], [-1250, -1100, 110, 40], [900, 1210, 90, 30], [-1180, 900, 80, 26]]
  .map(([x, z, r, h]) => [x * 2, z * 2, r * 1.5, h * 1.3]);
const PG_Y = 1, LAKE_Y = -3;
/** the data-driven biomes (grassland, forest mountain, ...): src/worlds/biomes/registry.js */
export const BIO = createBiomes(REAL ? [] : undefined);   // the made-up biomes (grassland, forest mountain, coast strip...) are off on the real map
for (const b of BIO.list) { const r = b.def.region; BIOMES[b.def.id] = { name: b.def.name, x: r.cx, z: r.cz, r: r.r * 0.85 }; }

// The ragged-edge factor in dist / lakeE is never below these (warp can't go under the blurred heightmap's lowest value), so a place
// whose plain distance already clears its outer edge is 0 without working out the warp. Same results, far fewer heightmap reads.
const WARP_MIN = (() => { let m = Infinity; for (let i = 0; i < HMB.length; i++) if (HMB[i] < m) m = HMB[i]; return m - 0.4; })();
const DIST_K = (1 + 0.65 * Math.min(0, WARP_MIN)) * 0.999, LAKE_K = (1 + 0.55 * Math.min(0, WARP_MIN)) * 0.999;
const masks = (x, z) => {
  let F = 0;   // dist's warp factor: the same for every place at (x, z), so it is worked out once (dist = plain distance x F)
  const zone = (b, a, outer) => { const r = Math.hypot(x - b.x, z - b.z); if (r * DIST_K >= outer) return 0; if (!F) F = 1 + 0.3 * warp(x, z) + 0.35 * warp(x, z, 2.2, 400, 1700); return 1 - smooth(a, outer, r * F); };
  const lake = Math.hypot((x - B.lake.x) / B.lake.rx, (z - B.lake.z) / B.lake.rz) * LAKE_K >= 1.25 ? 0 : 1 - smooth(0.85, 1.25, lakeE(x, z));
  return {
    home: zone(B.home, 110, B.home.r),
    town: zone(B.town, 170, B.town.r),
    pg: zone(B.proving, B.proving.r * 0.75, B.proving.r),
    dunes: zone(B.dunes, B.dunes.r * 0.5, B.dunes.r),
    lake,
    canyon: zone(B.canyon, B.canyon.r * 0.45, B.canyon.r),
    farm: zone(B.farm, B.farm.r * 0.6, B.farm.r),
    bio: BIO.any(x, z),
  };
};

// ---------------- roads (paths first: the terrain is softened along them) ----------------
const road = (ctrl, kind, closed = false) => ({ path: makePath(ctrl, closed), kind });
// ?realmap (Chris, Nov 29, D2b): the made-up Highway 9 no longer runs 7.9 km north-south and on into Mexico. It is a short local
// highway off I-8 (where it crossed it) north past Dry Wells, Old Mill Rd and the warehouse to the Proving Grounds gate, where it ends.
const highway = road(REAL ? [[900, -1580], [870, -1552], [880, -1400], [840, -700], [800, 0], [840, 600], [834, 775]]
  : [[860, -2960], [820, -2200], [880, -1400], [840, -700], [800, 0], [840, 600], [910, 1400], [860, 2200], [820, 2960], [810, 3350], [700, 3650], [930, 3900], [700, 4150], [900, 4350], [820, 4600]], 'highway');   // past z 3350 the highway winds up the south rim in S-curves (a mountain road, never straight at the slope)   // Highway 9
/** Highway 9's centre x at a given z (a 10 m lookup table) */
const HWX = new Float32Array(SIZE / 10 + 1).fill(NaN);
for (const p of highway.path.pts) { const i = Math.round((p.z + HALF) / 10); if (i >= 0 && i < HWX.length) HWX[i] = p.x; }
for (let i = 0, last = HWX.find(v => !isNaN(v)); i < HWX.length; i++) { if (isNaN(HWX[i])) HWX[i] = last; else last = HWX[i]; }
const hwX = z => { const f = clamp((z + HALF) / 10, 0, HWX.length - 1.001), i = f | 0, t = f - i; return HWX[i] * (1 - t) + HWX[i + 1] * t; };
const J = { mill: [hwX(160), 160], main: [hwX(600), 600], pg: [hwX(-1580), -1580], wh: [hwX(-640), -640] };   // junctions on the highway
const canyonEnd = [-250, 1905];
// ?realmap: the hand-built gravel and dirt roads run straight across the farmland, along the field lines (east-west / north-south) and
// across the real highways at grade, not wandering over the fields (PROPOSAL, Nov 29). Same roads and ends: Old Mill Rd runs past the
// end of Walt's driveway, Lakebed Rd goes north from it, Canyon Rd leaves CA-86 south of El Centro, the Hollis lane goes to the barn.
const MILL_Z = 125, corner = (a, b, c, r = 30) => { const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]); return [[b[0] + (a[0] - b[0]) * r / l1, b[1] + (a[1] - b[1]) * r / l1], [b[0] + (c[0] - b[0]) * r / l2, b[1] + (c[1] - b[1]) * r / l2]]; };
const straight = (a, b, step = 400) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
const REAL_CTRL = REAL && {
  mill: straight([hwX(MILL_Z), MILL_Z], [-1500, MILL_Z]),
  lakebed: straight([-300, MILL_Z], [-300, (() => { let z = MILL_Z; while (z > -1300 && BD.lakeAt(-300, z - 5) < 0.12) z -= 5; return z; })()]),   // ends on the Salton Sea beach (it ran 600 m on into the water)
  canyon: [[35, 945], [0, 1015], [-80, 1200], [-140, 1650], [-200, 1800], canyonEnd],
  farmLane: straight([0, 1015], [-934, 952], 300),
  millEnd: [[-1500, MILL_Z], ...corner([-1500, MILL_Z], [-1500, 372], [-1790, 372]), [-1790, 372]],
};
export const ROADS = [
  highway,
  road([J.main, [1000, 600], [1240, 600], [1380, 600], [1560, 610]], 'street'),                                                       // Dry Wells main street
  road(REAL_CTRL?.mill || [J.mill, [500, 140], [200, 170], [0, 125], [-300, 180], [-700, 120], [-1100, 200], [-1500, 260]], 'gravel'),                    // Old Mill Rd
  road([[0, 16], [0, 30], [2, 60], [1, 95], [0, 125]], 'dirt'),                                                                                // grandpa's driveway
  road(REAL_CTRL?.lakebed || [[-300, 180], [-400, -100], [-520, -500], [-660, -840], [-780, -1180], [-830, -1300]], 'gravel'),                               // Lakebed Rd
  road(REAL_CTRL?.canyon || [[200, 170], [180, 500], [80, 840], [0, 1015], [-80, 1200], [-140, 1650], [-200, 1800], canyonEnd], 'gravel'),                 // Canyon Rd
  road(REAL_CTRL?.farmLane || [[0, 1015], [-300, 1000], [-600, 985], [-860, 960], [-935, 952]], 'dirt'),                                                     // Hollis farm lane
  road([J.pg, [1100, -1580], [1400, -1580], [1622, -1580]], 'street'),                                                                // Proving Grounds access
  road([J.wh, [J.wh[0] + 40, -640]], 'dirt'),                                                                                          // warehouse spur
  road(REAL_CTRL?.millEnd || [[-1500, 260], [-1560, 360], [-1630, 450], [-1668, 495]], 'dirt'),                                                              // Old Mill end -> dune loop
  // PG HQ -> off-road track and PG HQ -> pit lane: from the HQ's north side, round the outside of the circuit's west hairpin and the pit
  // building (they started on the hairpin and ran along it, so the dirt and the track's asphalt fought for the same ground; Nov 29)
  road([at(PG_D, 682, -720), at(PG_D, 695, -770), at(PG_D, 740, -845), at(PG_D, 830, -910), at(PG_D, 945, -1070)], 'gravel'),
  road([at(PG_D, 695, -770), at(PG_D, 740, -808), at(PG_D, 762, -804)], 'dirt'),
  ...(REAL ? [road(straight([hwX(-250), -250], [B0().dunes.x - 285, -250], 300), 'dirt')] : []),   // ?realmap (D4): the dune loop had no road to it; a dirt road east off Highway 9 to it
];
/** named roads (flora, poles, signs) */
export const ROAD_BY = { highway: ROADS[0], main: ROADS[1], mill: ROADS[2], drive: ROADS[3], lakebed: ROADS[4], canyon: ROADS[5], farmLane: ROADS[6], pgAccess: ROADS[7] };

// trails: the canyon rock trail and the dune loop (a wider loop now the dune field is bigger)
export const TRAILS = [
  { kind: 'rock', path: makePath(offsetPts([[-90, 870], [-160, 960], [-240, 1080], [-200, 1180], [-120, 1120], [-40, 1060], [-10, 900], [-60, 830]], ...CANYON_D), true) },
  { kind: 'sand', path: makePath(Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return [B.dunes.x + 15 + Math.cos(a) * (300 + 45 * Math.sin(a * 3)), B.dunes.z + Math.sin(a) * (270 + 38 * Math.cos(a * 2))]; }), true) },
];

// the Proving Grounds: the old test center's tracks
const PG_OFF = at(PG_D, 1050, -500);
export const circuit = makePath(CIRCUIT_CTRL, true);   // the old test center's circuit (worlds/rallycross.js keeps its points: the crossover is laid against it)
export const pitLane = makePath(offsetPts([[-285, -304], [-115, -304]], ...PG_OFF), false, 1);
const dirtX = z => PG_D[0] + 640 + 12 * Math.sin(z * 0.012) + 6 * Math.sin(z * 0.031 + 1);
export const dirtStrip = makePath(Array.from({ length: 81 }, (_, i) => { const z = -1290 + i * 8.5 + PG_D[1]; return [dirtX(z), z]; }), false);
const orCtrl = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, r = 100 * (1 + 0.25 * Math.sin(2 * a) + 0.1 * Math.sin(3 * a + 1)); return at(PG_D, 1090 + Math.cos(a) * r * 1.2, -1100 + Math.sin(a) * r * 0.8); });
export const offroad = makePath(orCtrl, true);

// ---------------- road corridors: a coarse grid of "how close to a road" so hills ease off where roads run, like a graded valley ----------------
const CG = 8, CN = SIZE / CG, CORR = new Float32Array(CN * CN);
for (const r of ROADS) {
  const big = r.kind === 'highway' ? 1 : r.kind === 'street' ? 0.9 : r.kind === 'gravel' ? 0.8 : 0.6, R0 = 18 + 30 * big, R1 = 70 + 110 * big;
  for (let k = 0; k < r.path.pts.length; k += 6) {
    const p = r.path.pts[k], c0 = Math.max(0, Math.floor((p.x - R1 + HALF) / CG)), c1 = Math.min(CN - 1, Math.floor((p.x + R1 + HALF) / CG));
    const r0 = Math.max(0, Math.floor((p.z - R1 + HALF) / CG)), r1 = Math.min(CN - 1, Math.floor((p.z + R1 + HALF) / CG));
    for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) {
      const d = Math.hypot((cc + 0.5) * CG - HALF - p.x, (rr + 0.5) * CG - HALF - p.z), v = big * (1 - smooth(R0, R1, d)), i = rr * CN + cc;
      if (v > CORR[i]) CORR[i] = v;
    }
  }
}
const corrAt = (x, z) => {
  const fx = clamp((x + HALF) / CG - 0.5, 0, CN - 1.001), fz = clamp((z + HALF) / CG - 0.5, 0, CN - 1.001), c = fx | 0, r = fz | 0, tx = fx - c, tz = fz - r, i = r * CN + c;
  return (CORR[i] * (1 - tx) + CORR[i + 1] * tx) * (1 - tz) + (CORR[i + CN] * (1 - tx) + CORR[i + CN + 1] * tx) * tz;
};

// ---------------- the land ----------------
const RING0 = 2350, RING1 = 2900;
/** how much of the heightmap's relief shows here (metres per unit), before the flats are levelled */
const ringAt = (x, z) => smooth(RING0, RING1, ringMetric(x, z) * (1 + 0.08 * warp(x, z, 0.3)));
function reliefAmp(x, z, m = masks(x, z)) {
  const ring = ringAt(x, z);
  let a = 95;                                                   // low desert hills: the heightmap's ridges stand 20-40 m over the flats
  a *= 1 - 0.8 * corrAt(x, z);                                  // roads run through softened ground
  a *= 1 - 0.8 * m.home - 0.6 * m.dunes - 0.4 * m.farm;
  return a + m.canyon * 50 + ring * 320 * (1 - 0.75 * corrAt(x, z));   // real mountains round the edge, with passes where the highway leaves
}
const fine = (x, z) => Math.sin(x * 0.09) * Math.cos(z * 0.08 + 2) * 0.35 + Math.sin(x * 0.45 + z * 0.2) * Math.sin(z * 0.4 - x * 0.15) * 0.035;
/** the heightmap's relief, centred on the basin floors (~0.25) so the flats stay near 0 and ridges rise out of them */
const relief = (x, z, m) => { const hv = hmAt(HM, x, z); return (hv - 0.25) * reliefAmp(x, z, m) + fine(x, z); };
const TOWN_Y = relief(B.town.x, B.town.z, masks(B.town.x, B.town.z)) * 0.3;
function mesaAt(x, z) {
  let best = 0;
  for (const [mx, mz, r, h] of MESAS) {
    const dx = x - mx, dz = z - mz; if (Math.abs(dx) > r * 1.3 || Math.abs(dz) > r * 1.3) continue;
    const a = Math.atan2(dz, dx), d = Math.hypot(dx, dz) * (1 + 0.1 * Math.sin(a * 3 + mx) + 0.06 * Math.sin(a * 7 + mz));
    const m = 1 - smooth(r * 0.78, r, d); if (m <= 0) continue;
    const top = h * Math.min(1, m * 1.6), t = top - 0.45 * Math.sin(top * Math.PI / 2);   // continuous shelves in the cliff face
    best = Math.max(best, t);
  }
  return best;
}
// Raised cosine ridges round off both sides at the crest.
function duneHeight(x, z) {
  const u = x * 0.8 + z * 0.6, v = -x * 0.6 + z * 0.8;
  return 8 * Math.cos(u * 0.012 + Math.sin(v * 0.008) * 1.5) ** 6
    + 1.3 * Math.cos(u * 0.04 + v * 0.02) ** 6;
}
/** base terrain before roads and pads */
function base(x, z) {
  if (REAL) return realBase(x, z);
  const m = masks(x, z);
  let h = relief(x, z, m);
  h += m.dunes * duneHeight(x, z);
  h += m.canyon * (8 + 4 * Math.sin(x * 0.02) * Math.cos(z * 0.017));
  h += mesaAt(x, z);
  h += (TOWN_Y - h) * m.town;
  h += (PG_Y - h) * m.pg;
  h += (LAKE_Y - h) * m.lake;
  h += ringAt(x, z) * 35 * (1 - 0.7 * corrAt(x, z));   // the range stands up off the desert floor
  return m.bio > 0 ? BIO.shape(x, z, h, 1 - m.lake) : h;   // grassland / forest mountain take over inside their regions
}
/** ?realmap: the real ground, with the hand-built places levelled into it and dune ripples on the Algodones */
const flatAt = b => BD.heightAt(b.x, b.z);
const REAL_FLAT = REAL ? { town: flatAt(BIOMES.town), pg: flatAt(BIOMES.proving), lake: flatAt(BIOMES.lake), home: BD.heightAt(0, 0) } : null;
/** the Proving Grounds' level: its circuit, pit lane and off-road loop are laid at it. ?realmap: the real ground there (38.7 m); the
 *  old 1 m left them in 37 m deep cuts with sheer walls (Chris, Nov 29) */
const PG_H = REAL ? REAL_FLAT.pg : PG_Y;
/** PROPOSAL (Nov 29, Chris chose "C"): Walt's place is a roadside garage. Squeezed onto the map, CA-86 doubled back in a hairpin
 *  right beside the yard where it meets CA-111. Now CA-86 runs straight past the west side of the garage, and CA-111 carries on
 *  north past the east side and meets it at a T about 125 m behind the garage (the old hairpin's east-west stretch). */
const nearPt = ([x, z], [a, b]) => Math.hypot(x - a, z - b) < 3;
function roadsideGarage(roads) {
  return roads.map(r => {
    if (r.name === 'CA-86' && r.pts.some(p => nearPt(p, [2, -33]))) return { ...r, pts: r.pts.filter(p => !nearPt(p, [28, -126]) && !nearPt(p, [2, -33])) };
    if (r.name === 'CA-111' && r.pts.length === 2 && nearPt(r.pts[1], [157, -129])) return { ...r, pts: [...r.pts, [28, -126], [-96, -126]] };
    return r;
  });
}

function realBase(x, z, grade = true) {
  const m = masks(x, z);
  let h = BD.heightAt(x, z) + (badlands?.heightAt(x, z) ?? 0);
  h += m.dunes * duneHeight(x, z);
  h += (REAL_FLAT.home - h) * m.home * 0.8;
  h += (REAL_FLAT.town - h) * m.town;
  h += (REAL_FLAT.pg - h) * m.pg;
  h += (REAL_FLAT.lake - h) * m.lake;
  h += stompHeight(x, z);   // PG3: the stomping grounds' bowl, hills, kickers and spine (worlds/stomp.js)
  return grade && HW ? HW.blend(x, z, h) : h;
}
/** 0..1: how far below the local average the ground is (a wash: sand collects there) */
export const washAt = (x, z) => clamp((hmAt(HMB, x, z) - hmAt(HM, x, z)) * 28, 0, 1);
/** 0..1: how much real relief shows here (drives the far ground's erosion shading) */
export const badlandReliefAt = (x, z) => badlands?.heightAt(x, z) ?? 0;
export const reliefAt = (x, z) => { if (REAL) return 0; const m = masks(x, z); return clamp(reliefAmp(x, z, m) / 70, 0, 1) * (1 - Math.max(m.town, m.pg, m.lake, m.home * 0.7, m.bio)); };
/** worlds/cover.js knows the farmland and the build sites; it tells us what they drive like: (x, z) => SURFACES key or null */
let groundOverride = null;
export function setGroundOverride(fn) { groundOverride = fn; }
function baseSurface(x, z, soil = false) {
  // roads, water and the farm / site override decide first; only then is the slope worked out (three full height lookups)
  if (REAL) { const hk = HW && HW.surfaceKey(x, z); if (hk && !(soil && hk !== 'asphalt')) return hk === 'dirt' ? SURFACES.hardpack : SURFACES[hk]; const w = BD.waterAt(x, z); if (w != null) return base(x, z) < w - 0.4 ? SURFACES.water : SURFACES.sand; }
  const own = groundOverride?.(x, z); if (own) return SURFACES[own];
  const sts = stadiumSurface(x, z); if (sts) return SURFACES[sts];   // PG4: the stadium's hard-packed floor (worlds/stadium.js)
  const m = masks(x, z), h = base(x, z), slope = Math.abs(base(x + 1, z) - h) + Math.abs(base(x, z + 1) - h);
  if (REAL) { const st = stompSurface(x, z, slope); if (st) return SURFACES[st]; }
  if (x < -3800 && h < 0.05) return SURFACES.water;   // below sea level on the coast (the ocean plane is drawn in biomes/Biomes.jsx)
  if (m.bio > 0.3) { const bs = BIO.surface(x, z, slope, 1 - m.lake); if (bs) return SURFACES[bs]; }
  if (slope < 0.42) { const built = m.town > 0.2 || m.pg > 0.3 || m.farm > 0.3 || m.home > 0.3, sk = softKind({ x, z, wash: built ? 0 : washAt(x, z), dunes: m.dunes, lake: m.lake, built, home: Math.hypot(x, z) }); if (sk) return SURFACES[sk]; }   // silt beds and soft sand: they bog a slow car down (worlds/softGround.js, bogDown.js)
  const n = warp(x, z, 1.7, -2100, 3100) * 3.2 + warp(x, z, 4.1, 900, 700) * 1.2;   // organic dirt / sand patches
  if (badlands) {
    const relief = badlands.heightAt(x, z);
    if (relief < -0.25) return SURFACES.sand;
    if (relief > 2 && slope > 0.22) return SURFACES.rock;
    if (relief > 4) return SURFACES.redDirt;
  }
  if (m.lake > 0.55) return REAL ? SURFACES.clay : SURFACES.playa;
  if (slope > 0.6) return SURFACES.rock;
  if (m.dunes > 0.3) return SURFACES.sand;
  if (m.canyon > 0.3) return slope > 0.32 ? SURFACES.rock : SURFACES.redDirt;
  if (!REAL && m.farm > 0.4 && ((Math.floor((x - B.farm.x) / 70) + 2 * Math.floor((z - B.farm.z) / 48)) % 3 + 3) % 3 !== 0) return SURFACES.grass;   // a patchwork of fields   // ?realmap: the real fields are the farm (the old patchwork put green clumps on golden ground round the Hollis barn)
  if (m.town < 0.3 && m.home < 0.5 && washAt(x, z) > 0.45) return SURFACES.sand;   // dry washes
  if (slope > 0.42 && m.town < 0.2) return SURFACES.rock;
  if (n > 0.55) return SURFACES.dirt;
  if (n < -0.6) return SURFACES.sand;
  return SURFACES.scrub;
}
export { masks as biomeMasks };
/** the ground a dirt road was cut through: the surface here if no dirt road or track were painted on it (worlds/dirtLook.js) */
export const soilAt = (x, z) => baseSurface(x, z, true);

// ---------------- sites: flattened pads; `rot` turns local +z (the front) towards the road that serves the site ----------------
const site = (id, [x, z], rot, r, pad) => ({ id, x, z, rot, r, pad });
export const SITES = {
  garage:    site('garage', [0, 0], 0, 30, 'dirt'),
  lot:       site('lot', at(TOWN_D, 700, 348), Math.PI, 38, 'dirt'),
  gas:       site('gas', at(TOWN_D, 600, 270), 0, 21, 'asphalt'),
  shop:      site('shop', at(TOWN_D, 790, 272), 0, 14, 'concrete'),
  barn:      site('barn', at(FARM_D, -480, 480), Math.PI / 2, 22, 'dirt'),
  warehouse: site('warehouse', [J.wh[0] + 60, -640], -Math.PI / 2, 22, 'concrete'),
  proving:   site('proving', at(PG_D, 675, -700), -Math.PI / 2, 30, 'concrete'),   // the HQ stands 25 m west of where it was: the block sat on the circuit's west hairpin
  shack1:    site('shack1', at(CANYON_D, -330, 1180), 0.4, 9, 'dirt'),
  shack2:    site('shack2', [-1815, 372], Math.PI / 2, 9, 'dirt'),
  shack3:    REAL ? site('shack3', [-1480, -1547], -0.98, 9, 'dirt') : site('shack3', [-1430, -1580], 0.8, 9, 'dirt'),   // ?realmap: on the Salton Sea's west shore, 55 m up the beach, facing CA-86 (it stood on the waterline)
};
/** the player's land around grandpa's garage: the build-mode grid lives inside it */
export const PROPERTY = { x: 0, z: 0, w: 60, d: 50 };
for (const s of Object.values(SITES)) { s.y = base(s.x, s.z); R.paintDisc(s.x, s.z, s.r, 14, s.y, s.pad); }
R.paintDisc(PROPERTY.x, PROPERTY.z, 26, 34, SITES.garage.y, 'dirt');   // the whole yard is levelled
// the customer lot: a wide packed-dirt apron in front of the garage that funnels down into grandpa's driveway (the road paints over its own width)
for (let z = 12; z <= 48; z += 4) { const t = (z - 12) / 36; R.paintDisc(0, z, 17 * (1 - t * t) + 4 * t * t, 6, SITES.garage.y, 'dirt'); }
if (REAL) {   // PROPOSAL: real highways bend round the built places (a bypass), then the hand-built roads grade onto them where they cross
  const keep = [{ x: 0, z: 0, r: 260 }, { x: B.town.x, z: B.town.z, r: 340 }, { x: B.proving.x, z: B.proving.z, r: 560 }, { x: B.farm.x, z: B.farm.z, r: 240 },
    ...Object.values(SITES).map(s => ({ x: s.x, z: s.z, r: s.r + 60 }))];
  const jn = buildJunctions(HWJ.roads, BD.bounds);
  const clear = p => !keep.some(k => Math.hypot(p.x - k.x, p.z - k.z) < k.r + 320);   // no interchanges round the built places
  // A single-valued terrain height cannot carry the crossing road under a ramp.
  // Keep the ramp generator available for comparison, but use clear at-grade
  // junctions until bridges and a separate bridge collider are built.
  const showRamps = typeof location !== 'undefined' && /[?&]ramps(?:[=&]|$)/.test(location.search);
  const visualJunctions = showRamps ? jn : buildJunctions(HWJ.roads, BD.bounds, { atGrade: true });
  const ramps = jn.ramps.filter(r => (showRamps || r.tag === 'interstate') && clear({ x: r.pts[0][0], z: r.pts[0][1] }) && clear({ x: r.pts[r.pts.length - 1][0], z: r.pts[r.pts.length - 1][1] }));
  JN = { ...visualJunctions, ramps, furniture: visualJunctions.furniture.filter(f => clear(f)) };
  // The farmland (the valley outline, worlds/groundCover.js) is laid out from the roads already there (worlds/landLayout.js): its own
  // dirt roads are the farm tracks along the field edges. Race legs, desert trails and off-road features keep out of it, with a margin.
  const VAL = makeValley(BD.meta), farmland = (x, z, pad = 0) => VAL(x, z) > 0 || (pad > 0 && [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].some(([dx, dz]) => VAL(x + dx * pad, z + dz * pad) > 0));
  const featOk = (x, z) => BD.waterAt(x, z) == null && !farmland(x, z, 30) && !keep.some(k => Math.hypot(x - k.x, z - k.z) < k.r + 60) && Math.abs(BD.heightAt(x + 8, z) - BD.heightAt(x - 8, z)) < 0.9 && Math.abs(BD.heightAt(x, z + 8) - BD.heightAt(x, z - 8)) < 0.9;   // dry, off the built places, on near-flat ground (under 3.5 degrees)
  const wildOk = (x, z) => BD.waterAt(x, z) == null && !keep.some(k => Math.hypot(x - k.x, z - k.z) < k.r + 60) && Math.abs(BD.heightAt(x + 8, z) - BD.heightAt(x - 8, z)) < 2.2 && Math.abs(BD.heightAt(x, z + 8) - BD.heightAt(x, z - 8)) < 2.2;   // trails, rivers and forests may wind over gentle slopes (under about 8 degrees)
  FEAT = planFeatures(HWJ.roads, featOk, wildOk, (x, z) => !farmland(x, z, 30));
  // a race loop moved off the farmland also keeps out of the planned rivers (it would otherwise ford one that is over a metre deep)
  const rivers = FEAT.items.filter(it => it.kind === 'river').flatMap(it => it.creeks.flatMap(c => c.pts.slice(1).map((q, i) => ({ ax: c.pts[i][0], az: c.pts[i][1], bx: q[0], bz: q[1], r: c.hw * 2.6 + 130 }))));
  // rivers by 250 m cell (each segment in every cell its reach touches): the smoothing asks this thousands of times
  const RC = 250, riverCells = new Map();
  for (const g of rivers) for (let cx = Math.floor((Math.min(g.ax, g.bx) - g.r) / RC); cx <= Math.floor((Math.max(g.ax, g.bx) + g.r) / RC); cx++) for (let cz = Math.floor((Math.min(g.az, g.bz) - g.r) / RC); cz <= Math.floor((Math.max(g.az, g.bz) + g.r) / RC); cz++) { const k = cx * 65536 + cz; (riverCells.get(k) || riverCells.set(k, []).get(k)).push(g); }
  const nearRiver = (x, z) => (riverCells.get(Math.floor(x / RC) * 65536 + Math.floor(z / RC)) || []).some(g => { const dx = g.bx - g.ax, dz = g.bz - g.az, t = Math.max(0, Math.min(1, ((x - g.ax) * dx + (z - g.az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(g.ax + dx * t - x, g.az + dz * t - z) < g.r; });
  RACE = buildRaceCourses({ meta: BD.meta, ground: BD, roads: HWJ.roads, avoid: keep, keepOut: (x, z) => farmland(x, z), fence: (x, z) => farmland(x, z, 150), wet: nearRiver });   // their dirt legs become real roads, graded and drawn like any other
  { const side = planHighwayFeatures(HWJ.roads, featOk, FEAT.items.length); FEAT.items.push(...side.items); }   // jumps and whoop strips right beside the paved highways (their little dirt loops are gone: the long trails below are the dirt roads)
  const desertTrails = regionalDirtRoads(HWJ.roads, BD, keep, { maxLoops: 36, spacing: 3400, keepOut: (x, z) => farmland(x, z, 60), shelf: false });
  const localPavement = ROADS.filter(r => r.kind === 'street' || r.kind === 'highway').map(r => ({
    kind: r.kind, pts: r.path.pts.filter((_, i, pts) => i % 16 === 0 || i === pts.length - 1).map(p => [p.x, p.z]),
  }));
  badlands = makeBadlands(desertTrails, [...HWJ.roads, ...localPavement], BD, keep);
  const builtAt = typeof performance !== 'undefined' ? performance.now() : 0;
  // the highways keep clear of the garage's yard and customer lot only (70 m), so they run right past it; everything else (trails,
  // features, interchanges, roadside stops) still keeps the old room round it
  const G0 = SITES.garage, bypass = [{ x: G0.x, z: G0.z, r: 70 }, ...keep.filter(k => Math.hypot(k.x - G0.x, k.z - G0.z) > 1)];
  HW = makeHighways([...roadsideGarage(HWJ.roads), ...townStreets(), ...ramps, ...FEAT.trails.filter(t => Object.values(WATER_NAME).includes(t.name)), ...desertTrails, ...RACE.dirtRoads, ...TRAILJ.trails], realBase, { water: BD.waterAt, avoid: bypass });
  { const n = HW.network; Object.assign(roadStats, { ms: Math.round(performance.now() - builtAt), levelMs: Math.round(n.ms), junctions: n.clusters.length, mouths: HW.mouths.length, trimmed: n.trimmed, reached: n.reached, open: n.open, joined: n.joined, meetings: n.nodes.length, overlaps: n.overlaps.length, merged: n.merged, hidden: n.paved.filter(r => r.hidden?.length).length, moved: +n.moved.toFixed(2), steepest: n.paved.map(r => steepest(r)).reduce((m, q) => Math.max(m, q.g), 0).toFixed(3), spread: +n.spread.toFixed(3), spots: n.spots.length, steepBefore: n.steepBefore.map(q => `${q.road.name || q.road.kind} ${(q.g * 100).toFixed(0)}% at ${Math.round(q.x)},${Math.round(q.z)}`), steeper: n.steeper.map(q => `${q.road.name || q.road.kind} ${(q.before * 100).toFixed(0)}->${(q.after * 100).toFixed(0)}% at ${Math.round(q.x)},${Math.round(q.z)}`) }); }
  const roadOk = (x, z) => featOk(x, z) && !HW.pavedAt(x, z, 14);   // never on a paved road
  FEAT.items.push(...planRoadFeatures(HW.roads.filter(r => r.kind === 'dirt'), roadOk, FEAT.items.length));   // whoops and road jumps right on the dirt roads (the ribbons read the same height, so they ride over them)
  const wildRoadOk = (x, z) => wildOk(x, z) && !HW.pavedAt(x, z, 14);
  // Check the finished grade as well as the elevation data. Road cuts and
  // dune faces can be steep even when the underlying elevation cell is flat.
  const gradedOk = (x, z) => roadOk(x, z)
    && Math.hypot(realBase(x + 3, z) - realBase(x - 3, z), realBase(x, z + 3) - realBase(x, z - 3)) < 0.85;
  // a river is deep (1.1-1.6 m) except at its own ford; wherever a dirt or gravel road (a trail, race loop or county road) crosses it,
  // or runs in its bed, it gets a ford too (the audit found Canyon Rd, the Ocotillo loop, a Baja 1000 leg and five trails crossing at 0.8-1.3 m; Nov 29)
  // (3.6: ROAD_HALF of dirt and gravel, which is declared further down)
  const dirtNear = (x, z, pad) => { const q = HW.near(x, z); if (q && q.road.kind === 'dirt' && q.d <= q.road.style.half + pad) return true; return ROADS.some(r => (r.kind === 'dirt' || r.kind === 'gravel') && r.path.pts.some(p => Math.abs(p.x - x) < 6 + pad && Math.abs(p.z - z) < 6 + pad && Math.hypot(p.x - x, p.z - z) < 3.6 + pad)); };
  for (const it of FEAT.items) if (it.kind === 'river') for (const c of it.creeks) {
    const hits = []; let s = 0;
    for (let i = 1; i < c.pts.length; i++) { const [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az), m = Math.ceil(l / 4); for (let k = 0; k < m; k++) if (dirtNear(ax + (bx - ax) * k / m, az + (bz - az) * k / m, c.hw * 2.8)) hits.push(s + l * k / m); s += l; }
    c.fords = []; for (const h of hits) { const f = c.fords.at(-1); if (f && h - 60 <= f[1]) f[1] = h + 60; else c.fords.push([h - 60, h + 60]); }
  }
  FIELD = buildField(FEAT.items, gradedOk, realBase, wildRoadOk, (x, z) => !HW.isNear(x, z, 2.5));   // no tree on a trail (the audit found 40 standing in the forest trails, Nov 29)   // realBase: the ground without features (creek water levels come from it)
  FEAT.items = FIELD.accepted;
  HW.setFeatureHeight(FIELD.heightAt);
  HW.setFeatureCutWeight(FIELD.roadCutWeight);
  JN.furniture = JN.furniture.filter(f => !f.needs || f.needs.every(id => HW.kept.has(id)));   // no sign for a ramp that was dropped
  JN.ramps = ramps.filter(r => HW.kept.has(r.id));
  // rest areas and gas stations (worlds/roadside.js), placed on the GRADED roads so they sit beside what is really there
  const graded = HW.roads.filter(r => r.kind !== 'ramp' && r.kind !== 'dirt').map(r => ({ name: r.name, kind: r.kind, pts: r.pts.filter((_, i, a) => i % 8 === 0 || i === a.length - 1).map(q => [q.x, q.z]) }));
  const rs = buildRoadside(graded, { ...jn, furniture: jn.furniture.filter(f => clear(f)) }, { ground: realBase, bounds: BD.bounds, places: REAL_PLACES.filter(p => p.stop).map(p => ({ ...projectPlace(p.lat, p.lon, BD.meta), gas: p.stop !== 'rest', rest: p.stop === 'both' || p.stop === 'rest' })) });
  const dirtRoads = HW.roads.filter(r => r.kind === 'dirt').map(r => ({ name: r.name, kind: 'dirt', pts: r.pts.filter((_, i, a) => i % 6 === 0 || i === a.length - 1).map(q => [q.x, q.z]) }));
  const shops = buildShops([...graded, ...dirtRoads], rs.sites, { ground: realBase, bounds: BD.bounds });   // barns, junkyards, off-road stores (worlds/shopSites.js)
  JN.roadside = { ...rs, sites: [...rs.sites, ...shops].filter(q => clear(q) && (HW.near(q.x, q.z)?.d ?? 99) > 26) };   // not in a built place, and clear of every road
}

// ---------------- graded road profiles: heights averaged along the road, ends tied to whatever they join ----------------
const GRADE = { highway: 90, street: 50, gravel: 55, dirt: 40 };
const done = [];
function grade(r) {
  const p = r.path.pts, n = p.length, raw = p.map(q => base(q.x, q.z)), k = Math.max(1, Math.round(GRADE[r.kind] / 0.5 / 2));
  let h = raw;
  for (let pass = 0; pass < 2; pass++) {   // two box passes ~ a smooth vertical curve
    const cs = new Float64Array(n + 1); for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + h[i];
    h = h.map((_, i) => { const a = Math.max(0, i - k), b = Math.min(n - 1, i + k); return (cs[b + 1] - cs[a]) / (b - a + 1); });
  }
  for (const [end, dir] of [[0, 1], [n - 1, -1]]) {   // tie each end to the road it joins (or to the ground, for pads and dead ends)
    const e = p[end]; let target = raw[end], bd = 14;
    for (const o of done) for (let i = 0; i < o.path.pts.length; i += 2) { const q = o.path.pts[i], d = Math.hypot(q.x - e.x, q.z - e.z); if (d < bd) { bd = d; target = q.hs; } }
    const off = target - h[end];
    for (let i = 0, s = 0; i < n && s < 80; i++, s += 0.5) h[end + dir * i] += off * (1 - smooth(0, 80, s));
  }
  p.forEach((q, i) => (q.hs = h[i]));
  done.push(r);
}
const ROAD_STYLE = {
  highway: { core: 4.4, shoulder: 10, classify: ad => (ad <= 3.6 ? SID.asphalt : SID.dirt) },
  street: { core: 4.6, shoulder: 9, classify: ad => (ad <= 4 ? SID.asphalt : SID.dirt) },
  gravel: { core: 3.6, shoulder: 8, classify: ad => (ad <= 2.6 ? SID.gravel : SID.dirt) },
  dirt: { core: 3.6, shoulder: 10, classify: ad => (ad <= 2.2 ? SID.dirt : SID.looseDirt) },
};
export const ROAD_HALF = { highway: 4.4, street: 4.6, gravel: 3.6, dirt: 3.6 };
export const propertyDrives = [];
// Grade local approaches from the front of the existing level pad to the nearest road.
for (const r of ROADS) grade(r);
// Dirt and gravel lanes painted here are dug into the ground like the map's dirt roads (highways.js DIG; Chris, Dec 6: "a dirt road dug
// out a little so it feels like your lower than when your on the asphalt road"). Each gets a tag so the dig touches only its own cells;
// see digPaintedRoads below.
const DUG = [];
const dugTag = (path, core) => { DUG.push({ path, core, tag: DUG.length + 1 }); return DUG.length; };
for (const r of ROADS.filter(r => r.kind === 'dirt' || r.kind === 'gravel')) R.paint(r.path, { ...ROAD_STYLE[r.kind], centerH: p => p.hs, tag: dugTag(r.path, ROAD_STYLE[r.kind].core) });
for (const site of Object.values(SITES)) {
  if (site.id === 'garage') continue; // its customer lane already joins the road
  const start = { x: site.x + Math.sin(site.rot) * site.r * 0.78, z: site.z + Math.cos(site.rot) * site.r * 0.78 };
  let best = Infinity, target, half;
  for (const road of ROADS) for (const p of road.path.pts) {
    const d = Math.hypot(p.x - start.x, p.z - start.z);
    if (d < best) { best = d; target = p; half = ROAD_HALF[road.kind]; }
  }
  // ?realmap: a drive that would cross the Salton Sea goes to the nearest real highway instead (the lakeside shack, onto CA-86)
  if (REAL && best > half) for (let i = 0; i <= 20; i++) if (BD.waterAt(start.x + (target.x - start.x) * i / 20, start.z + (target.z - start.z) * i / 20) != null) {
    best = Infinity;
    for (const road of HW.roads) if (road.kind !== 'dirt') for (const p of road.pts) { const d = Math.hypot(p.x - start.x, p.z - start.z); if (d < best) { best = d; target = p; half = road.style?.half ?? 4; } }
    break;
  }
  if (best <= half) continue;
  const path = makePath([[start.x,start.z],[target.x,target.z]], false, 1);
  const core = site.pad === 'dirt' ? 2.8 : 3.6;
  // the drive follows the ground and only eases onto the pad and the road at its ends (a straight ramp from pad to road made the Canyon
  // shack's 440 m drive an 18 m embankment where the real ground dips; Nov 29)
  const g0 = base(start.x, start.z), g1 = base(target.x, target.z), ease = Math.min(20, path.total / 2);
  R.paint(path, { core, shoulder: 5, centerH: p => base(p.x, p.z) + (site.y - g0) * (1 - smooth(0, ease, p.s)) + ((target.hs ?? target.y ?? g1) - g1) * smooth(path.total - ease, path.total, p.s), classify: () => SID[site.pad],
    ...(site.pad === 'dirt' || site.pad === 'gravel' ? { tag: dugTag(path, core) } : {}) });
  propertyDrives.push({ pts: path.pts, path, core, material: site.pad });
}
const localPavedAt = makePavedCover(ROADS);
export const pavedRoadAt = (x, z, pad = 0) => localPavedAt(x, z, pad) || (REAL && HW.pavedAt(x, z, pad));

TRAILS.forEach(t => R.paint(t.path, { core: 3.3, shoulder: 9,
  centerH: p => base(p.x, p.z) + (t.kind === 'rock' ? 0.18 * Math.sin(p.s * 0.32) * Math.sin(p.s * 0.045) : 0),
  classify: ad => (t.kind === 'rock' ? (ad <= 1.8 ? SID.rock : SID.looseDirt) : SID.looseDirt) }));

const clampK = (v, a) => Math.max(-a, Math.min(a, v));
bankCircuit(circuit);   // its banking, flattened where the rallycross crosses it
R.paint(circuit, { core: 10, shoulder: 7, centerH: () => PG_H, tilt: p => p.bank,
  classify: ad => (ad <= 6.5 ? SID.asphalt : ad <= 7.5 ? SID.curb : ad <= 9.4 ? SID.concrete : SID.grass) });
R.paint(pitLane, { core: 4.6, shoulder: 3, centerH: () => PG_H, classify: () => SID.concrete });
const wash = s => smooth(90, 98, s) * (1 - smooth(165, 173, s));
R.paint(dirtStrip, { core: 4.6, shoulder: 7, centerH: p => base(p.x, p.z) + 1.2 * Math.sin(p.s * 0.02),
  extra: p => 0.035 * Math.sin((p.s * Math.PI * 2) / 4.8) * wash(p.s), classify: ad => (ad <= 2.9 ? SID.dirt : SID.gravel) });
const T = offroad.total, jumpAt = [0.40 * T, 0.62 * T];
const jump = s => Math.max(tableHeight(1.6, s - jumpAt[0] + 15), tableHeight(1.6, s - jumpAt[1] + 15));
const win = (f, a, b, e = 0.015) => smooth(a, a + e, f) * (1 - smooth(b - e, b, f));
R.paint(offroad, { core: 5, shoulder: 8,
  centerH: p => { const f = p.s / T; return PG_H + 1.6 * Math.sin(f * Math.PI * 4 + 0.5) + jump(p.s) + 0.22 * Math.sin(p.s * Math.PI * 2 / 16) * win(f, 0.10, 0.22) - 0.45 * win(f, 0.88, 0.96, 0.02); },
  tilt: p => clampK(-p.k * 20, 0.3),
  extra: (p, d) => 0.10 * Math.sin(p.s * 0.85) * Math.sin(d * 1.3 + 1) * win(p.s / T, 0.72, 0.82),
  classify: (ad, p) => { const f = p.s / T; return win(f, 0.72, 0.82, 0.004) > 0.5 ? SID.rock : win(f, 0.88, 0.96, 0.004) > 0.5 ? SID.mud : SID.looseDirt; } });
// PG1 (PROPOSAL, Nov 30): the rallycross crossover, worlds/rallycross.js. Props are placed before it is painted (its own shoulders count as road).
const rxGround = REAL ? (x, z) => realBase(x, z, false) : base;
/** the rallycross course: { line, joker, tires, apex, jokerSign, onCircuit } */
export const RXC = layoutRallycross({ circuit, PG_H, ground: rxGround, clear: (x, z) => !R.isRoad(x, z) && !(REAL && HW.isNear(x, z, 6)), keepOff: [pitLane] });
for (const path of [RXC.line, RXC.joker]) R.paint(path, { ...RXC.paintOpts, classify: (ad, p, d) => SID[RXC.paintOpts.classify(ad, p, d)] });
// PG2 (PROPOSAL, Nov 30): the MX / trophy-cross compound on the hillside west of the HQ, worlds/mx.js (graded into the slope)
/** the MX compound: { main, mid, stakes, start, features } */
export const MXC = layoutMX({ ground: rxGround });
for (const path of [MXC.main, MXC.mid]) R.paint(path, { ...MXC.paintOpts, classify: (ad, p, d) => SID[MXC.paintOpts.classify(ad, p, d)] });
// PG4 (PROPOSAL, Nov 30): the stadium short course on the flat south of the circuit, worlds/stadium.js
/** the stadium: { path, rails, wall, stands, lights, start, features } */
export const SCC = layoutStadium({ floor: PG_H });
R.paint(SCC.path, { ...SCC.paintOpts, classify: (ad, p, d) => SID[SCC.paintOpts.classify(ad, p, d)] });
// PG5 (PROPOSAL, Nov 30): the hill climb up the escarpment south of the Proving Grounds, worlds/hillclimb.js (real map only)
/** the hill climb: { path, rails, spots, start, finish, pad, features } (null on the old county map) */
export const HCC = REAL ? layoutHillClimb({ ground: rxGround }) : null;
if (HCC) { R.paint(HCC.path, { ...HCC.paintOpts, classify: (ad, p, d) => SID[HCC.paintOpts.classify(ad, p, d)] }); R.paintDisc(HCC.pad.x, HCC.pad.z, HCC.pad.r, 8, HCC.pad.y, 'gravel'); }
// M2 (PROPOSAL, Nov 30): four more hill climbs on the slopes west of Walt's, worlds/hillclimb.js MAP_CLIMBS (real map only). They are
// painted on a layer of their own (RC) that goes on AFTER the highways have eased the ground: a highway's banks reach up to 130 m and
// would drag a climb that passes near one down toward the highway's grade. On the highway itself (and 6 m past its edge) the highway wins.
// Their profile follows that eased ground, so a climb leaves its road level with it.
/** the map's hill climbs: [{ id, name, path, rails, spots, start, finish, pad, features }] (empty on the old county map) */
export const MAP_HCC = REAL ? MAP_CLIMBS.map(d => layoutMapClimb(d, { ground: (x, z) => HW.blend(x, z, realBase(x, z, false)), clear: (x, z) => !R.isRoad(x, z) && !HW.isNear(x, z, 12) })) : [];
// M3 (PROPOSAL, Nov 30): two rally stages through the hills, worlds/rallyStage.js STAGES, on the same layer
/** the rally stages: [{ id, name, path, rails, spots, start, finish, features }] (empty on the old county map) */
export const MAP_STAGES = REAL ? STAGES.map(d => layoutStage(d, { ground: (x, z) => HW.blend(x, z, realBase(x, z, false)), clear: (x, z) => !R.isRoad(x, z) && !HW.isNear(x, z, 12) })) : [];
const RC = createRaster(SIZE, CELL);
for (const L of [...MAP_HCC, ...MAP_STAGES]) { RC.paint(L.path, { ...L.paintOpts, classify: (ad, p, d) => SID[L.paintOpts.classify(ad, p, d)] }); if (L.pad) RC.paintDisc(L.pad.x, L.pad.z, L.pad.r, 8, L.pad.y, 'gravel'); }
/** a map hill climb's height over the eased ground b, except on a highway's own width (fading over 6 m past its edge) */
function climbOver(x, z, b) {
  const c = RC.blendAt(x, z, b); if (c === b) return b;
  const q = HW.near(x, z); if (!q || q.past > 2) return c;
  return c + (b - c) * (1 - smooth(q.road.style.half, q.road.style.half + 6, q.d));
}
// PG6 (PROPOSAL, Nov 30): the paddock, spectator parking, RV camping, MX pits and the MX perimeter road, worlds/paddock.js. The lanes are
// painted first and the pads after them (a pad's flat floor wins where a lane runs onto it).
/** the place round the courses: { pads, roads, garages, haulers, tents, cars, rvs, ... } */
export const PDC = layoutPaddock({ ground: rxGround });
for (const rd of PDC.roads) { const o = PDC.paintOpts(rd.kind); R.paint(rd.path, { ...o, classify: (ad, p, d) => SID[o.classify(ad, p, d)], tag: dugTag(rd.path, o.core) }); }
for (const P of Object.values(PDC.pads)) R.paintRect(P.x0, P.x1, P.z0, P.z1, 6, P.y, P.surface);
// Paint paved lanes last so tracks and test trails cannot replace their height or surface.
for (const r of ROADS.filter(r => r.kind === 'street' || r.kind === 'highway')) R.paint(r.path, { ...ROAD_STYLE[r.kind], centerH: p => p.hs });
digPaintedRoads();
/**
 * Digs the tagged dirt and gravel lanes in, once every paint is down: DIG deep across the lane with a DIG_BANK bank, the same as the map's
 * dirt roads. The bed comes up to the ground over DIG_END metres wherever the lane meets something that is not a dug lane (a paved road,
 * a pad or yard, a course, the Proving Grounds circuit), at an open end, at a rail crossing (the rails lie level across the road) and at
 * mapped water (fords stay as they were).
 */
function digPaintedRoads() {
  const mine = new Set(DUG.map(d => d.tag)), rail = REAL ? lineIndex([railPath()]) : null;
  const joined = (d, p) => DUG.some(o => o !== d && o.path.pts.some(q => Math.abs(q.x - p.x) < o.core && Math.abs(q.z - p.z) < o.core && Math.hypot(q.x - p.x, q.z - p.z) < o.core))
    || (REAL && (q => !!q && q.road.kind === 'dirt' && q.d < q.road.style.half)(HW.near(p.x, p.z)));
  for (const d of DUG) {
    const pts = d.path.pts, n = pts.length, band = d.core + DIG_BANK + 1;
    const stop = pts.map(p => R.otherNear(p.x, p.z, band, mine) || (REAL && (HW.pavedAt(p.x, p.z, band) || !!rail.near(p.x, p.z, BALLAST.foot / 2 + band)
      || [0, -d.core, d.core].some(o => BD.waterAt(p.x + p.tz * o, p.z - p.tx * o) != null))));
    if (!d.path.closed) { if (!joined(d, pts[0])) stop[0] = true; if (!joined(d, pts[n - 1])) stop[n - 1] = true; }
    R.dig(d.path, d.tag, rampFromStops(pts, stop, d.path.closed).map(D => DIG * smooth(0, DIG_END, D)), d.core, DIG_BANK);
  }
}
export const startLine = { x: -200 + PG_OFF[0], z: -285 + PG_OFF[1], h: Math.PI / 2 };
/** PG7 (PROPOSAL, Nov 30): the timed courses (start lines, checkpoints, pace notes), worlds/raceTiming.js */
export const PG_COURSES = pgCourses({ circuit, startLine, RXC, MXC, SCC, HCC, climbs: [...MAP_HCC, ...MAP_STAGES] });

// ---------------- public lookups ----------------
const localHeight = R.heightAt(REAL ? (x, z) => realBase(x, z, false) : base), localSurface = RC.surfaceAt(R.surfaceAt(baseSurface));
const groundOnly = REAL ? (x, z) => climbOver(x, z, HW.blend(x, z, localHeight(x, z))) : localHeight;
const bumps = FIELD ? FIELD.heightAt : null;
/** the ground you drive on: the land and roads, plus the whoops, jumps and berms laid on it */
const terrainBeforeDrive = bumps ? (x,z) => groundOnly(x,z) + bumps(x,z) : groundOnly;
const driveCells = new Map();
const cellKey = (x,z) => Math.floor(x/128) * 65536 + Math.floor(z/128);
for (const site of JN?.roadside?.sites || []) {
  const hit = HW.near(site.x, site.z);
  if (!hit) continue;
  const a = hit.road.pts[hit.i], b = hit.road.pts[hit.i+1];
  const rx = a.x + (b.x-a.x)*hit.t, rz = a.z + (b.z-a.z)*hit.t;
  const length = hit.d - hit.road.style.lanes + 0.25;
  if (length <= 0) continue;
  const dx = (rx-site.x)/hit.d, dz = (rz-site.z)/hit.d;
  const endX = site.x + dx*length, endZ = site.z + dz*length;
  const d = { site, dx, dz, length, y0:terrainBeforeDrive(site.x,site.z), y1:terrainBeforeDrive(endX,endZ),
    material:site.type === 'barn' ? 'dirt' : site.type === 'junk' ? 'gravel' : 'asphalt',
    pts:[{x:site.x,z:site.z},{x:endX,z:endZ}] };
  site.drive = { dx, dz, length, material: d.material, pts: d.pts };
  // Index only nearby entrances for wheel, terrain and vegetation queries.
  for (let x=Math.floor((Math.min(site.x,endX)-40)/128); x<=Math.floor((Math.max(site.x,endX)+40)/128); x++)
    for (let z=Math.floor((Math.min(site.z,endZ)-40)/128); z<=Math.floor((Math.max(site.z,endZ)+40)/128); z++) {
      const key=x*65536+z; if (!driveCells.has(key)) driveCells.set(key,[]); driveCells.get(key).push(d);
    }
}
export const driveWidth = (s,length) => 4 + 14*(1-smooth(12,22,s)) + 2*smooth(length-5,length,s);
function accessAt(x,z,baseHeight) {
  const cells = driveCells.get(cellKey(x,z));
  if (cells) for (const d of cells) {
    const vx=x-d.site.x, vz=z-d.site.z, along=vx*d.dx+vz*d.dz, side=Math.abs(vx*d.dz-vz*d.dx);
    const edge=Math.max(side-driveWidth(along,d.length), -19-along, along-d.length);
    if (baseHeight === undefined) { if (edge <= 0) return d.material; continue; }
    if (edge >= 5 || along > d.length) continue;
    const target=d.y0+(d.y1-d.y0)*smooth(10,d.length,along);
    return baseHeight+(target-baseHeight)*(1-smooth(0,5,edge))*smooth(0,3,d.length-along);
  }
  return baseHeight;
}
// World plan F2 (PROPOSAL): the rail line (worlds/railLine.js) on its stone bed. The bed is part of the ground, so wheels ride up
// onto it; it sinks to nothing where a road crosses, and the rails there sit in the road. ?realmap only.
export const RAIL = REAL ? (() => {
  const main = railPath(), sidings = SIDINGS.map(sd => offsetPath(main, sd.off, sd.s0, sd.s1)), all = [main, ...sidings];
  const xs = all.flat().map(p => p.x), zs = all.flat().map(p => p.z), pad = BALLAST.foot;
  return { main, sidings, index: lineIndex(all), box: { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad } };
})() : null;
let railX = null;
/** where the track crosses a road (worked out once the highways are in) */
export const railCrossings = () => !RAIL || !HW ? [] : railX ??= railCrossingsOf(RAIL.main, [
  ...ROADS.map(r => ({ pts: r.path.pts, half: { highway: 5.5, street: 5, gravel: 4, dirt: 3.2 }[r.kind] ?? 4, name: r.kind })),
  ...HW.roads.map(r => ({ pts: r.pts, half: r.style.half, name: r.name || r.kind }))]);
/** metres the stone bed stands above the ground at (x, z): 0 off the bed and at road crossings */
export function railBed(x, z) {
  const b = RAIL?.box; if (!b || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return 0;
  const n = RAIL.index.near(x, z, BALLAST.foot / 2); if (!n) return 0;
  let k = 1;
  if (n.line === 0) {
    const s = RAIL.main[n.i].s + n.t * RAIL_STEP;
    if (railBridges().some(b => s > b.s0 && s < b.s1)) return 0;   // over a creek the track is on its bridge: no bed, the water runs under
    for (const c of railCrossings()) k = Math.min(k, Math.max(0, Math.min(1, (Math.abs(s - c.s) - c.half / Math.sin(c.angle * Math.PI / 180) - 2) / 12)));
  }
  return ballastAt(n.d) * k;
}
let railBr = null;
/** where the main line crosses a creek (Dec 6: the line to Calexico crosses one) it runs level on a short bridge from bank to bank, the
 *  top of its bed carried across: [{ s0, s1, y0, y1 }] (y: the top of the bed at each end). Worked out once the creeks are in. */
export const railBridges = () => !RAIL || !FIELD ? [] : railBr ??= (() => {
  const L = RAIL.main, bare = p => accessAt(p.x, p.z, terrainBeforeDrive(p.x, p.z)), out = [];
  const wet = L.map(p => FIELD.waterDepthAt(p.x, p.z, groundOnly(p.x, p.z)) > 0);
  for (let i = 0; i < L.length; i++) {
    if (!wet[i]) continue;
    let j = i; while (j + 1 < L.length && (wet[j + 1] || wet.slice(j + 2, j + 5).some(Boolean))) j++;
    let a = Math.max(0, i - 2), b = Math.min(L.length - 1, j + 2);   // each end on the highest ground within 24 m of the water: the top of the bank
    for (let q = a; q >= Math.max(0, i - 6); q--) if (bare(L[q]) > bare(L[a])) a = q;
    for (let q = b; q <= Math.min(L.length - 1, j + 6); q++) if (bare(L[q]) > bare(L[b])) b = q;
    out.push({ s0: L[a].s, s1: L[b].s, y0: bare(L[a]) + BALLAST.h, y1: bare(L[b]) + BALLAST.h });
    i = b;
  }
  return out;
})();
/** the top of the bed on a bridge at (x, z), or null off the bridges */
export function railDeck(x, z) {
  const B = railBridges(); if (!B.length) return null;
  const n = RAIL.index.near(x, z, BALLAST.foot / 2 + 1); if (!n || n.line !== 0) return null;
  const s = RAIL.main[n.i].s + n.t * (RAIL.main[n.i + 1].s - RAIL.main[n.i].s);
  for (const b of B) if (s >= b.s0 && s <= b.s1) return b.y0 + (b.y1 - b.y0) * (s - b.s0) / (b.s1 - b.s0);
  return null;
}
/** the top of the track's bed at (x, z): on a bridge its deck, else the ground (which carries the bed) */
export const railTop = (x, z) => railDeck(x, z) ?? height(x, z);
export const height = (x,z) => accessAt(x,z,terrainBeforeDrive(x,z)) + (RAIL ? railBed(x, z) : 0);
export const offroadFeatureCount = FIELD ? FIELD.count : 0;
/** metres of creek / river water over the ground at (x, z), 0 = dry */
export const waterDepthAt = FIELD ? (x, z) => FIELD.waterDepthAt(x, z, groundOnly(x, z)) : () => 0;
export const wildTrees = () => FIELD?.trees || [];
export const wildCreeks = () => FIELD?.creeks || [];
export const wildDecks = () => FIELD?.decks || [];
/** the current at (x, z) while in water: { x, z, k } or null (dry land, bridges) */
export const waterFlowAt = FIELD ? (x, z) => (FIELD.waterDepthAt(x, z, groundOnly(x, z)) > 0.05 ? FIELD.flowAt(x, z) : null) : () => null;
export const wildTrunksNear = FIELD ? FIELD.trunksNear : () => [];
export const offroadPlan = () => FEAT;   // test / map hook
export const surface = (x, z) => { if (localPavedAt(x, z)) return SURFACES.asphalt; if (RAIL && railBed(x, z) > 0.05) return SURFACES.gravel; if (FIELD && waterDepthAt(x, z) > 0.05) return SURFACES.mud; /* a creek bed is wet mud */ if (REAL) { const paved = HW.surfaceKey(x, z); if (paved === 'asphalt' || paved === 'gravel') return SURFACES[paved]; } const drive = accessAt(x,z); return drive ? SURFACES[drive] : localSurface(x, z); };
BIO.paint(R, { SID, ground: base, height });   // biome rivers and trails (after the roads they leave)
export const isRoad = REAL ? (x, z) => (x >= -HALF && x < HALF && z >= -HALF && z < HALF && (R.isRoad(x, z) || RC.isRoad(x, z))) || HW.isNear(x, z, 3) || !!accessAt(x,z) : R.isRoad;
// ---------------- floors: slabs and paving that stand above the levelled pad (what wheels and feet actually stand on) ----------------
// [site, x0, x1, z0, z1, top above the pad] in site-local metres, or [site, 'disc', cx, cz, r, top]
const FLOORS = [
  ['garage', -7.6, 7.6, -6.6, 6.6, 0.12], ['garage', 7.6, 13.6, -6.6, 6.6, 0.12], ['garage', 7.6, 13, 6.0, 9.6, 0.12],   // side bay + its apron (sideBay.js)
  ['garage', -4.5, 4.5, 6.0, 11.1, 0.12], ['garage', -13.6, -6.8, -6.3, 6.3, 0.12],   // left service wing
  ['warehouse', -12, 12, -8, 8, 0.12],
  ['shack1', -2.6, 2.6, -2.2, 2.2, 0.1], ['shack2', -2.6, 2.6, -2.2, 2.2, 0.1], ['shack3', -2.6, 2.6, -2.2, 2.2, 0.1],
  ['lot', -30, 30, -20, 22, 0.05], ['gas', 'disc', 0, 3, 19.5, 0.045],
];
const floorList = FLOORS.map(([id, ...f]) => ({ s: SITES[id], f, R: f[0] === 'disc' ? f[3] + Math.hypot(f[1], f[2]) : Math.hypot(Math.max(-f[0], f[1]), Math.max(-f[2], f[3])) }));
/** walkable floors built by the player (foundations, floors): { x0, x1, z0, z1, top } in world metres, top absolute. Filled by game/home.js. */
export const dynFloors = [];
/** the top of whatever floor is under (x, z), or -Infinity */
export function floorAt(x, z) {
  let top = -Infinity;
  for (const f of dynFloors) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1 && f.top > top) top = f.top;
  for (const { s, f, R: r } of floorList) {
    const dx = x - s.x, dz = z - s.z; if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
    const c = Math.cos(s.rot), n = Math.sin(s.rot), lx = dx * c - dz * n, lz = dx * n + dz * c;
    const inside = f[0] === 'disc' ? Math.hypot(lx - f[1], lz - f[2]) <= f[3] : lx >= f[0] && lx <= f[1] && lz >= f[2] && lz <= f[3];
    if (inside) top = Math.max(top, s.y + (f[0] === 'disc' ? f[4] : f[4]));
  }
  return top;
}
export const onCore = REAL ? (x, z) => R.isCore(x, z) || RC.isCore(x, z) || HW.isNear(x, z) : R.isCore;
export const baseHeight = base;
/** what you stand / drive on: the terrain, or a slab or paving on top of it */
export const groundHeight = (x, z) => Math.max(height(x, z), floorAt(x, z));

/** where you are, for the HUD */
export function areaAt(x, z) {
  const near = (k, r) => Math.hypot(x - SITES[k].x, z - SITES[k].z) < r;
  if (near('garage', 70)) return "Grandpa's garage";
  if (near('lot', 50)) return "Honest Al's"; if (near('gas', 32)) return "Dusty's Fuel"; if (near('shop', 26)) return 'Baja Parts';
  if (near('barn', 40)) return 'Hollis farm'; if (near('warehouse', 36)) return 'Salvage & Surplus';
  if (near('shack1', 20) || near('shack2', 20) || near('shack3', 20)) return 'Old shack';
  const m = masks(x, z);
  if (m.town > 0.2) return 'Dry Wells'; if (m.pg > 0.3) return 'Proving Grounds'; if (m.lake > 0.3) return 'Bitter Lake';
  if (m.dunes > 0.3) return 'Sidewinder Dunes'; if (m.canyon > 0.3) return 'Red Rock Canyon'; if (m.farm > 0.3) return 'Hollis farm';
  if (m.bio > 0.3) { const d = BIO.dominant(x, z); if (d) return d.def.name; }
  if (REAL) { const q = HW.near(x, z); if (q && q.d < 25 && q.road.name) return q.road.name; }
  if (Math.abs(x - hwX(z)) < 30 && (!REAL || (z > -1600 && z < 790))) return 'Highway 9';
  if (ringMetric(x, z) > RING0) return 'The Sierra';
  return 'Open desert';
}
const front = (id, d, back = false) => { const s = SITES[id], [x, z] = toWorld(s, 0, d); return { x, z, h: s.rot + (back ? 0 : Math.PI) }; };
/** dev teleports (number keys) */
export const spawns = [
  { key: '0', name: "Grandpa's garage", x: 0, z: 40, h: Math.PI },
  { key: '1', name: 'Dry Wells', x: 1240, z: 600, h: Math.PI / 2 },
  { key: '2', name: "Honest Al's", ...front('lot', 46) },
  { key: '3', name: 'Proving Grounds circuit', x: startLine.x, z: startLine.z, h: startLine.h },
  { key: '4', name: 'Off-road track', x: offroad.pts[0].x, z: offroad.pts[0].z, h: offroad.pts[0].h },
  { key: '5', name: 'Sidewinder Dunes', x: -1668, z: 495, h: -Math.PI / 2 },
  { key: '6', name: 'Bitter Lake', x: -830, z: -1300, h: Math.PI },
  { key: '7', name: 'Red Rock Canyon', x: canyonEnd[0], z: canyonEnd[1], h: 0 },
  { key: '8', name: 'Hollis farm', x: -910, z: 952, h: -Math.PI / 2 },
  { key: '9', name: 'Salvage warehouse', ...front('warehouse', 18) },
  // biome dev teleports on the - = [ ] keys (`code` = the real key; the pause menu sends Digit + key)
  { key: '-', code: 'Minus', name: 'Grassland', x: -2050, z: -2050, h: 0 },
  { key: '=', code: 'Equal', name: 'Forest Mountain base', x: 900, z: 1985, h: -Math.PI / 2 + 0.3 },
  { key: '[', code: 'BracketLeft', name: 'Mountain river ford', x: 1625, z: 2330, h: -Math.PI * 0.6 },
  { key: ']', code: 'BracketRight', name: 'Summit lookout', x: 2040, z: 2024, h: 3.9 },
  { key: ';', code: 'Semicolon', name: 'MX compound start', x: MXC.start.x, z: MXC.start.z, h: MXC.start.h },
  { key: '/', code: 'Slash', name: 'Stadium short course', x: SCC.start.x, z: SCC.start.z, h: SCC.start.h },
  ...(REAL ? [{ key: "'", code: 'Quote', name: 'Stomping grounds', x: STOMP.x - 150, z: STOMP.z, h: Math.PI / 2 }] : []),
  ...(HCC ? [{ key: ',', code: 'Comma', name: 'Hill climb start', x: HCC.start.x, z: HCC.start.z, h: HCC.start.h }] : []),
  { key: '.', code: 'Period', name: 'PG paddock', ...PDC.spawn },
  { key: ';', code: 'Semicolon', name: 'Scrubland (south, on Highway 9)', x: hwX(3300), z: 3300, h: 0 },   // on the highway's centre line
  { key: 'Bksl', code: 'Backslash', name: 'The coast (west strip)', x: -4300, z: 0, h: -Math.PI / 2 },   // PROPOSAL: region 3
  { key: "'", code: 'Quote', name: 'Dry lakebed (east strip)', x: 3900, z: 750, h: Math.PI / 2 },   // PROPOSAL: region 2
];
/** road signs at the junctions: [x, z, facing, lines] */
export const SIGNS = [
  [20, 137, Math.PI, ['OLD MILL RD', '← DUNES 1.2 mi', 'HWY 9 →  0.5 mi']],
  [-288, 194, Math.PI, ['LAKEBED RD', '↓ BITTER LAKE 1 mi']],
  [212, 185, Math.PI, ['CANYON RD', '↑ HOLLIS FARM · RED ROCK']],
  [J.mill[0] + 35, 172, -Math.PI / 2, ['HWY 9', '↑ DRY WELLS 2 · ↓ PROVING GROUNDS']],
  [J.main[0] + 20, 618, -Math.PI / 2, ['DRY WELLS', 'pop. 212']],
  [J.pg[0] + 17, -1564, -Math.PI / 2, ['PROVING GROUNDS', 'closed 1989 · keep out']],
  [-1490, 276, Math.PI / 2, ['SIDEWINDER DUNES', 'soft sand · air down']],
  [canyonEnd[0] + 12, canyonEnd[1] - 13, 0, ['RED ROCK TRAIL', 'high clearance only']],
];
/** Dry Wells' layout offset (storefronts and street trees were laid out round the old town centre) */
export { TOWN_D };
