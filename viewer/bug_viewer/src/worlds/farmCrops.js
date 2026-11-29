// What grows in the valley fields, month by month (pure). PROPOSAL numbers throughout, loosely following a low-desert growing year:
// something is always growing. Cool-season crops (lettuce, broccoli, carrots, onions, wheat, sugar beets) fill the winter,
// warm-season ones (sudan grass, melons) the summer, and alfalfa, bermuda hay, citrus and date palms run all year.

export const YEAR = 365;
const M = (month, day = 1) => [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][month - 1] + day - 1;

/** how each ground look is drawn. style: 0 plain rows, 1 ripe grain (even, streaked), 2 cut hay in windrows */
const LOOK = {
  disced:  { color: '#7a5a40', cover: 0,    h: 0,    clump: null },
  wet:     { color: '#5a432f', cover: 0,    h: 0,    clump: null },
  sprout:  { color: '#6f8a3a', cover: 0.22, h: 0.06, clump: 'sprout' },
  young:   { color: '#6a9438', cover: 0.55, h: 0.18, clump: 'leaf' },
  full:    { color: '#4c8430', cover: 0.92, h: 0.36, clump: 'leaf' },
  alfalfa: { color: '#3f7a2e', cover: 0.96, h: 0.4,  clump: 'leaf' },
  bloom:   { color: '#5f7c4c', cover: 0.94, h: 0.45, clump: 'leaf' },
  lettuce: { color: '#8cb552', cover: 0.7,  h: 0.22, clump: 'leaf' },
  broccoli: { color: '#4f7457', cover: 0.75, h: 0.38, clump: 'leaf' },
  carrot:  { color: '#5c8a34', cover: 0.7,  h: 0.28, clump: 'leaf' },
  onion:   { color: '#6f9468', cover: 0.5,  h: 0.35, clump: 'blade' },
  beet:    { color: '#3e7238', cover: 0.88, h: 0.42, clump: 'leaf' },
  vine:    { color: '#578238', cover: 0.65, h: 0.15, clump: 'leaf' },
  sudan:   { color: '#7d9a36', cover: 0.97, h: 1.1,  clump: 'tall' },
  wheat:   { color: '#628c36', cover: 0.95, h: 0.55, clump: 'blade' },
  turning: { color: '#a8a648', cover: 0.95, h: 0.7,  clump: 'blade', style: 1 },
  golden:  { color: '#cfa94c', cover: 1,    h: 0.7,  clump: 'grain', style: 1 },
  bermuda: { color: '#789444', cover: 0.95, h: 0.2,  clump: 'blade' },
  dormant: { color: '#a8975e', cover: 0.85, h: 0.1,  clump: 'dry' },
  yellowed: { color: '#a09a46', cover: 0.7, h: 0.2,  clump: 'dry' },
  cutHay:  { color: '#a5a35a', cover: 0.45, h: 0.08, clump: 'dry', style: 2 },
  stubble: { color: '#bd9f66', cover: 0.2,  h: 0.08, clump: 'dry' },
  residue: { color: '#8f7a4c', cover: 0.15, h: 0.05, clump: 'dry' },
  weedy:   { color: '#a08c66', cover: 0.12, h: 0.1,  clump: 'dry' },
  orchard: { color: '#9c7f58', cover: 0,    h: 0,    clump: null },
};
export { LOOK };

/** a year of one field: [first day, look, what is happening]; each lasts until the next one starts, and the year wraps */
const plan = steps => steps.map(([d, look, label]) => ({ d, look, label })).sort((a, b) => a.d - b.d);

/** a hay crop is cut over and over: cut, regrow, thicken, cut again */
function hayCuts(from, to, every, grown, label) {
  const out = [];
  for (let d = from; d + every <= to + 1; d += every) out.push(
    [d, 'cutHay', `${label}: cut, drying in rows`], [d + Math.round(every * 0.16), 'young', `${label}: regrowing`],
    [d + Math.round(every * 0.42), grown, `${label}: filling in`], [d + Math.round(every * 0.8), grown === 'alfalfa' ? 'bloom' : grown, `${label}: ready to cut`]);
  return out;
}

