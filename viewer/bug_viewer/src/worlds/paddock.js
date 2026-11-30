// PG6 (PROPOSAL, Nov 30; "the place round it" in docs/WORLD_PLAN.md): what a race weekend needs round the Proving Grounds' courses.
// The paddock is a hard-packed pad west of the HQ -> off-road track road. It has pit garages along its north edge and two rows of team
// haulers with their awnings out, pop-up tents, and light poles. On its west edge an MX grandstand and the race control tower look
// across the dirt strip at the MX compound. Spectator parking lies between the circuit pits and the stadium, with a lane through to
// the stadium's west gate. An RV and camping field sits north of the paddock on a loop lane. The MX pits (sign-up, tech, restrooms,
// pickups and tents) are beside the MX start. The MX perimeter road leaves the PG access road, climbs round the west and north of
// the MX compound, crosses the dirt strip and joins the camping loop. Names, sizes and positions are proposals.
import { makePath } from './kit.js';
import { gradeProfile } from './mx.js';

/** the flat pads (world metres): painted flat at `y`, with this surface */
export const PADS = {
  paddock: { x0: 1618, x1: 1775, z0: -1960, z1: -1805, surface: 'hardpack' },
  parking: { x0: 1806, x1: 1896, z0: -1783, z1: -1713, surface: 'hardpack' },
  mxPits: { x0: 1455, x1: 1488, z0: -1782, z1: -1600, surface: 'hardpack' },
};
/** the camping field: natural ground round the loop lane */
export const CAMP = { x0: 1652, x1: 1868, z0: -2072, z1: -1978 };
export const PD = { lane: 3.6, laneShoulder: 8, perimGrade: 0.12 };

/** the lanes and roads (PROPOSAL lines) */
export const CAMP_LOOP_CTRL = [
  [1680, -1990], [1760, -1991], [1840, -1990], [1855, -1995], [1860, -2010], [1860, -2035], [1855, -2050], [1840, -2055],
  [1760, -2056], [1680, -2055], [1665, -2050], [1660, -2035], [1660, -2010], [1665, -1995],
];
export const CAMP_SPUR_CTRL = [[1767, -1948], [1767, -1962], [1767, -1976], [1767, -1990]];
export const GATE_CTRL = [[1813, -1832], [1795, -1832], [1778, -1832], [1765, -1832]];
export const STADIUM_LANE_CTRL = [[1782, -1791], [1830, -1790], [1870, -1790], [1915, -1790]];
export const PERIM_CTRL = [
  [1150, -1584], [1152, -1630], [1155, -1700], [1156, -1800], [1158, -1900], [1162, -1980], [1175, -2030], [1210, -2052], [1280, -2058],
  [1370, -2058], [1450, -2054], [1520, -2045], [1565, -2030], [1606, -2014], [1640, -2012], [1660, -2018],
];

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const inPad = (P, x, z, m = 0) => x >= P.x0 - m && x <= P.x1 + m && z >= P.z0 - m && z <= P.z1 + m;
/** which pad (x, z) is on, or null */
export const padAt = (x, z) => Object.values(PADS).find(P => inPad(P, x, z)) || null;
/** the pads' surface: SURFACES key or null */
export const paddockSurface = (x, z) => padAt(x, z)?.surface ?? null;

const TEAM = ['#2f5d8a', '#c8402e', '#e9e6de', '#d9b13b', '#3f7f5a', '#22252a', '#6c3f8f', '#e07a2a', '#5a7f9a', '#9a2f3a'];
const CAR = ['#e9e6de', '#c9cbcc', '#22252a', '#8a8d8f', '#9a2f3a', '#2f5d8a', '#3f5a3f', '#b8a27a', '#6c7378', '#d9d4c4', '#5a3a2a', '#c8572b'];
const CANOPY = ['#2f5d8a', '#c8402e', '#e9e6de', '#d9b13b', '#3f7f5a', '#e07a2a', '#22252a'];

/**
 * The layout. `ground(x, z)` is the natural ground.
 * Returns the pads with their heights, the roads with heights (`p.ph` on each point), and the props as plain lists.
 */
