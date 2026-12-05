import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { game } from './store.js';
import { takePerfMetrics } from './perfMetrics.js';
import { unproject } from './region.js';
import { border } from '../worlds/border.js';
import { countFrame, budgetRows, budgetLines, frameTotal } from './drawBudget.js';

const detailed = typeof location !== 'undefined' && /[?&]perf(?:[=&]|$)/.test(location.search);

/** tells the page how far down the counter reaches, so pop-up messages start below it (hud.css --perf-bottom) */
let reserved = 0;
function roomFor(el) {
  const to = el ? Math.ceil(el.getBoundingClientRect().bottom) + 10 : 0;
  if (to === reserved) return;
  reserved = to; document.documentElement.style.setProperty('--perf-bottom', `${to}px`);
}

/**
 * In-game frame counter. Beyond FPS it shows what makes a game feel choppy at a high frame rate:
 *   avg / 1% low   the typical frame and the slowest 1% of frames
 *   worst          the single longest frame this second
 *   hitches/s      frames far longer than normal (over 2.2x the median, at least 28 ms)
 *   jitter         how uneven the frame times are (steady = low)
 *   physics        what the car simulation cost per frame and how many sub-steps it took
 *   last hitch     the worst recent frame: how much of it was physics, and your speed
 *   slow frame     Chrome's report of which script held a frame up (when the browser offers it)
 *   pos            where you are: map x / z (metres), the ground height there, your heading, and latitude / longitude on the real map
 *                  (so a screenshot says exactly where it was taken)
 * ?perf adds renderer statistics, the slowest streaming jobs and the draw budget: one frame a second counted by system (game/drawBudget.js).
 */
/** 'pos x 1840 z -1580  ground 38.7 m  hdg 090  32.71234 N 115.40321 W' */
export function posLine(p, camera) {
  const x = p.x || 0, z = p.z || 0, g = game.groundAt?.(x, z);
  let s = `pos x ${x.toFixed(0)} z ${z.toFixed(0)}  ground ${Number.isFinite(g) ? g.toFixed(1) + ' m' : '?'}`;
  // the way you face as a compass bearing (north is -z, east +x): the camera's view on foot or flying, the car's nose when driving
  const e = camera.matrixWorld.elements, h = game.pose?.h, [fx, fz] = game.onFoot || game.flyMode ? [-e[8], -e[10]] : h != null ? [Math.sin(h), Math.cos(h)] : [0, 0];
  if (fx || fz) s += `  hdg ${String(Math.round(((Math.atan2(fx, -fz) * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0')}`;
  const meta = border()?.meta;
  if (meta?.home) { const [lat, lon] = unproject(x, z, meta); s += `  ${Math.abs(lat).toFixed(5)} ${lat < 0 ? 'S' : 'N'} ${Math.abs(lon).toFixed(5)} ${lon < 0 ? 'W' : 'E'}`; }
  return s;
}

