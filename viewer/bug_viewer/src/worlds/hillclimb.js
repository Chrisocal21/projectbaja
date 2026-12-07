// PG5 (PROPOSAL, Nov 30; the hill climb in docs/WORLD_PLAN.md): a switchback road up the nearest real slope, the rocky escarpment
// south of the Proving Grounds. A gravel access road leaves county highway 0 and runs east across the apron to the start line; the paved
// lower half sweeps up the apron to the first hairpin at the foot of a gully, then climbs west across the cliff band; the gravel upper
// half takes the second hairpin and climbs east onto the ridge top, crosses the finish line, and runs on to a turnaround pad under the
// rock knob. The road is graded into the real ground (cut on the uphill side, built up on the downhill side); guardrails stand where the
// ground drops away; spectator spots sit on the rocks above the hairpins and on the knob. Names and positions are proposals.
import { makePath, smooth } from './kit.js';

export const HC = { core: 3.8, shoulder: 6, bank: 4, bankMax: 20, grade: 0.14, hairpinGrade: 0.07 };
/** the line: access road from the highway (x 852), the start on the apron, hairpin 1 (the gully), hairpin 2 (west), the ridge top */
export const HC_CTRL = [
  [852, -803], [950, -803], [1050, -800], [1150, -797], [1200, -797],
  [1230, -800], [1300, -848], [1370, -895], [1430, -945], [1475, -982], [1496, -992], [1504, -1004], [1497, -1016], [1480, -1022],
  [1420, -1036], [1360, -1050], [1318, -1058], [1302, -1064], [1300, -1074], [1312, -1080], [1340, -1074], [1380, -1070], [1420, -1072],
  [1460, -1078], [1510, -1083], [1560, -1083], [1590, -1078],
];
/** spectator spots on the rocks (PROPOSAL): above hairpin 1 on the gully's east side, west of hairpin 2, the crest above the top leg, the knob */
export const HC_SPOTS = [[1535, -1012], [1272, -1064], [1420, -1094], [1652, -1048]];

const nearestS = (path, x, z) => { let b = Infinity, s = 0; for (const p of path.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < b) { b = d; s = p.s; } } return s; };

/**
 * A running mean over ±k samples. At the ends the missing samples are the line's own mirrored through its end (2 v[0] - v[j]): a plain
 * one-sided mean lifted an end that leaves a dirt road up a slope by up to 2.3 m, and the dirt road's surface won the last few metres, a
 * 2.3 m wall in 4 m (Dec 6, Chris: "a lot of unflowy bumps on race courses"). The mirror keeps an end on its ground and keeps a straight
 * slope straight, so grade limits applied before it still hold after it.
 */
export function endMean(v, k) {
  const n = v.length, at = j => (j < 0 ? 2 * v[0] - v[Math.min(n - 1, -j)] : j >= n ? 2 * v[n - 1] - v[Math.max(0, 2 * (n - 1) - j)] : v[j]);
  return v.map((_, i) => { let s = 0; for (let j = i - k; j <= i + k; j++) s += at(j); return s / (2 * k + 1); });
}

/**
 * The last word on a road's heights: each end put back on the ground it joins (g: the ground along it, so the dirt road at each end), and the
 * road run up or down from there no steeper than its limits (a: the most it may rise or fall per sample), then rounded over ±8 m so the
 * short ramp meets the road's grade without a step. Where a stage left its road up a slope, the grade limits held the end up to 2.3 m above
 * the road and the road's surface won the last metres: a wall. `climb`: the road may never dip (a hill climb), so an end is only lowered at
 * the bottom and raised at the top.
 */