export const ROTATIONS = {
  alfalfa: { name: 'Alfalfa', plan: plan([[M(1), 'young', 'Alfalfa: slow winter growth'], [M(2, 10), 'alfalfa', 'Alfalfa: filling in'], ...hayCuts(M(3), M(11, 20), 37, 'alfalfa', 'Alfalfa'), [M(11, 25), 'young', 'Alfalfa: slow winter growth']]) },
  bermuda: { name: 'Bermuda hay', plan: plan([[M(1), 'dormant', 'Bermuda grass: dormant'], [M(3, 20), 'bermuda', 'Bermuda grass: greening up'], ...hayCuts(M(5), M(10, 31), 36, 'bermuda', 'Bermuda hay'), [M(11, 15), 'dormant', 'Bermuda grass: dormant']]) },
  wheat: { name: 'Wheat, then sudan grass', plan: plan([[M(12, 15), 'wet', 'Wheat: planted and watered'], [M(1, 1), 'sprout', 'Wheat: coming up'], [M(1, 25), 'wheat', 'Wheat: green'], [M(4, 1), 'turning', 'Wheat: heading out'], [M(4, 25), 'golden', 'Wheat: ripe'], [M(5, 28), 'stubble', 'Wheat: harvested'],
    [M(6, 20), 'sprout', 'Sudan grass: coming up'], [M(7, 8), 'sudan', 'Sudan grass: tall'], [M(8, 20), 'cutHay', 'Sudan grass: cut'], [M(9, 5), 'young', 'Sudan grass: regrowing'], [M(10, 1), 'sudan', 'Sudan grass: tall'], [M(11, 1), 'residue', 'Sudan grass: finished'], [M(11, 20), 'disced', 'Ground worked for wheat']]) },
  sudan: { name: 'Onions, then sudan grass', plan: plan([[M(10, 20), 'wet', 'Onions: planted and watered'], [M(11, 10), 'sprout', 'Onions: coming up'], [M(1, 5), 'onion', 'Onions: growing'], [M(5, 1), 'yellowed', 'Onions: tops down, curing'], [M(5, 25), 'disced', 'Onions: harvested'],
    [M(6, 5), 'sprout', 'Sudan grass: coming up'], [M(6, 28), 'sudan', 'Sudan grass: tall'], [M(8, 10), 'cutHay', 'Sudan grass: cut'], [M(8, 25), 'young', 'Sudan grass: regrowing'], [M(9, 15), 'sudan', 'Sudan grass: tall'], [M(10, 5), 'disced', 'Ground worked']]) },
  lettuce: { name: 'Winter lettuce', plan: plan([[M(9, 15), 'wet', 'Lettuce: planted and watered'], [M(10, 5), 'sprout', 'Lettuce: seedlings'], [M(11, 1), 'young', 'Lettuce: growing'], [M(12, 1), 'lettuce', 'Lettuce: heading up'], [M(1, 20), 'residue', 'Lettuce: harvested'], [M(2, 15), 'wet', 'Spring melons: planted'], [M(3, 5), 'sprout', 'Spring melons: coming up'], [M(4, 1), 'vine', 'Melons: vines spreading'], [M(6, 10), 'residue', 'Melons: picked'], [M(7, 1), 'disced', 'Resting under the summer sun'], [M(8, 25), 'disced', 'Beds being shaped']]) },
  broccoli: { name: 'Broccoli, then sudan grass', plan: plan([[M(9, 1), 'wet', 'Broccoli: planted'], [M(9, 20), 'sprout', 'Broccoli: seedlings'], [M(10, 20), 'young', 'Broccoli: growing'], [M(11, 25), 'broccoli', 'Broccoli: cutting heads'], [M(3, 1), 'residue', 'Broccoli: finished'], [M(3, 25), 'disced', 'Ground worked'], [M(4, 15), 'sprout', 'Sudan grass: coming up'], [M(5, 10), 'sudan', 'Sudan grass: tall'], [M(7, 1), 'cutHay', 'Sudan grass: cut'], [M(7, 16), 'young', 'Sudan grass: regrowing'], [M(8, 5), 'disced', 'Ground worked']]) },
  carrot: { name: 'Winter carrots', plan: plan([[M(9, 25), 'wet', 'Carrots: planted'], [M(10, 15), 'sprout', 'Carrots: coming up'], [M(11, 15), 'carrot', 'Carrots: leafy tops'], [M(3, 20), 'disced', 'Carrots: dug'], [M(4, 10), 'weedy', 'Fallow'], [M(8, 20), 'disced', 'Beds being shaped']]) },
  sugarbeet: { name: 'Sugar beets', plan: plan([[M(9, 20), 'wet', 'Sugar beets: planted'], [M(10, 10), 'sprout', 'Sugar beets: coming up'], [M(11, 10), 'young', 'Sugar beets: growing'], [M(1, 1), 'beet', 'Sugar beets: full canopy'], [M(5, 20), 'yellowed', 'Sugar beets: harvest under way'], [M(7, 5), 'disced', 'Sugar beets: harvested'], [M(8, 10), 'weedy', 'Fallow']]) },
  melon: { name: 'Fall melons, spring forage', plan: plan([[M(8, 1), 'wet', 'Fall melons: planted'], [M(8, 15), 'sprout', 'Fall melons: coming up'], [M(9, 5), 'vine', 'Melons: vines spreading'], [M(11, 20), 'residue', 'Melons: picked'], [M(12, 10), 'sprout', 'Winter forage: coming up'], [M(1, 10), 'wheat', 'Winter forage: green'], [M(4, 10), 'cutHay', 'Forage: cut'], [M(4, 28), 'disced', 'Ground worked'], [M(6, 1), 'weedy', 'Resting through the heat']]) },
  fallow: { name: 'Fallow', plan: plan([[M(1), 'weedy', 'Fallow'], [M(8, 1), 'disced', 'Fallow: disced'], [M(10, 1), 'weedy', 'Fallow']]) },
  citrus: { name: 'Citrus grove', plan: plan([[M(1), 'orchard', 'Citrus: fruit on the trees'], [M(4), 'orchard', 'Citrus: in leaf']]) },
  dates: { name: 'Date palms', plan: plan([[M(1), 'orchard', 'Date palms'], [M(9), 'orchard', 'Date palms: harvest season']]) },
};

