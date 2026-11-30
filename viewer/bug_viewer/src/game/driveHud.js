// The driving HUD as markup (PURE, loads under node): a round speed gauge with a rev ring, a fuel bar, and warning chips. DriveWorld sets it as innerHTML each frame
// only when it changes, so this stays a string builder rather than React (no 60 fps re-render).
import { speedShown } from './units.js';
const ARC = 2 * Math.PI * 80, SWEEP = ARC * 0.75;   // a 270-degree gauge
const arc = (frac, cls) => `<circle class="${cls}" cx="100" cy="100" r="80" stroke-dasharray="${(SWEEP * Math.max(0, Math.min(1, frac))).toFixed(1)} ${ARC.toFixed(1)}" transform="rotate(135 100 100)"/>`;
const track = `<circle class="dg-track" cx="100" cy="100" r="80" stroke-dasharray="${SWEEP.toFixed(1)} ${ARC.toFixed(1)}" transform="rotate(135 100 100)"/>`;
const ICON = {
  TEMP: 'M12 3v11m0 0a4 4 0 1 0 4 4V6a4 4 0 0 0-8 0v12a4 4 0 0 0 4-4z',
  ENGINE: 'M4 9h3l2-3h7l2 3h2v9H6l-2-3V9zM9 12h6M2 11v5M22 11v5',
  TIRES: 'M7 3h10l2 5v8l-2 5H7l-2-5V8l2-5zM8 7h8M8 12h8M8 17h8',
  SUSPENSION: 'M3 8h4l2-3 3 6 3-6 2 3h4M3 16h4l2 3 3-6 3 6 2-3h4',
  ALIGNMENT: 'M3 5h18M3 19h18M7 3v6m10-6v6M7 15v6m10-6v6M9 12h6',
  FUEL: 'M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h14M7 7h6v4H7zM15 9h2l2 2v7a1.5 1.5 0 0 1-3 0v-3h-1',
};
export const HUD_ICON = ICON;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** icon tiles, no words: the colour says ok / worn / bad and a thin bar shows how much is left (TEMP: how hot). The phone's Vehicle app explains each one. */
const conditions = rows => rows.map(r => `<div class="dg-hi ${r.level || ''}" title="${esc(`${r.label}: ${r.note}`)}" aria-label="${esc(`${r.label}: ${r.note}`)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[r.label] || ICON.ENGINE}"/></svg><i><em style="width:${Math.round(Math.max(0, Math.min(1, r.frac)) * 100)}%"></em></i></div>`).join('');
const LEVEL_RANK = { '': 0, warn: 1, bad: 2 };
/** the worst level in a vehicleReport ('' | 'warn' | 'bad'): the GPS unit's CAR button lights up with it */
export const worstLevel = rows => rows.reduce((w, r) => (LEVEL_RANK[r.level || ''] > LEVEL_RANK[w] ? r.level : w), '');
/** the in-car GPS unit's CAR page (game/Minimap.jsx): every reading with its bar, and what is wrong in the mechanic's words. rows: condition.js vehicleReport */
export function gpsCarHtml(rows, name = '') {
  const issues = rows.filter(r => r.level).flatMap(r => r.lines.filter(l => !/^(Good|Normal|Fine).$/.test(l)).slice(0, 2));
  return `<div class="gc-head"><b>${esc(name)}</b><span class="${worstLevel(rows)}">${issues.length ? 'CHECK' : 'ALL GOOD'}</span></div>`
    + `<div class="gc-rows">${rows.map(r => `<div class="gc-row ${r.level || ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[r.key] || ICON.ENGINE}"/></svg><small>${esc(r.name)}</small><i><em style="width:${Math.round(Math.max(0, Math.min(1, r.frac)) * 100)}%"></em></i><b>${esc(r.value)}</b></div>`).join('')}</div>`
    + (issues.length ? `<div class="gc-notes">${issues.slice(0, 3).map(l => `<p>${esc(l)}</p>`).join('')}</div>` : '');
}
/** o: { mph, topMph, gear, rpm, redline, fuel, tank, fuelWord, surface, flags: [[text, 'warn'|'bad'|''], ...], foot } */
export function driveHudHtml(o) {
  const sp = o.topMph > 0 ? o.mph / o.topMph : 0, rv = o.gear && o.redline ? o.rpm / o.redline : 0, hot = rv > 0.92;
  const fuelPct = o.tank > 0 ? Math.max(0, Math.min(100, (o.fuel / o.tank) * 100)) : 0;
  const chips = [[o.surface, ''], ...(o.flags || [])].filter(c => c[0]).map(([t, l]) => `<span class="dg-chip ${l || ''}">${t}</span>`).join('');
  const sh = speedShown(o.mph, o.speedUnit), n = String(sh.n).padStart(3, '0'), z = n.match(/^0*/)[0].length >= 3 ? 2 : n.match(/^0*/)[0].length, num = `<s>${n.slice(0, z)}</s>${n.slice(z)}`;   // Forza style: three digits, the leading zeros dimmed
  return `<div class="dg"><svg viewBox="0 0 200 200">${track}${o.gear ? arc(rv, `dg-speed dg-rev${hot ? ' red' : ''}`) : ''}</svg>${o.gear ? `<div class="dg-gear${hot ? ' red' : ''}">${o.gear}</div>` : ''}`
    + `<div class="dg-c"><b>${num}</b><i>${sh.label}</i></div></div>`
    + `<div class="dg-side">${(o.cond || []).length ? `<div class="dg-health">${conditions(o.cond)}</div>` : ''}<div class="dg-fuel${fuelPct < 15 ? ' low' : ''}" title="${esc(`FUEL: ${Math.round(o.fuel)} L${o.fuelWord ? ' ' + o.fuelWord : ''}`)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON.FUEL}"/></svg><i><b style="width:${fuelPct.toFixed(0)}%"></b></i></div><div class="dg-chips">${chips}</div><div class="dg-foot">${o.foot || ''}</div></div>`;
}