export function pinEnds(h, g, a, climb = false, ds = 0.5, hold = 5) {
  const n = h.length, o = Float64Array.from(h), m0 = Math.min(n - 1, Math.round(hold / ds));
  // the first and last `hold` metres lie on the dirt road itself (its surface wins there anyway): the road rises only past them
  for (let i = 0; i <= m0; i++) { o[i] = climb ? Math.min(h[i], g[i]) : g[i]; const j = n - 1 - i; o[j] = climb ? Math.max(h[j], g[j]) : g[j]; }
  for (let i = m0 + 1; i < n; i++) o[i] = Math.max(climb ? o[i - 1] : o[i - 1] - a[i], Math.min(o[i - 1] + a[i], o[i]));
  for (let i = n - 2 - m0; i >= 0; i--) o[i] = Math.max(o[i + 1] - a[i + 1], Math.min(climb ? o[i + 1] : o[i + 1] + a[i + 1], o[i]));
  // round only where the pin changed the road (and 10 m round it, fading out over 10 m more): elsewhere a mean would carry the full grade
  // into a hairpin's lower limit
  const m = endMean(Array.from(o), Math.round(8 / ds)), near = new Float64Array(n).fill(1e9), w = Math.round(10 / ds);
  for (let i = 0, last = -1e9; i < n; i++) { if (Math.abs(o[i] - h[i]) > 1e-6) last = i; near[i] = i - last; }
  for (let i = n - 1, last = 1e9; i >= 0; i--) { if (Math.abs(o[i] - h[i]) > 1e-6) last = i; near[i] = Math.min(near[i], last - i); }
  return Array.from(o, (v, i) => { const t = Math.min(1, Math.max(0, (near[i] - w) / w)), k = 1 - t * t * (3 - 2 * t); return v + (m[i] - v) * k; });
}

/**
 * The road's height along the line: the ground smoothed over ±10 m, then made to climb only (never dip) and no steeper than HC.grade
 * (HC.hairpinGrade in the hairpins). A forward pass and a backward pass are averaged so cuts and fills balance.
 */
export function climbProfile(path, ground) {
  const pts = path.pts, n = pts.length, ds = n > 1 ? pts[1].s - pts[0].s : 0.5, k = Math.round(10 / ds);
  const g = pts.map(p => ground(p.x, p.z));
  const sm = endMean(g, k);
  const a = pts.map(p => (Math.abs(p.k) > 1 / 25 ? HC.hairpinGrade : HC.grade) * ds);
  const f = new Float64Array(n), b = new Float64Array(n);
  f[0] = sm[0]; for (let i = 1; i < n; i++) f[i] = Math.min(f[i - 1] + a[i], Math.max(f[i - 1], sm[i]));
  b[n - 1] = sm[n - 1]; for (let i = n - 2; i >= 0; i--) b[i] = Math.max(b[i + 1] - a[i + 1], Math.min(b[i + 1], sm[i]));
  return pinEnds(pts.map((_, i) => (f[i] + b[i]) / 2), g, a, true, ds);
}

export function layoutHillClimb({ ground }) {
  const path = makePath(HC_CTRL, false);
  const start = nearestS(path, 1232, -801), hairpin1 = nearestS(path, 1504, -1004), hairpin2 = nearestS(path, 1300, -1074), finish = nearestS(path, 1490, -1081);
  const mid = (start + finish) / 2;   // paved from the start to half way, gravel from there to the finish and beyond
  const L = buildClimb(path, ground, { start, finish, paved: p => p.s >= start - 20 && p.s < mid, spots: () => HC_SPOTS });
  return { ...L, features: { start, hairpin1, hairpin2, mid, finish } };
}

/**
 * The road round a line: the climbing profile (p.hc), the paint options, the guardrails, the spectator spots (spots(L) gives [x, z]
 * pairs once the line is known), the start and finish poses and the turnaround pad past the end. paved(p): which points are asphalt;
 * profile(path, ground): the road's heights (climbProfile, or a rally stage's up-and-down profile); pad: false for no turnaround pad
 * (a rally stage ends on a road).
 */