/** how often each crop turns up (hay and forage lead, as in the real valley) */
export const MIX = [['alfalfa', 30], ['bermuda', 10], ['wheat', 12], ['sudan', 8], ['lettuce', 10], ['broccoli', 6], ['carrot', 6], ['sugarbeet', 7], ['melon', 5], ['fallow', 6]];

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const lerp = (a, b, t) => a + (b - a) * t;

/** the state of a field of this crop on a day of the year: look, colour (0-255 rgb), canopy cover 0..1, plant height, style, label.
 *  Each stage eases toward the next one over its last 40%, so a field changes bit by bit (a cut or a discing happens all at once). */
export function cropState(crop, day) {
  const steps = ROTATIONS[crop].plan, d = ((day % YEAR) + YEAR) % YEAR;
  let i = steps.length - 1; for (let k = 0; k < steps.length; k++) if (steps[k].d <= d) i = k;
  const now = steps[i], next = steps[(i + 1) % steps.length];
  const span = ((next.d - now.d + YEAR - 1) % YEAR) + 1, t = ((d - now.d + YEAR) % YEAR) / span;
  const a = LOOK[now.look], b = LOOK[next.look], sudden = next.look === 'cutHay' || next.look === 'disced' || next.look === 'residue' || next.look === 'stubble' || next.look === 'wet';
  const k = sudden ? 0 : Math.max(0, (t - 0.6) / 0.4);
  const ca = rgb(a.color), cb = rgb(b.color), color = ca.map((v, n) => lerp(v, cb[n], k));
  return { look: now.look, label: now.label, rgb: color, color: hex(color), cover: lerp(a.cover, b.cover, k), height: lerp(a.h, b.h, k), clump: a.clump, style: a.style || 0 };
}
/** a plant is up and green (used to check that something grows all year) */
export const isGrowing = state => state.cover > 0.2 && !['cutHay', 'stubble', 'residue', 'weedy', 'dormant', 'yellowed', 'golden'].includes(state.look);

// ---------------- the farm calendar ----------------
export const START_DAY = M(3, 1);        // PROPOSAL: a new game opens on March 1
export const DAYS_PER_GAME_DAY = 7;      // PROPOSAL: one in-game day moves the crops on a week (a farm year is 52 game days)
/** day of the year from the in-game hours played */
export const dayFromHours = hours => (START_DAY + Math.floor((hours || 0) / 24 * DAYS_PER_GAME_DAY)) % YEAR;
export const midMonth = month => M(month, 15);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function dateName(day) {
  let m = 11; while (M(m + 1) > day) m--;
  return `${MONTHS[m]} ${day - M(m + 1) + 1}`;
}
