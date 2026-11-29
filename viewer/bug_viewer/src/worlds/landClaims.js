// Land claims (pure): ground that is spoken for, so ideas and new buildings have a visible home and the farm scenery stays off it.
// A claim is { id, kind, name, x, z, w, d } in world metres: a rectangle centred on (x, z). Shown in game by LandClaims.jsx.

/** what a staked claim is for. PROPOSAL list: H cycles through it while flying */
export const KINDS = [
  { id: 'building', name: 'Building' }, { id: 'business', name: 'Business' }, { id: 'town', name: 'Town block' },
  { id: 'home', name: 'Home' }, { id: 'farm', name: 'Farm' }, { id: 'idea', name: 'Idea' },
];
export const kindName = id => KINDS.find(k => k.id === id)?.name || id;
export const SIZES = [[20, 16], [32, 24], [48, 40], [80, 60], [140, 100], [240, 180]];   // m, wide x deep

/** Claims Chris has handed over, kept in the repo so Claude and ChatGPT both see them. Paste lines from the in-game list (O) here. */
export const SAVED_CLAIMS = [];

const SITE_NAMES = { lot: "Honest Al's", gas: "Dusty's Fuel", shop: 'Baja Parts', barn: 'Hollis Farm barn', warehouse: 'Salvage & Surplus', proving: 'Proving Grounds', shack1: 'Canyon shack', shack2: 'Dune shack', shack3: 'Lakebed shack' };
const ROADSIDE = { barn: 'Roadside barn', junk: 'Junkyard', offroad: 'Off-road store' };

/** land already in use: your yard, the game's own places, and the roadside shops that still wear plain stand-in buildings (ChatGPT's art job) */
export function placeClaims({ property, sites = {}, roadside = [] }) {
  const out = [];
  if (property) out.push({ id: 'yard', group: 'mine', kind: 'home', name: "Walt's yard", x: property.x, z: property.z, w: property.w, d: property.d });
  for (const s of Object.values(sites)) if (SITE_NAMES[s.id]) out.push({ id: 'site:' + s.id, group: 'built', kind: 'business', name: SITE_NAMES[s.id], x: s.x, z: s.z, w: s.r * 2, d: s.r * 2 });
  for (const s of roadside) if (ROADSIDE[s.type]) out.push({ id: `road:${s.type}:${Math.round(s.x)},${Math.round(s.z)}`, group: 'art', kind: 'building', name: ROADSIDE[s.type], x: s.x, z: s.z, w: 64, d: 64 });
  return out;
}
/** is (x, z) on claimed land, or within `margin` metres of it? */
export const claimAt = (claims, x, z, margin = 0) => claims.find(c => Math.abs(x - c.x) <= c.w / 2 + margin && Math.abs(z - c.z) <= c.d / 2 + margin) || null;

/** a new claim of this kind and size at (x, z), numbered after the highest number in use */
export function stake(claims, kind, size, x, z) {
  const n = claims.reduce((m, c) => Math.max(m, c.n || 0), 0) + 1, [w, d] = SIZES[size];
  return { id: 'claim:' + n, n, group: 'saved', kind, name: `Claim ${n}: ${kindName(kind)}`, x: Math.round(x), z: Math.round(z), w, d };
}
export const unstake = (claims, id) => claims.filter(c => c.id !== id);
/** the list as text, ready to paste to Claude or ChatGPT */
export const claimText = claims => (claims.length ? claims.map(c => `${c.name} | ${c.w} x ${c.d} m | x ${c.x}, z ${c.z}`).join('\n') : 'No land claims yet.');
/** only well-formed claims survive loading (a damaged or edited store must not break the game) */
export const cleanClaims = list => (Array.isArray(list) ? list.filter(c => c && typeof c.id === 'string' && [c.x, c.z, c.w, c.d].every(Number.isFinite) && c.w > 0 && c.d > 0) : []);