export function layoutPaddock({ ground }) {
  const r = rng(6106);
  // each pad is laid flat at the mean of the ground under it (the lanes run onto it without a step)
  const meanGround = P => { let s = 0, n = 0; for (let x = P.x0; x <= P.x1; x += 5) for (let z = P.z0; z <= P.z1; z += 5) { s += ground(x, z); n++; } return s / n; };
  const pads = Object.fromEntries(Object.entries(PADS).map(([k, P]) => [k, { ...P, y: meanGround(P) }]));
  // the roads: graded into the ground (the perimeter road climbs and drops 30 m; the rest lie on the flat)
  const mk = (name, ctrl, closed, grade, kind) => {
    const path = makePath(ctrl, closed), H = gradeProfile(path, ground, { maxGrade: grade, win: 10 });
    path.pts.forEach((p, i) => { p.ph = H[i]; });
    return { name, path, kind };
  };
  const roads = [
    mk('PG camping loop', CAMP_LOOP_CTRL, true, 0.08, 'dirt'),
    mk('PG camping spur', CAMP_SPUR_CTRL, false, 0.08, 'gravel'),
    mk('PG paddock gate', GATE_CTRL, false, 0.08, 'gravel'),
    mk('PG stadium lane', STADIUM_LANE_CTRL, false, 0.08, 'gravel'),
    mk('MX perimeter road', PERIM_CTRL, false, PD.perimGrade, 'gravel'),
  ];
  const paintOpts = kind => ({
    core: PD.lane, shoulder: PD.laneShoulder, centerH: p => p.ph,
    classify: ad => (kind === 'gravel' ? (ad <= 2.6 ? 'gravel' : 'dirt') : ad <= 2.2 ? 'dirt' : 'looseDirt'),
  });

  // ---- the paddock: pit garages (north edge), two hauler rows (cabs facing each other), the tent rows, the MX grandstand and race control
  const garages = [{ x: 1673, z: -1952, len: 50, ry: 0 }, { x: 1731, z: -1952, len: 50, ry: 0 }];   // doors face south (+z)
  const haulers = [], awnings = [], tents = [];
  for (let k = 0; k < 12; k++) {
    const x = 1650 + k * 10;
    haulers.push({ x, z: -1914.5, ry: 0, color: TEAM[k % TEAM.length] });   // cab south, trailer rear toward the garages
    haulers.push({ x, z: -1871.5, ry: Math.PI, color: TEAM[(k + 5) % TEAM.length] });   // cab north, rear toward the tent rows
    awnings.push({ x: x + 3.3, z: -1920, ry: 0, w: 4, d: 10, color: TEAM[k % TEAM.length] });
    awnings.push({ x: x + 3.3, z: -1866, ry: 0, w: 4, d: 10, color: TEAM[(k + 5) % TEAM.length] });
  }
  for (const z of [-1846, -1832, -1818]) for (let k = 0; k < 9; k++) {
    const x = 1652 + k * 12; if (z === -1832 && x > 1740) continue;   // the gate lane comes in here
    const wide = r() < 0.3;
    tents.push({ x, z, ry: 0, w: wide ? 6 : 3, d: 3, color: CANOPY[Math.floor(r() * CANOPY.length)] });
  }
  const stands = [{ x: 1628, z: -1865, len: 80, ry: -Math.PI / 2 }];   // faces west, across the dirt strip at the MX home straight
  const tower = { x: 1630, z: -1815, ry: -Math.PI / 2 };

  // ---- spectator parking: rows of cars nose to the aisles, a north-south aisle down the middle, the stadium lane along the south edge
  const cars = [];
  const rows = [[-1717.5, 0], [-1732.5, Math.PI], [-1738.3, 0], [-1753, Math.PI], [-1758.8, 0], [-1773.5, Math.PI], [-1779.3, 0]];
  for (const [z, ry] of rows) for (let k = 0; k < 30; k++) {
    const x = 1810.5 + k * 2.8; if (x > 1846 && x < 1856) continue;   // the middle aisle
    if (r() < 0.58) cars.push({ x, z, ry: ry + (r() - 0.5) * 0.06, color: CAR[Math.floor(r() * CAR.length)], pickup: r() < 0.3 });
  }

  // ---- the camping field: RV sites along the inside and outside of the loop, each with a tent, a fire ring or a shade canopy
  const rvs = [], campTents = [], fires = [];
  // rows: [z, facing, which way the site's own ground lies (away from the lane)]
  for (const [z, ry, inward] of [[-2001.5, Math.PI, -1], [-2043.5, 0, 1], [-2065.5, Math.PI, -1]]) for (let k = 0; k < 13; k++) {
    const x = 1680 + k * 13, outside = z === -2065.5, u = r();
    if (u < 0.15) { campTents.push({ x, z: z + inward * 2, ry: r() * 6, color: CANOPY[Math.floor(r() * CANOPY.length)] }); continue; }
    const kind = u < 0.55 ? 'motorhome' : u < 0.85 ? 'trailer' : 'van';
    rvs.push({ x, z, ry, kind, color: TEAM[Math.floor(r() * TEAM.length)] });
    if (kind === 'trailer') cars.push({ x: x + 5, z, ry: ry + Math.PI, color: CAR[Math.floor(r() * CAR.length)], pickup: true });
    if (outside) continue;
    if (r() < 0.6) campTents.push({ x: x - 3.5, z: z + inward * 9, ry: r() * 6, color: CANOPY[Math.floor(r() * CANOPY.length)] });
    fires.push({ x: x + 2, z: z + inward * 11 });
  }

  // ---- the MX pits: sign-up, tech and the restroom block on the west edge; pickups and pop-up tents down the pad
  const buildings = [   // len along the front, dep front to back; they face east onto the pad
    { x: 1461, z: -1618, len: 12, dep: 8, h: 3.6, ry: Math.PI / 2, title: 'SIGN-UP', sub: 'MX compound', color: '#c7c2b4' },
    { x: 1461, z: -1640, len: 12, dep: 8, h: 4.2, ry: Math.PI / 2, title: 'TECH', sub: 'inspection', color: '#a9b6b0' },
    { x: 1461, z: -1660, len: 9, dep: 6, h: 3.2, ry: Math.PI / 2, title: 'RESTROOMS', sub: '', color: '#d8cfb4' },
  ];
  for (let k = 0; k < 10; k++) {
    const z = -1684 - k * 9.5;
    tents.push({ x: 1466, z, ry: 0, w: 3, d: 3, color: CANOPY[Math.floor(r() * CANOPY.length)] });
    if (r() < 0.8) cars.push({ x: 1479, z, ry: r() < 0.5 ? 0 : Math.PI, color: CAR[Math.floor(r() * CAR.length)], pickup: true });
  }

  // ---- light poles round the paddock, the parking, the camping field and the MX pits
  const lights = [
    [1642, -1810], [1700, -1808], [1772, -1810], [1642, -1893], [1772, -1893], [1642, -1936], [1772, -1936],
    [1851, -1725], [1851, -1765], [1805, -1745], [1897, -1745],
    [1700, -2022], [1767, -2022], [1834, -2022],
    [1491, -1606], [1491, -1690], [1491, -1775],
  ].map(([x, z]) => ({ x, z }));

  const signs = [
    { x: 1800, z: -1842, ry: Math.PI / 2, title: 'PADDOCK', sub: 'teams · haulers · pit garages' },
    { x: 1800, z: -1784, ry: -Math.PI / 2, title: 'PARKING', sub: 'stadium · circuit · spectators' },
    { x: 1778, z: -1968, ry: 0, title: 'RV CAMPING', sub: 'quiet after ten' },
    { x: 1495, z: -1598, ry: 0, title: 'MX PITS', sub: 'sign-up · tech' },
  ];
  const spawn = { x: 1795, z: -1832, h: -Math.PI / 2 };   // on the gate lane, facing west into the paddock
  return { pads, roads, paintOpts, garages, haulers, awnings, tents, stands, tower, cars, rvs, campTents, fires, buildings, lights, signs, spawn };
}

