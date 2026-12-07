// PG1 (PROPOSAL, Nov 30; Chris: "rally cross circuit crossover ... X Games rallycross plus circuit plus off-road"): the rallycross course at the
// Proving Grounds. A lap starts on the circuit's start straight (asphalt), leaves it for a dirt loop on the east flats, crosses the circuit at grade
// into the infield (gap jump), crosses it again out to the back flats (rollers, a tabletop, the joker), crosses back into the infield and rejoins the
// asphalt just before the start line. Layout and names are proposals until Chris has seen them. Pure: county.js paints it and places the props.
import { makePath, smooth } from './kit.js';
import { tableHeight, tableLengths } from './offroadFeatures.js';

/** the old test center's circuit (world metres; county.js draws it): the start line is at the first point, heading +x */
export const CIRCUIT_CTRL = [[1800, -1665], [1900, -1665], [1970, -1650], [2010, -1595], [1990, -1530], [1930, -1492], [1870, -1507], [1810, -1477], [1750, -1492], [1685, -1512], [1663, -1572], [1685, -1632], [1730, -1663]];
/** the dirt line: leaves the circuit 100 m after the start line and rejoins it 15 m before it (world metres) */
export const RX_LINE_CTRL = [
  [1898, -1665], [1930, -1666], [1965, -1671], [2000, -1675], [2035, -1676], [2070, -1672], [2108, -1664], [2141, -1643],
  [2162, -1608], [2166, -1568], [2152, -1532], [2122, -1506], [2084, -1497], [2047, -1505], [2013, -1526], [1981, -1549],
  [1944, -1568], [1905, -1577], [1867, -1571], [1840, -1544], [1828, -1506], [1824, -1467], [1843, -1428], [1860, -1390],
  [1854, -1350], [1828, -1314], [1789, -1298], [1748, -1298], [1709, -1313], [1683, -1336], [1668, -1373], [1668, -1412],
  [1681, -1450], [1699, -1486], [1714, -1522], [1723, -1558], [1729, -1593], [1740, -1628], [1759, -1653], [1785, -1665],
];
/** the joker: taken once a race (leaves the line after the second crossing, rejoins before the third). Built to cost time, like a real
 *  joker (Chris, Dec 6): a short straight, an eased left-hander onto the back flats, a long straight, then a tight eased hairpin (R 16.6)
 *  down to the rejoin; ~2 s slower than the 368 m of main line it skips (DRIVE yardstick). Points 5 m apart at 0.1 m: rounding them adds kinks. */
export const RX_JOKER_CTRL = [
  [1843, -1428], [1842.3, -1422.9], [1841.6, -1417.9], [1840.8, -1413], [1840, -1408.1], [1839.3, -1403.1], [1838.5, -1398.2], [1837.7, -1393.2],
  [1836.4, -1388.4], [1834.3, -1383.9], [1831.2, -1380], [1827.2, -1377], [1822.8, -1374.7], [1818.2, -1372.6], [1813.6, -1370.6], [1809, -1368.6],
  [1804.5, -1366.6], [1799.9, -1364.6], [1795.3, -1362.6], [1790.7, -1360.6], [1786.1, -1358.6], [1781.6, -1356.6], [1777, -1354.6], [1772.4, -1352.6],
  [1767.8, -1350.6], [1763.2, -1348.6], [1758.7, -1346.6], [1754.1, -1344.6], [1749.5, -1342.6], [1744.9, -1340.6], [1740.3, -1338.7], [1735.5, -1337.3],
  [1730.5, -1336.8], [1725.6, -1337.6], [1721.2, -1340], [1717.5, -1343.3], [1714.3, -1347.1], [1711.4, -1351.2], [1708.5, -1355.2], [1705.5, -1359.3],
  [1702.6, -1363.4], [1699.7, -1367.4], [1696.8, -1371.5], [1693.9, -1375.6], [1691, -1379.6], [1688.1, -1383.7], [1685.2, -1387.8], [1682.3, -1391.8],
  [1679.4, -1395.9], [1676.4, -1400], [1673.5, -1404], [1670.6, -1408.1], [1668, -1412],
];

