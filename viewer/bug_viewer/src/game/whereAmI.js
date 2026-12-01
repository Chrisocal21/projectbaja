// "Where am I" for the HUD under the compass: the nearest city or town, and the road you're on (real map), or the named area (classic map).
import { REAL_PLACES, projectPlace } from './realPlaces.js';
import { highways, areaAt, spawns } from '../worlds/county.js';
import { border } from '../worlds/border.js';
import { REAL } from '../worlds/world.js';
import { playSpots, spotAt } from './playSpotsLive.js';
import { compass } from './discoveries.js';

let placed = null;
const places = () => placed || (placed = (() => { const land = border(); return land ? REAL_PLACES.map(p => ({ name: p.name, ...projectPlace(p.lat, p.lon, land.meta) })) : []; })());
const NEAR_TOWN = 4000, FAR_TOWN = 60000;

/** every place the Admin teleport list offers: the real cities and towns (real map) plus the dev spots of the county */
export const teleportPlaces = () => [...(REAL ? places().map(p => ({ name: p.name, x: p.x, z: p.z, h: 0, kind: 'town' })) : []), ...spawns.map(s => ({ name: s.name, x: s.x, z: s.z, h: s.h || 0, kind: 'spot' })), ...playSpots().map(s => ({ name: s.kind === 'stomp' && s.id !== 'pg-stomp' ? `${s.name}, ${(Math.hypot(s.x, s.z) / 1000).toFixed(1)} km ${compass(0, 0, s.x, s.z)} of Walt's` : s.name, x: s.x, z: s.z, h: s.h, kind: 'spot' }))];   // M4: every course, climb, stage and stomping ground

/** { place, road } for a world position; either can be '' */
export function whereAmI(x, z) {
  if (!REAL) return { place: areaAt(x, z), road: '' };
  let road = '';
  const q = highways()?.near(x, z); if (q && q.d < 30 && q.road?.name) road = q.road.name;
  const spot = spotAt(x, z); if (spot) road = spot.name;   // M4: on a course, climb, stage or stomping ground, its name
  let best = null, bd = Infinity;
  for (const p of places()) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  const place = best && bd < FAR_TOWN ? (bd < NEAR_TOWN ? best.name : `near ${best.name}`) : areaAt(x, z);
  return { place, road };
}
