// The farm calendar's stateful half (the pure half is worlds/farmCrops.js): which day of the year the valley's fields are on.
// Hours played are saved in game.home.farmHours. For testing: ?month=1..12 in the address, or Admin > Cash and time.
import { game } from './store.js';
import { dayFromHours, midMonth } from '../worlds/farmCrops.js';

const urlMonth = (() => { try { const m = +new URLSearchParams(window.location.search).get('month'); return m >= 1 && m <= 12 ? m : null; } catch { return null; } })();

export const farmDay = () => {
  const month = game.farmMonth ?? urlMonth;
  return month ? midMonth(month) : dayFromHours(game.home?.farmHours);
};
/** in-game hours went by (the clock ran, you slept, or a tow took a while) */
export function passFarmTime(hours) { if (game.home && hours > 0) game.home.farmHours = (game.home.farmHours || 0) + hours; }