export default function PerfHud() {
  const { gl, scene, camera } = useThree(), node = useRef(null), samples = useRef([]), elapsed = useRef(0), loaf = useRef(null), last = useRef(''), cap = useRef(null), budget = useRef([]);
  useEffect(() => { window.__perfScene = { gl, scene }; }, [gl, scene]);   // test hook: scene breakdown
  useEffect(() => () => { cap.current?.(); cap.current = null; }, []);   // never leave the renderer wrapped
  useEffect(() => {
    try {
      const o = new PerformanceObserver(list => {
        for (const e of list.getEntries()) {
          const sc = [...(e.scripts || [])].sort((a, b) => b.duration - a.duration)[0];
          if (!loaf.current || e.duration > loaf.current.ms) loaf.current = { ms: e.duration, who: sc ? String(sc.sourceFunctionName || sc.invoker || sc.sourceURL || '').split('/').pop().slice(0, 40) : 'render / garbage collection' };
        }
      });
      o.observe({ type: 'long-animation-frame', buffered: false });
      return () => o.disconnect();
    } catch { /* this browser doesn't report it */ }
  }, []);
  useEffect(() => {
    const el = document.createElement('div');
    el.style.cssText = `position:fixed;right:18px;top:12px;z-index:9999;padding:${detailed ? '8px 10px' : '5px 8px'};background:#111d;color:#d8e7dc;font:700 12px/1.4 monospace;white-space:pre;pointer-events:none;border:1px solid #fff3`;
    document.body.appendChild(el); node.current = el;
    return () => { el.remove(); node.current = null; roomFor(null); };
  }, []);
  useFrame((_, dt) => {
    if (!node.current) return;
    if (cap.current) { budget.current = budgetRows(cap.current()); cap.current = null; window.__drawBudget = budget.current; }   // last frame's draws by system
    const visible = detailed || game.settings?.showFps !== false;
    node.current.style.display = visible ? '' : 'none';
    if (!visible) { samples.current = []; elapsed.current = 0; roomFor(null); return; }
    const ss = window.__simStat || { n: 0, ms: 0 };
    samples.current.push({ ms: dt * 1000, sim: ss.ms, n: ss.n }); elapsed.current += dt;
    if (elapsed.current < 1) return;
    const all = samples.current, ordered = all.map(x => x.ms).sort((a, b) => a - b), pick = q => ordered[Math.min(ordered.length - 1, Math.floor(q * (ordered.length - 1)))];
    const fps = all.length / elapsed.current, avg = ordered.reduce((a, b) => a + b, 0) / ordered.length, med = pick(0.5);
    const jitter = Math.sqrt(ordered.reduce((a, b) => a + (b - avg) ** 2, 0) / ordered.length), hitchAt = Math.max(28, med * 2.2), hitches = all.filter(x => x.ms > hitchAt);
    const worst = all.reduce((w, x) => (x.ms > w.ms ? x : w), all[0]), simAvg = all.reduce((a, b) => a + b.sim, 0) / all.length, steps = all.reduce((a, b) => a + b.n, 0) / all.length;
    node.current.style.color = fps < 20 ? '#ff756d' : fps < 40 || hitches.length > 2 ? '#ffd17a' : '#a4e5b4';
    if (hitches.length) last.current = `last hitch ${worst.ms.toFixed(0)} ms (physics ${worst.sim.toFixed(1)}, rest ${(worst.ms - worst.sim).toFixed(0)}) at ${Math.abs(game.speed || 0).toFixed(0)} m/s`;
    const lo = loaf.current; loaf.current = null;
    const lines = [
      `FPS ${fps.toFixed(0)}  avg ${avg.toFixed(1)} ms  1% low ${(1000 / pick(0.99)).toFixed(0)} fps`,
      `worst ${ordered.at(-1).toFixed(0)} ms  hitches ${hitches.length}/s  jitter ${jitter.toFixed(1)} ms`,
      `physics ${simAvg.toFixed(1)} ms x${steps.toFixed(1)} steps/frame`,
    ];
    lines.push(posLine(game.onFoot || game.flyMode ? camera.position : game.pos, camera));
    if (last.current) lines.push(last.current);
    if (lo) lines.push(`slow frame ${lo.ms.toFixed(0)} ms in: ${lo.who}`);
    if (detailed) {
      const ft = frameTotal(budget.current);   // every render of the frame (gl.info only holds the last one, often a small extra pass)
      lines.push(`Draw ${ft.draws} (+${ft.shadowDraws} shadow)  tris ${Math.round(ft.tris / 1000)}k  geom ${gl.info.memory.geometries}  tex ${gl.info.memory.textures}`);
      for (const [name, m] of takePerfMetrics().slice(0, 5)) lines.push(`${name}: ${m.count}x max ${m.max.toFixed(1)} ms`);
      if (budget.current.length) lines.push('draws by system (+ shadow), triangles:', ...budgetLines(budget.current));
      cap.current = countFrame(gl);   // count the frame about to be drawn
    }
    node.current.textContent = lines.join('\n');
    roomFor(node.current);
    samples.current = []; elapsed.current = 0;
  });
  return null;
}