/** solid circles [x, z, r, top] with tops above the ground: one or a few per prop (the obstacle list is scanned every physics step) */
export function paddockColliders(L) {
  const out = [];
  const line = (x, z, ry, len, r, top, step) => { const ax = Math.sin(ry), az = Math.cos(ry), n = Math.max(1, Math.round(len / step)); for (let i = 0; i <= n; i++) { const t = -len / 2 + (len * i) / n; out.push([x + ax * t, z + az * t, r, top]); } };
  for (const g of L.garages) line(g.x, g.z, Math.PI / 2, g.len - 10, 5.4, 5.5, 4);
  for (const h of L.haulers) line(h.x, h.z, h.ry, 16, 1.3, 4, 5.3);
  for (const s of L.stands) line(s.x, s.z, s.ry + Math.PI / 2, s.len - 10, 5.4, 6.1, 4);
  out.push([L.tower.x, L.tower.z, 3.4, 10]);
  for (const c of L.cars) out.push([c.x, c.z, 1.3, 1.6]);
  for (const v of L.rvs) line(v.x, v.z, v.ry, v.kind === 'van' ? 2.5 : 5.5, 1.3, 3.2, 2.75);
  for (const t of L.tents) out.push([t.x, t.z, 1.3, 2.9]);
  for (const t of L.campTents) out.push([t.x, t.z, 1, 1.3]);
  for (const b of L.buildings) line(b.x, b.z, b.ry + Math.PI / 2, Math.max(0.1, b.len - b.dep), b.dep / 2, b.h, 3);
  for (const l of L.lights) out.push([l.x, l.z, 0.3, 14]);
  for (const s of L.signs) out.push([s.x, s.z, 0.3, 2.6]);
  return out;
}

/** 1 on a pad, the camping field or a lane (rocks, cacti and trees are cleared off them), else 0 */
export function paddockMask(L) {
  const cell = 8, keys = new Set(), key = (x, z) => Math.floor(x / cell) * 100003 + Math.floor(z / cell);
  const mark = (x, z, r) => { for (let dx = -r; dx <= r; dx += cell / 2) for (let dz = -r; dz <= r; dz += cell / 2) if (dx * dx + dz * dz <= r * r) keys.add(key(x + dx, z + dz)); };
  for (const rd of L.roads) for (let i = 0; i < rd.path.pts.length; i += 8) mark(rd.path.pts[i].x, rd.path.pts[i].z, 14);
  for (const P of [...Object.values(L.pads), { x0: CAMP.x0, x1: CAMP.x1, z0: CAMP.z0, z1: CAMP.z1 }]) for (let x = P.x0 - 10; x <= P.x1 + 10; x += cell / 2) for (let z = P.z0 - 10; z <= P.z1 + 10; z += cell / 2) keys.add(key(x, z));
  return (x, z) => (keys.has(key(x, z)) ? 1 : 0);
}
