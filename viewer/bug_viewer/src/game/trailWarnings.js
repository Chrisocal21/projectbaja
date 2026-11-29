// The stateful half of the trail warnings (rules: worlds/trailHazards.js). The roads are scanned once, a few at a time so the
// game never stalls, and rated for whatever you are driving now.
import { game } from './store.js';
import { activeType } from './fleet.js';
import { waterDepthAt, surface, groundHeight } from '../worlds/county.js';
import { roadLines } from '../worlds/roadLines.js';
import { samplesOf, sectionsOf, merge, capability } from '../worlds/trailHazards.js';

const probe = { depth: (x, z) => waterDepthAt(x, z), surface: (x, z) => surface(x, z).key, height: groundHeight };
let queue = null, now = null, found = [], list = [], version = 0;   // now: the road being read, a few points at a time (a long one is too much for one frame)

/** scan for up to `ms`; true once every dirt road has been looked at */
export function scanHazards(ms = 3) {
  if (!queue) queue = roadLines().filter(r => r.dirt);
  if (!queue.length && !now) return true;
  const until = performance.now() + ms;
  while ((queue.length || now) && performance.now() < until) {
    if (!now) { const line = queue.pop(), pts = samplesOf(line); now = { line, pts, at: 0, h: [], s: [], d: [] }; }
    const { pts } = now;
    for (; now.at < pts.length && performance.now() < until; now.at++) { const p = pts[now.at]; now.h.push(probe.height(p.x, p.z)); now.s.push(probe.surface(p.x, p.z)); now.d.push(probe.depth(p.x, p.z)); }
    if (now.at < pts.length) break;
    const at = new Map(pts.map((p, i) => [p.x + ',' + p.z, i])), read = list => (x, z) => list[at.get(x + ',' + z)];
    found.push(...sectionsOf(now.line, { height: read(now.h), surface: read(now.s), depth: read(now.d) }, pts)); now = null;
  }
  if (queue.length || now) return false;
  list = merge(found); found = []; version++;
  return true;
}
export const hazards = () => list;
export const hazardsVersion = () => version;

/** the vehicle you are in, as the warnings see it: { name, cap, key } or null before it is built */
export function currentRide() {
  const dims = game.driveDims || activeType().dims; if (!dims) return null;
  const diff = game.home?.diff ?? 'open', cap = capability(dims, diff), name = activeType().name;
  return { name, cap, key: `${name}|${diff}|${cap.radius.toFixed(3)}|${cap.wade.toFixed(2)}|${cap.clearance.toFixed(2)}` };
}