/** where the features sit (world metres; each is taken at the nearest point of its line, so it must lie ON the line, within 3 m):
 *  lip: the gap jump's kicker lip, rollers: the first roller, table: the middle of the tabletop, jokerOut / jokerIn: where the joker leaves and
 *  rejoins the main line (the joker's own first and last points), jokerSign: the joker board, beside the line where the joker leaves it */
export const RX_SPOTS = { lip: [1944, -1568], rollers: [2000, -1675], table: [1768, -1296], jokerOut: [1843, -1428], jokerIn: [1668, -1412], jokerSign: [1854, -1433] };
export const RX = { core: 6, shoulder: 6 };
const GAP_H = 1.8, GAP_UP = 12;
/** the gap jump along the line, u metres from the lip: a kicker, a 5 m gap, a landing deck and a long down ramp (faces no steeper than 0.68) */
export function gapJump(u) {
  if (u < -GAP_UP || u > 29) return 0;
  if (u <= 0) { const t = (u + GAP_UP) / GAP_UP; return GAP_H * t * t; }
  if (u <= 4) return GAP_H * (1 - smooth(0, 4, u));
  if (u <= 9) return 0;
  if (u <= 13) return GAP_H * smooth(9, 13, u);
  if (u <= 15) return GAP_H;
  return GAP_H * (1 - smooth(15, 29, u));
}
/** the gap spans the left 8 m of the track; the right edge is a flat chicken line round it */
export const gapLane = d => 1 - smooth(2, 4, d);
/** three rollers on the east straight */
export const rollers = u => (u > 0 && u < 30 ? 0.5 * (0.5 - 0.5 * Math.cos((2 * Math.PI * u) / 10)) : 0);
const TAB_H = 1.4, TAB = tableLengths(TAB_H);

/**
 * The circuit's banking at each of its points (`bank`, a cross slope: + tilts up to the left), flattened out where the dirt line crosses it:
 * level within 15 m of a crossing (full banking from 45 m) and where the dirt line runs within 8 m of its centre (full from 20 m). The crossings were on banked bends, so the dirt line climbed 1.1 m in 4 m onto the
 * asphalt and fell 2.4 m across it: a kicker at 90 km/h (Dec 6, Chris: "a lot of unflowy bumps"). Sets q.bank on the circuit's points.
 */
export function bankCircuit(circuit, lineCtrl = RX_LINE_CTRL) {
  const line = makePath(lineCtrl, false), mid = line.pts.filter(p => p.s > 30 && p.s < line.total - 30), T = circuit.total, cross = [];
  for (const q of circuit.pts) {
    let b = Infinity; for (const p of mid) { if (Math.abs(p.x - q.x) > 3 || Math.abs(p.z - q.z) > 3) continue; b = Math.min(b, Math.hypot(p.x - q.x, p.z - q.z)); }
    if (b < 1.5 && !cross.some(s => Math.abs(s - q.s) < 20)) cross.push(q.s);
  }
  // ...and where the dirt line runs onto the asphalt at its ends (it rejoined on the banked last bend: a crest that threw a car at 60 km/h)
  for (const q of circuit.pts) {
    let d = Infinity; for (const s of cross) { const u = Math.abs(q.s - s); d = Math.min(d, u, T - u); }
    let e = Infinity; for (const p of line.pts) { if (Math.abs(p.x - q.x) > 20 || Math.abs(p.z - q.z) > 20) continue; e = Math.min(e, Math.hypot(p.x - q.x, p.z - q.z)); }
    q.bank = clampK(-q.k * 14, 0.12) * smooth(15, 45, d) * smooth(8, 20, e);
  }
  return cross;
}

const nearestS = (path, x, z) => { let b = Infinity, s = 0; for (const p of path.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; s = p.s; } } return s; };
const clampK = (v, a) => Math.max(-a, Math.min(a, v));

/**
 * Where the rallycross leaves and rejoins the circuit, marked (Dec 6, Chris: "still hard to see where the exit and entrance is on the
 * rallycross"; ChatGPT's PG_EntryArch, PG_ArrowBoard, PG_ChevronSign, PG_CourseFlag). Boards face the traffic they are for; an arrow
 * board's arrow points to the driver's right unless `left`.
 *   arch: over the dirt line where it has left the asphalt (both pillars 12 m or more off the circuit's centre line)
 *   arrows: one in the gap where the two lines part (pointing to the dirt line), one where the dirt line meets the asphalt again
 *   chevrons: round the outside of the dirt line's last bend onto the start straight
 *   flags: both edges of the dirt line's first and last 110 m
 * keepOff: other paths ({ pts }) props stay 8 m off (the pit lane).
 */