export function buildClimb(path, ground, { start, finish, paved = () => false, spots: spotsOf, profile = climbProfile, pad = true, railDrop = 1.8 }) {
  const pts = path.pts, H = profile(path, ground);
  // with a turnaround pad the road levels out over its last 25 m: it ran into the flat pad still climbing at up to 14%, a crest 40 m past
  // the finish line that threw a car still at speed (Dec 6)
  if (pad) { const T = pts[pts.length - 1].s, L = 25, H0 = H.slice(); for (let i = 1; i < pts.length; i++) if (pts[i].s > T - L) H[i] = H[i - 1] + Math.max(0, H0[i] - H0[i - 1]) * (1 - smooth(T - L, T, pts[i].s)); }
  pts.forEach((p, i) => { p.hc = H[i]; p.paved = paved(p); });
  // banks: the shoulder widens to 4x the cut or fill beside the road (at most 20 m), so a car that slides off can drive back up
  const side = (p, d) => p.hc - ground(p.x + p.tz * d, p.z - p.tx * d);
  const drop = []; for (let i = 0; i < pts.length; i += 4) drop.push(Math.max(Math.abs(side(pts[i], HC.core + 4)), Math.abs(side(pts[i], -HC.core - 4))));
  // ...but no further than half way to another leg of the same road (switchbacks), where two wide banks would meet in a step
  const room = []; for (let i = 0; i < pts.length; i += 4) { let d = 1e9; for (let k = 0; k < pts.length; k += 8) if (Math.abs(pts[k].s - pts[i].s) > 60) d = Math.min(d, Math.hypot(pts[k].x - pts[i].x, pts[k].z - pts[i].z)); room.push(d / 2 - HC.core); }
  pts.forEach((p, i) => { const j = i >> 2; let m = 0, r = 1e9; for (let k = Math.max(0, j - 3); k <= Math.min(drop.length - 1, j + 3); k++) { m = Math.max(m, drop[k]); r = Math.min(r, room[k]); } p.bank = Math.max(HC.shoulder, Math.min(HC.bankMax, m * HC.bank, r)); });
  const paintOpts = {
    core: HC.core, shoulder: p => p.bank,
    centerH: p => p.hc,
    classify: (ad, p) => (p.paved ? (ad <= 3.3 ? 'asphalt' : 'gravel') : ad <= 3.2 ? 'gravel' : 'looseDirt'),
  };
  // guardrails: where the ground 4 m past the edge is railDrop (1.8 m) or more below the road, on that side, from the start line up
  const rails = [];
  for (const sgn of [-1, 1]) {
    const on = []; for (let i = 0; i < pts.length; i += 4) on.push(pts[i].s > start && side(pts[i], sgn * (HC.core + 4)) >= railDrop);
    for (let j = 0; j < on.length; j++) if (!on[j]) { let a = j - 1, b = j + 1; while (b < on.length && !on[b]) b++; if (a >= 0 && on[a] && b < on.length && b - a <= 4) for (let t = a + 1; t < b; t++) on[t] = 'gap'; }
    let run = [];
    const flush = () => { if (run.length >= 5) for (const i of run) { const p = pts[i], d = sgn * (HC.core + 0.9); rails.push({ x: p.x + p.tz * d, z: p.z - p.tx * d, y: p.hc, ry: p.h, side: sgn }); } run = []; };
    on.forEach((v, j) => { if (v) run.push(j * 4); else flush(); }); flush();
  }
  const at = s => pts[Math.min(pts.length - 1, Math.round(s / 0.5))];
  const pose = s => { const p = at(s); return { x: p.x, z: p.z, y: p.hc, h: p.h, s }; };
  const end = pts[pts.length - 1];
  const spots = spotsOf({ path, start, finish }).map(([x, z]) => { const s = nearestS(path, x, z), p = at(s); return { x, z, ry: Math.atan2(p.x - x, p.z - z), s }; });
  return { path, paintOpts, rails, spots, start: pose(start), finish: pose(finish), pad: pad ? { x: end.x + end.tx * 10, z: end.z + end.tz * 10, r: 14, y: end.hc } : null };
}

/**
 * M2 (PROPOSAL, Nov 30): four more hill climbs, west of Walt's, planned by planClimb on the slopes a search of the real map picked (35 m or
 * more of relief, open land, a road within reach; Nov 30). Each leaves a road (from), climbs 1.0-1.2 km at no more than 14%, and ends at a
 * turnaround pad. ctrl: the planned line, 12 m steps, smoothed; start: where the start line goes. Names are proposals.
 */
