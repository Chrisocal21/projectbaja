// Sky and light (world plan B): the colours of the sky, the fog and the lights by time of day, as plain numbers, so the sky
// dome (DayNightSky.jsx), the fog and the sun all agree. Colours are linear RGB 0-1 (what three.js lights and shaders work in).
import { dayPhase, goldenPhase, sunDirection, sunElevationDeg } from './clock.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const toLin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = h => [1, 3, 5].map(i => toLin(parseInt(h.slice(i, i + 2), 16) / 255));
const mixC = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mixP = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, mixC(a[k], b[k], t)]));
const palette = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, hex(v)]));

// a clear desert day: deep blue overhead, pale dusty haze at the horizon
const DAY = palette({ zenith: '#2c67b4', horizon: '#bfd0e0', glow: '#fff0d4', ground: '#b5a48a', cloudLit: '#ffffff', cloudShade: '#aab6c6', sun: '#fff3e2', hemiSky: '#cfe0f5', hemiGround: '#9a7c54' });
// sunrise and sunset: warm horizon, orange round the sun, dusky blue overhead
const GOLD = palette({ zenith: '#38608f', horizon: '#dcb49a', glow: '#ff8f45', ground: '#80634f', cloudLit: '#ffbf8a', cloudShade: '#85727f', sun: '#ffa053', hemiSky: '#efc6a6', hemiGround: '#74563d' });
const NIGHT = palette({ zenith: '#03060e', horizon: '#111a2b', glow: '#000000', ground: '#0b0d13', cloudLit: '#1b2131', cloudShade: '#0d111b', sun: '#9fb4ff', hemiSky: '#1a2540', hemiGround: '#0f0d14' });

/** everything the sky, fog and lights need at this hour */
export function skyLook(hours) {
  const day = dayPhase(hours), gold = goldenPhase(hours), el = sunElevationDeg(hours);
  const lit = mixP(NIGHT, DAY, day), warm = mixP(NIGHT, GOLD, Math.min(1, day * 1.5));
  const c = mixP(lit, warm, gold);
  const high = smooth(0, 30, el);   // a low sun is weaker and redder (more air in the way)
  return {
    ...c, day, gold, night: 1 - day, sunDir: sunDirection(hours),
    halo: 0.25 + 0.9 * gold,   // the halo round the sun: big and orange at sunrise/sunset, small and white at noon
    disc: smooth(-2, 1, el),   // the sun disc, gone once it's down
    clouds: 0.34,
    stars: smooth(0.6, 1, 1 - day),
    sunIntensity: 0.08 + 2.6 * day * (0.35 + 0.65 * high),
    ambient: 0.12 + 0.3 * day - 0.06 * gold,
    hemi: 0.25 + 0.45 * day,
  };
}

/** the sky's colour looking along unit direction d = [x, y, z] (no clouds or sun disc): what the fog takes, so far hills melt into the sky */
export function skyAt(L, d) {
  const y = Math.max(0, d[1]), t = y ** 0.4;
  const mu = Math.max(0, d[0] * L.sunDir[0] + d[1] * L.sunDir[1] + d[2] * L.sunDir[2]);
  const g = (mu ** 8) * L.halo * (1 - 0.6 * t);
  return mixC(L.horizon, L.zenith, t).map((v, i) => v + g * L.glow[i]);
}