export function rxMarks(line, circuit, keepOff = []) {
  const pts = line.pts, T = line.total, near = (a, x, z, r) => a.some(q => Math.abs(q.x - x) < r && Math.abs(q.z - z) < r && Math.hypot(q.x - x, q.z - z) < r);
  const nearestOn = (path, x, z) => { let b = null, bd = Infinity; for (const q of path.pts) { if (Math.abs(q.x - x) > 60 || Math.abs(q.z - z) > 60) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return { q: b, d: bd }; };
  const offC = (x, z) => nearestOn(circuit, x, z).d, offLine = (x, z) => nearestOn(line, x, z).d;
  const ok = (x, z, toC = 11, toL = 7.5) => offC(x, z) >= toC && offLine(x, z) >= toL && !keepOff.some(k => near(k.pts, x, z, 8));
  const face = p => Math.atan2(-p.tx, -p.tz), side = (p, d) => [p.x + p.tz * d, p.z - p.tx * d];   // d > 0: the driver's left
  const at = s => pts[Math.max(0, Math.min(pts.length - 1, Math.round(s / (pts[1].s - pts[0].s))))];
  const out = { arch: [], arrows: [], chevrons: [], flags: [] };
  // the split arrow: half way between the two centre lines where they are 20 m apart (in the gap as it opens)
  let sArrow = 20;
  for (const p of pts) {
    if (p.s < 10) continue; const { q, d } = nearestOn(circuit, p.x, p.z); if (d < 20) continue;
    const right = (q.x - p.x) * p.tz - (q.z - p.z) * p.tx < 0;   // the circuit lies to the dirt line's right: the dirt line goes off to the left
    out.arrows.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, ry: face(p), left: right }); sArrow = p.s; break;
  }
  // the arch: 30 m or more past the arrow, where both pillars stand 12 m or more off the circuit
  for (const p of pts) if (p.s > sArrow + 30 && p.s < 200 && [8.6, -8.6].every(d => offC(...side(p, d)) >= 12)) { out.arch.push({ x: p.x, z: p.z, ry: face(p), s: p.s }); break; }
  // the rejoin: chevrons round the outside of the last bend (every 9 m), an arrow board where the line is about to meet the asphalt
  for (let s = T - 130; s < T - 10; s += 9) {
    const p = at(s); if (Math.abs(p.k) < 1 / 90) continue;
    const [x, z] = side(p, Math.sign(p.k) * -9.5);   // the outside of the bend
    if (ok(x, z) && !near(out.chevrons, x, z, 6)) out.chevrons.push({ x, z, ry: face(p), left: p.k > 0 });
  }
  for (let s = T - 30; s > T - 120; s -= 3) { const p = at(s); const [x, z] = side(p, Math.sign(p.k || 1) * -9.5); if (ok(x, z) && !near(out.chevrons, x, z, 4)) { out.arrows.push({ x, z, ry: face(p), left: p.k > 0 }); break; } }
  // flags along both edges of the first and last stretch
  for (const [a, b] of [[20, 110], [T - 110, T - 10]]) for (let s = a; s <= b; s += 14) for (const d of [8.2, -8.2]) {
    const p = at(s), [x, z] = side(p, d);
    if (ok(x, z, 11, 7.5) && ![...out.arch, ...out.arrows, ...out.chevrons].some(t => Math.hypot(t.x - x, t.z - z) < 4)) out.flags.push({ x, z, ry: face(p) });
  }
  return out;
}

/**
 * Lays the course out against the circuit. `circuit` is the circuit path, `PG_H` its level, `ground(x, z)` the ground before the course,
 * `clear(x, z)` false where props must not stand (roads, pads, buildings). Every point of both paths gets:
 *   c: nearest circuit point, dc: signed offset from the circuit's centre line, nd: how the course's sideways runs along the circuit's,
 *   tl: the circuit's banking there, feat: the jump / roller height at that point.
 */