export const MAP_CLIMBS = [
  { id: 'hc2', name: 'WEST HILL CLIMB', from: 'Dirt road', rise: 119, start: [-2108, -438.5], ctrl: [
    [-2073.5, -442], [-2085, -438.5], [-2096.5, -437], [-2108, -438.5], [-2119, -442], [-2130.5, -445.5], [-2142, -448], [-2154, -449], [-2166, -450], [-2177, -453],
    [-2186.5, -459.5], [-2194.5, -468], [-2202.5, -475.5], [-2212, -478.5], [-2221, -475], [-2228, -467], [-2231.5, -456], [-2232.5, -444], [-2232.5, -432], [-2231.5, -420],
    [-2230, -408.5], [-2227.5, -396.5], [-2225.5, -384.5], [-2224, -373], [-2224, -361], [-2227, -350], [-2233.5, -340.5], [-2242.5, -333.5], [-2253.5, -329], [-2264.5, -325.5],
    [-2276, -321.5], [-2286.5, -316.5], [-2296.5, -310], [-2306.5, -303.5], [-2316.5, -296.5], [-2326, -289.5], [-2335.5, -282], [-2345.5, -275.5], [-2356, -270.5], [-2367.5, -266.5],
    [-2379, -265], [-2390.5, -266], [-2402.5, -267], [-2414.5, -267], [-2426, -266.5], [-2437.5, -267.5], [-2448.5, -271.5], [-2458.5, -277.5], [-2468, -285], [-2477.5, -292],
    [-2487, -299], [-2496, -307], [-2505, -315], [-2514.5, -322.5], [-2523, -330.5], [-2531, -339], [-2539, -347.5], [-2548.5, -354.5], [-2558.5, -361], [-2567.5, -368.5],
    [-2574.5, -377.5], [-2581, -387.5], [-2588.5, -395.5], [-2598.5, -399.5], [-2609.5, -399], [-2621, -395.5], [-2632, -391], [-2643, -387.5], [-2654.5, -386], [-2665.5, -388.5],
    [-2675, -394.5], [-2681, -404], [-2684.5, -415], [-2686.5, -426.5], [-2690.5, -437], [-2698, -444], [-2708.5, -447], [-2719.5, -446], [-2731, -442.5], [-2742.5, -439],
    [-2754, -436.5], [-2765.5, -437], [-2776.5, -440], [-2786, -446], [-2793.5, -455], [-2799.5, -465], [-2807, -474], [-2816.5, -480], [-2827, -482.5], [-2838.5, -481],
    [-2850, -477.5], [-2861.5, -474], [-2873, -471], [-2884.5, -468.5],
  ] },
  { id: 'hc3', name: 'NORTH HILL CLIMB', from: 'Dirt road', rise: 111, start: [-2206.5, -3563], ctrl: [
    [-2239.5, -3549.5], [-2228.5, -3554], [-2217.5, -3558.5], [-2206.5, -3563], [-2195, -3566.5], [-2183.5, -3569], [-2171.5, -3570], [-2159.5, -3570], [-2148, -3569], [-2136.5, -3566],
    [-2126, -3561], [-2115.5, -3555], [-2104.5, -3550], [-2093.5, -3545], [-2082.5, -3540.5], [-2071.5, -3536], [-2060.5, -3531.5], [-2049.5, -3526.5], [-2038.5, -3521.5], [-2028.5, -3514.5],
    [-2019.5, -3507], [-2011.5, -3498.5], [-2003, -3490], [-1994.5, -3481.5], [-1985.5, -3474], [-1975.5, -3467.5], [-1964.5, -3463], [-1953, -3461.5], [-1941, -3462], [-1929.5, -3462.5],
    [-1918, -3461], [-1906.5, -3457], [-1895.5, -3453], [-1884, -3449], [-1872.5, -3446.5], [-1860.5, -3445.5], [-1848.5, -3444.5], [-1837, -3442.5], [-1826, -3438.5], [-1815, -3433.5],
    [-1805, -3426.5], [-1796, -3419], [-1787.5, -3410.5], [-1778.5, -3403], [-1769, -3396.5], [-1758, -3391], [-1747, -3387.5], [-1735.5, -3386], [-1724.5, -3388.5], [-1715, -3394.5],
    [-1709, -3404], [-1706.5, -3414.5], [-1707.5, -3426.5], [-1709.5, -3438], [-1713.5, -3449], [-1720, -3458.5], [-1729, -3465.5], [-1739, -3472], [-1748, -3479.5], [-1754, -3489],
    [-1757, -3500], [-1757.5, -3511.5], [-1755, -3523], [-1750.5, -3534], [-1745, -3544.5], [-1739.5, -3555], [-1737, -3566.5], [-1737, -3578], [-1740, -3589], [-1745.5, -3599.5],
    [-1752, -3609], [-1758, -3619], [-1760, -3630], [-1759, -3641.5], [-1756.5, -3653.5], [-1755, -3665], [-1757.5, -3676], [-1763, -3686], [-1770.5, -3695], [-1779.5, -3703],
    [-1789, -3710], [-1798.5, -3717.5], [-1807, -3726], [-1814.5, -3735], [-1822.5, -3744],
  ] },
  { id: 'hc4', name: 'NORTHWEST HILL CLIMB', from: 'CA-74', rise: 134, start: [-3209.5, -3279], ctrl: [
    [-3177, -3279], [-3188.5, -3275.5], [-3199.5, -3275], [-3209.5, -3279], [-3217, -3287.5], [-3223.5, -3297.5], [-3230.5, -3306.5], [-3240, -3312.5], [-3250.5, -3313.5], [-3260, -3309.5],
    [-3267.5, -3301.5], [-3272, -3290.5], [-3273.5, -3279.5], [-3272, -3268], [-3269.5, -3256], [-3267, -3244.5], [-3266, -3232.5], [-3266, -3220.5], [-3265, -3209], [-3262, -3197.5],
    [-3256, -3187.5], [-3248.5, -3178.5], [-3240, -3170], [-3232, -3161.5], [-3223.5, -3153], [-3215, -3144.5], [-3207.5, -3135.5], [-3202.5, -3125.5], [-3203.5, -3115.5], [-3209.5, -3109.5],
    [-3218.5, -3109.5], [-3227, -3115.5], [-3234, -3124.5], [-3241.5, -3133.5], [-3250.5, -3141], [-3260.5, -3147], [-3271, -3153], [-3281, -3159.5], [-3291, -3166.5], [-3301, -3173],
    [-3310, -3180.5], [-3317.5, -3189.5], [-3322, -3200], [-3324.5, -3211.5], [-3327, -3223], [-3331, -3234], [-3336.5, -3244.5], [-3343, -3254.5], [-3350.5, -3263.5], [-3358.5, -3272.5],
    [-3365.5, -3282], [-3373, -3291.5], [-3381, -3300.5], [-3388.5, -3309.5], [-3396, -3319], [-3404, -3327.5], [-3413.5, -3333.5], [-3424.5, -3336.5], [-3436.5, -3337], [-3448, -3334.5],
    [-3458.5, -3330], [-3468, -3323], [-3474, -3313.5], [-3477.5, -3302.5], [-3479.5, -3291], [-3482.5, -3280], [-3489, -3270.5], [-3497.5, -3262.5], [-3505.5, -3254], [-3511, -3244.5],
    [-3513, -3233.5], [-3513.5, -3222], [-3515, -3210.5], [-3517.5, -3199], [-3519, -3187.5], [-3517.5, -3176], [-3515, -3164], [-3512.5, -3152.5], [-3510.5, -3140.5], [-3508, -3129.5],
    [-3503.5, -3118.5], [-3496.5, -3109], [-3488, -3101], [-3478.5, -3093.5], [-3470.5, -3085], [-3465, -3075.5], [-3462.5, -3064.5], [-3464, -3053], [-3467.5, -3041.5], [-3472, -3030.5],
    [-3475.5, -3019], [-3477, -3007.5], [-3475.5, -2996], [-3471.5, -2984.5], [-3466.5, -2974], [-3460, -2964], [-3451.5, -2956], [-3442, -2949.5], [-3431, -2945], [-3419.5, -2942.5],
    [-3407.5, -2943], [-3396.5, -2946], [-3386.5, -2951.5], [-3378, -2960], [-3372, -2969.5], [-3368, -2980.5],
  ] },
  { id: 'hc5', name: 'SOUTH HILL CLIMB', from: 'Baja 1000 (dirt)', rise: 86, start: [-3471.5, 5264.5], ctrl: [
    [-3503.5, 5280], [-3492.5, 5275.5], [-3482, 5270], [-3471.5, 5264.5], [-3461, 5260.5], [-3450.5, 5260.5], [-3441, 5265.5], [-3433, 5274], [-3425, 5282.5], [-3415.5, 5288],
    [-3404.5, 5288.5], [-3393, 5286], [-3382, 5281.5], [-3371, 5277], [-3360.5, 5271.5], [-3351.5, 5264.5], [-3344, 5255.5], [-3338, 5245], [-3331, 5235.5], [-3322.5, 5227],
    [-3313, 5220.5], [-3302.5, 5215], [-3292, 5209.5], [-3284, 5202], [-3279, 5192], [-3278.5, 5181], [-3281.5, 5170], [-3287.5, 5160.5], [-3293.5, 5151], [-3295.5, 5140],
    [-3293, 5129.5], [-3288.5, 5118.5], [-3285, 5107.5], [-3282, 5096], [-3278.5, 5084], [-3275.5, 5073], [-3271, 5062.5], [-3263.5, 5056.5], [-3254, 5056], [-3245.5, 5061],
    [-3241.5, 5070.5], [-3242.5, 5081.5], [-3247, 5092], [-3252, 5102.5], [-3254, 5113.5], [-3251, 5124], [-3244, 5132.5], [-3234, 5138.5], [-3223, 5143], [-3212.5, 5148.5],
    [-3202, 5154.5], [-3191.5, 5160], [-3180.5, 5164.5], [-3169.5, 5167], [-3157.5, 5167.5], [-3145.5, 5167], [-3134, 5164.5], [-3122, 5161.5], [-3111, 5157.5], [-3100.5, 5152.5],
    [-3091, 5145.5], [-3082, 5138], [-3072, 5132.5], [-3061, 5131], [-3051, 5134.5], [-3041.5, 5141.5], [-3033.5, 5150], [-3027, 5160], [-3022.5, 5171], [-3020, 5182.5],
    [-3018, 5194.5], [-3014, 5205], [-3007, 5212], [-2996.5, 5216], [-2984.5, 5217], [-2972.5, 5217], [-2961, 5218], [-2950, 5221.5], [-2940.5, 5227.5], [-2934, 5237],
    [-2930, 5248], [-2926.5, 5259], [-2922, 5270], [-2914.5, 5278], [-2904.5, 5282.5], [-2893.5, 5283],
  ] },
];

