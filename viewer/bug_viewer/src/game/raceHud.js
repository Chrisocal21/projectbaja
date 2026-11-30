// PG7 (PROPOSAL, Nov 30): the race timing panel, top centre while driving the Proving Grounds courses (worlds/raceTiming.js does the
// timing). A plain DOM panel of its own on the page: it is rebuilt only when its text changes.
import { fmtTime, fmtGap } from '../worlds/raceTiming.js';

/** the running clock to a tenth (the panel would change every frame at hundredths) */
const clock = t => { const m = Math.floor(t / 60), s = t - m * 60; return m ? `${m}:${s.toFixed(1).padStart(4, '0')}` : s.toFixed(1); };
const TURN = { H: 180, 1: 130, 2: 105, 3: 85, 4: 65, 5: 45, 6: 28 };

/** a pace-note arrow: a stem, then a bend to the left or right as sharp as the corner (a U for a hairpin), and an arrowhead */
export function noteArrow(dir, grade) {
  const turn = (TURN[grade] ?? 45) * (Math.PI / 180) * (dir === 'L' ? -1 : 1), n = 12, r = grade === 'H' ? 11 : 16;
  let x = 30, y = 56, a = 0; const pts = [[x, y]];
  y -= grade === 'H' ? 14 : 18; pts.push([x, y]);
  const step = (Math.abs(turn) * r) / n;
  for (let i = 0; i < n; i++) { a += turn / n; x += Math.sin(a) * step; y -= Math.cos(a) * step; pts.push([x, y]); }
  x += Math.sin(a) * 4; y -= Math.cos(a) * 4; pts.push([x, y]);
  const hx = x + Math.sin(a) * 7, hy = y - Math.cos(a) * 7, lx = x + Math.cos(a) * 6, ly = y + Math.sin(a) * 6, rx = x - Math.cos(a) * 6, ry = y - Math.sin(a) * 6;
  const f = v => v.toFixed(1);
  return `<svg viewBox="0 0 60 60"><polyline points="${pts.map(p => p.map(f).join(',')).join(' ')}" /><polygon points="${f(hx)},${f(hy)} ${f(lx)},${f(ly)} ${f(rx)},${f(ry)}" /></svg>`;
}

/** the panel's html for a timing view (worlds/raceTiming.js view()), '' for none */
export function raceHudHtml(v) {
  if (!v) return '';
  const fl = v.flash ? `<div class="rt-flash ${v.flash.tone || ''}">${v.flash.text}${v.flash.pos ? '<small>P = place among your 10 best on this course</small>' : ''}</div>` : '';
  if (v.idle) return `<div class="rt idle">${v.names.length ? `<div class="rt-hint"><b>${v.names.join(' · ')}</b><span>START LINE · cross it to start the clock</span></div>` : ''}${fl}</div>`;
  const lap = v.kind === 'stage' ? 'STAGE' : `LAP ${v.lap}`;
  const gap = v.delta == null ? '' : `<span class="rt-gap ${v.delta <= 0 ? 'good' : 'bad'}">${fmtGap(v.delta)}</span>`;
  const notes = (v.notes || []).map((n, i) => `<div class="rt-note${i ? ' next' : ''}">${noteArrow(n.dir, n.grade)}<b>${n.grade === 'H' ? 'HAIRPIN' : n.grade}</b><i>${n.dir === 'L' ? 'LEFT' : 'RIGHT'}${i && n.into ? ' · INTO' : ` · ${Math.round(n.dist / 10) * 10} m`}</i></div>`).join('');
  return `<div class="rt"><div class="rt-head"><b>${v.names.join(' / ')}</b><span>${lap}</span></div>`
    + `<div class="rt-time">${clock(v.t)}${gap}</div>`
    + `<div class="rt-row">${v.kind === 'lap' ? `<span>LAST <b>${fmtTime(v.lastLap)}</b></span>` : ''}<span>BEST <b>${fmtTime(v.best)}</b></span>${v.cp ? `<span>CP <b>${v.cp}</b></span>` : ''}${v.joker != null ? `<span>JOKER <b>${v.joker ? 'TAKEN' : 'TO TAKE'}</b></span>` : ''}</div>`
    + (notes ? `<div class="rt-notes">${notes}</div>` : '') + fl + '</div>';
}

let el = null;
/** show (or hide) the panel; call once a frame */
export function showRaceHud(v) {
  const html = raceHudHtml(v);
  if (!el) { if (!html) return; el = document.createElement('div'); el.className = 'rt-wrap'; document.body.appendChild(el); }
  if (el.__h !== html) { el.__h = html; el.innerHTML = html; }
}
export function hideRaceHud() { if (el) { el.remove(); el = null; } }