export function layoutRallycross({ circuit, PG_H, ground, clear, keepOff = [] }) {
  const line = makePath(RX_LINE_CTRL, false), joker = makePath(RX_JOKER_CTRL, false);
  const S = ([x, z]) => nearestS(line, x, z), sLip = S(RX_SPOTS.lip), sRoll = S(RX_SPOTS.rollers), sTab = S(RX_SPOTS.table) - (TAB.up + TAB.top / 2);
  for (const path of [line, joker]) for (const p of path.pts) {
    let best = Infinity, c = null;
    for (const q of circuit.pts) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < best) { best = d; c = q; } }
    p.cd = Math.sqrt(best); p.dc = (p.x - c.x) * c.tz - (p.z - c.z) * c.tx; p.nd = p.tz * c.tz + p.tx * c.tx;
    p.tl = c.bank ?? clampK(-c.k * 14, 0.12); p.away = smooth(20, 34, p.cd);
    p.gap = path === line ? gapJump(p.s - sLip) : 0;
    p.lump = path === line ? rollers(p.s - sRoll) + tableHeight(TAB_H, p.s - sTab) : 0;
  }
  /** the circuit's own painted height at the course's centre (its banking, then its soft edge), so the crossings meet it without a step */
  const wC = p => (Math.abs(p.dc) <= 10 ? 1 : 1 - smooth(10, 17, Math.abs(p.dc)));
  const paintOpts = {
    core: RX.core, shoulder: RX.shoulder,
    centerH: p => { const w = wC(p); return (PG_H + p.tl * p.dc) * w + ground(p.x, p.z) * (1 - w); },
    tilt: p => p.tl * p.nd * wC(p) + clampK(-p.k * 16, 0.2) * p.away,
    extra: (p, d) => (p.gap * gapLane(d) + p.lump) * p.away,
    classify: (ad, p, d) => {
      if (p.cd < 32) { const a = Math.abs(p.dc + d * p.nd); if (a <= 6.5) return 'asphalt'; if (a <= 7.5) return 'curb'; if (a <= 9.4) return 'concrete'; }
      return ad <= 4.5 ? 'dirt' : 'looseDirt';
    },
  };
  /** the ribbon is not drawn where the circuit's own asphalt ribbon is */
  const onCircuit = p => p.cd < 9.5 + 6 * Math.abs(p.nd);

  // tire walls on the outside of every bend tighter than 55 m, and a stack of tires at the apex of each hairpin
  const all = [...line.pts, ...joker.pts], tires = [], apex = [];
  const free = (x, z, gap) => {
    for (const q of all) if (Math.abs(q.x - x) < gap && Math.abs(q.z - z) < gap && Math.hypot(q.x - x, q.z - z) < gap) return false;
    for (const q of circuit.pts) if (Math.abs(q.x - x) < 19 && Math.abs(q.z - z) < 19 && Math.hypot(q.x - x, q.z - z) < 19) return false;
    return clear(x, z);
  };
  const near = (list, x, z, r) => list.some(t => Math.abs(t.x - x) < r && Math.abs(t.z - z) < r);
  for (const path of [line, joker]) {
    const pts = path.pts;
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i]; if (Math.abs(p.k) < 1 / 55 || p.cd < 22) continue;
      const d = -Math.sign(p.k) * 10.5, x = p.x + p.tz * d, z = p.z - p.tx * d;
      if (!near(tires, x, z, 0.8) && free(x, z, 10)) tires.push({ x, z, paint: tires.length % 4 === 0 });
    }
    for (let i = 6; i < pts.length - 6; i++) {
      const p = pts[i], k = Math.abs(p.k); if (k < 1 / 22 || p.cd < 22) continue;
      if (k < Math.abs(pts[i - 6].k) || k < Math.abs(pts[i + 6].k)) continue;
      const d = Math.sign(p.k) * 7.4, x = p.x + p.tz * d, z = p.z - p.tx * d;
      if (!near(apex, x, z, 12) && free(x, z, 6.9)) apex.push({ x, z });
    }
  }
  return { line, joker, paintOpts, onCircuit, tires, apex, sLip, sTab, marks: rxMarks(line, circuit, keepOff), jokerSign: { x: RX_SPOTS.jokerSign[0], z: RX_SPOTS.jokerSign[1], ry: Math.PI } };
}