/**
 * M2 (PROPOSAL, Nov 30): a hill climb on one of the map's slopes (MAP_CLIMBS, planned by planClimb). Gravel all the way; the start line is
 * where the road leaves the highway's verge, the finish 40 m before the end, then the turnaround pad. clear(x, z): where a spectator
 * spot may stand.
 */
export function layoutMapClimb(def, { ground, clear = () => true }) {
  const path = makePath(def.ctrl, false), start = nearestS(path, def.start[0], def.start[1]), finish = path.total - 40;
  const L = buildClimb(path, ground, { start, finish, spots: () => bendSpots(path, start, finish, clear) });
  return { ...L, id: def.id, name: def.name, features: { start, finish, mid: finish } };
}
/**
 * Spectator spots for a planned climb: 22 m off the outside of its tightest bends (radius under 40 m) between start and finish, at least
 * 16 m from every part of the road, 120 m from each other, and clear(x, z); the four tightest.
 */
export function bendSpots(path, start, finish, clear = () => true) {
  const pts = path.pts, cand = [], out = [];
  for (let i = 4; i < pts.length - 4; i += 2) {
    const p = pts[i], k = Math.abs(p.k);
    if (p.s >= start && p.s <= finish && k >= 1 / 40 && k >= Math.abs(pts[i - 2].k) && k >= Math.abs(pts[i + 2].k)) cand.push(p);
  }
  cand.sort((a, b) => Math.abs(b.k) - Math.abs(a.k));
  for (const p of cand) {
    if (out.length >= 4) break;
    const o = -Math.sign(p.k) * 22, x = p.x + p.tz * o, z = p.z - p.tx * o;
    if (out.some(q => Math.hypot(q[0] - x, q[1] - z) < 120) || !pts.every(q => Math.hypot(q.x - x, q.z - z) >= 16) || !clear(x, z)) continue;
    out.push([x, z]);
  }
  return out;
}

/** solid circles [x, z, r, top] with absolute tops: guardrail posts every 2 m, the hay bales at the spectator spots */
export function hillClimbColliders(L, height) {
  const out = L.rails.map(r => [r.x, r.z, 0.25, r.y + 0.8]);
  for (const b of hayBales(L)) out.push([b.x, b.z, 0.7, height(b.x, b.z) + 0.9]);
  return out;
}
/** a row of five hay bales across the road-facing edge of each spectator spot */
export function hayBales(L) {
  const out = [];
  for (const s of L.spots) { const fx = Math.sin(s.ry), fz = Math.cos(s.ry); for (let t = -2; t <= 2; t++) out.push({ x: s.x + fx * 4 + fz * t * 1.5, z: s.z + fz * 4 - fx * t * 1.5, ry: s.ry }); }
  return out;
}
/** 1 within 16 m of the line or a spectator spot (rocks, cacti and trees are cleared off it), else 0 */
export function hillClimbMask(L) {
  const cell = 8, keys = new Set(), key = (x, z) => Math.floor(x / cell) * 100003 + Math.floor(z / cell);
  const mark = (x, z, r) => { for (let dx = -r; dx <= r; dx += cell / 2) for (let dz = -r; dz <= r; dz += cell / 2) if (dx * dx + dz * dz <= r * r) keys.add(key(x + dx, z + dz)); };
  for (let i = 0; i < L.path.pts.length; i += 8) mark(L.path.pts[i].x, L.path.pts[i].z, 16);
  for (const s of L.spots) mark(s.x, s.z, 12);
  if (L.pad) mark(L.pad.x, L.pad.z, L.pad.r + 8);
  return (x, z) => (keys.has(key(x, z)) ? 1 : 0);
}

// ---------------- "Then the map", M2 (PROPOSAL, Nov 30): hill climbs on more real slopes ----------------
/**
 * Plans a switchback road up a slope: a hybrid A* (positions stay exact; the search keys them on a 4 m grid and 16 headings). Each step
 * runs `step` m and turns at most two 22.5 degree notches (a 15 m radius, so a hairpin takes four steps). The search carries the road's
 * own height: it follows the ground but never falls, and climbs no more than `grade` (`tight` on a two-notch step), so the cut or fill
 * it needs is known at every step; more than `cut` m is not allowed, and every metre of it costs. A steep side slope costs extra too.
 * With `fall` the road may also fall that steeply (a rally stage over the hills); `turn`: what a one- and a two-notch step cost;
 * `rise`: what each metre the road goes up or down costs (a stage that winds round the hills rather than over them);
 * `heading`, `h0`: start in that direction (radians, within a notch) and at that road height (to carry on from an earlier leg).
 * The ground and ok(x, z) (false where the road may not go) are read once onto a 4 m grid round from and to. Returns [[x, z], ...]
 * `step` m apart from `from` to within `reach` m of `to` (or, with `below`, to where the road is within that many metres of the top's
 * height), or null when no such road fits.
 */
export function planClimb({ ground, from, to, ok = () => true, step = 12, grade = 0.12, tight = 0.07, cut = 5, reach = 25, below = 0, fall = 0, turn = [1.5, 5], rise = 0, heading = null, h0 = null, pad = 350, maxNodes = 600000, greed = 2 }) {
  const G = 4, x0 = Math.min(from[0], to[0]) - pad, z0 = Math.min(from[1], to[1]) - pad;
  const nx = Math.ceil((Math.max(from[0], to[0]) + pad - x0) / G) + 1, nz = Math.ceil((Math.max(from[1], to[1]) + pad - z0) / G) + 1;
  const H = new Float32Array(nx * nz), OK = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * G, z = z0 + j * G; H[j * nx + i] = ground(x, z); OK[j * nx + i] = ok(x, z) ? 1 : 0; }
  const inside = (x, z) => x >= x0 && z >= z0 && x <= x0 + (nx - 1) * G && z <= z0 + (nz - 1) * G;
  const hAt = (x, z) => {
    const fx = (x - x0) / G, fz = (z - z0) / G, i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(nz - 2, Math.floor(fz)), u = fx - i, v = fz - j, k = j * nx + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + nx] * (1 - u) + H[k + nx + 1] * u) * v;
  };
  const okAt = (x, z) => inside(x, z) && OK[Math.round((z - z0) / G) * nx + Math.round((x - x0) / G)] === 1;
  const NH = 16, A = (2 * Math.PI) / NH, hTo = hAt(to[0], to[1]);
  const est = (x, z) => Math.max(Math.hypot(to[0] - x, to[1] - z), (hTo - hAt(x, z)) / grade, fall > 0 ? (hAt(x, z) - hTo) / fall : 0);
  const nodes = [], heap = [], seen = new Map();
  const key = (x, z, d) => ((Math.round((x - x0) / G) * 8192 + Math.round((z - z0) / G)) * NH) + d;
  const push = n => { nodes.push(n); const id = nodes.length - 1; heap.push(id); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (nodes[heap[p]].f <= nodes[id].f) break; heap[c] = heap[p]; c = p; } heap[c] = id; };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let c = 0; for (;;) { let m = 2 * c + 1; if (m >= heap.length) break; if (m + 1 < heap.length && nodes[heap[m + 1]].f < nodes[heap[m]].f) m++; if (nodes[heap[m]].f >= nodes[last].f) break; heap[c] = heap[m]; c = m; } heap[c] = last; } return top; };
  const h00 = h0 ?? hAt(from[0], from[1]), d0 = heading == null ? null : Math.round(heading / A);
  for (let d = 0; d < NH; d++) if (d0 == null || [-1, 0, 1].some(t => (d0 + t + NH * 4) % NH === d)) push({ x: from[0], z: from[1], r: h00, d, g: 0, f: est(from[0], from[1]), up: -1 });
  let goal = -1;
  while (heap.length && nodes.length < maxNodes) {
    const id = pop(), n = nodes[id], k0 = key(n.x, n.z, n.d);
    if (seen.has(k0) && seen.get(k0) <= n.g) continue;
    seen.set(k0, n.g);
    if (Math.hypot(n.x - to[0], n.z - to[1]) < reach || (below > 0 && n.r >= hTo - below)) { goal = id; break; }
    for (let t = -2; t <= 2; t++) {
      const d = (n.d + t + NH) % NH, mid = (n.d + t / 2) * A, x = n.x + Math.sin(mid) * step, z = n.z + Math.cos(mid) * step;
      const xm = (x + n.x) / 2, zm = (z + n.z) / 2;
      if (!okAt(x, z) || !okAt(xm, zm)) continue;
      const hm = hAt(xm, zm), h1 = hAt(x, z), up = (Math.abs(t) === 2 ? tight : grade) * step;
      const dn = (Math.abs(t) === 2 ? Math.min(fall, tight) : fall) * step;
      const rm = Math.max(n.r - dn / 2, Math.min(n.r + up / 2, hm)), r = Math.max(rm - dn / 2, Math.min(rm + up / 2, h1)), e = Math.max(Math.abs(r - h1), Math.abs(rm - hm));
      if (e > cut) continue;
      const hd = d * A, sx = Math.cos(hd) * 8, sz = -Math.sin(hd) * 8, side = Math.abs(hAt(x + sx, z + sz) - hAt(x - sx, z - sz)) / 16;
      if (side > 0.9) continue;
      const g = n.g + step * (1 + Math.max(0, side - 0.3) * 3) + e * 3 + Math.abs(r - n.r) * rise + (t === 0 ? 0 : turn[Math.abs(t) - 1]);
      const k = key(x, z, d); if (seen.has(k) && seen.get(k) <= g) continue;
      push({ x, z, r, d, g, f: g + greed * est(x, z), up: id });
    }
  }
  if (goal < 0) return null;
  const out = []; for (let id = goal; id >= 0; id = nodes[id].up) out.push([nodes[id].x, nodes[id].z]);
  out.reverse(); out.heading = nodes[goal].d * A; out.h = nodes[goal].r;   // where the next leg carries on from
  return out;
}
