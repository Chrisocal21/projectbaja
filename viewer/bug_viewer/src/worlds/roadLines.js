// Every road, track and drive in the county as one list, for the things that must keep clear of them (the farmland, build sites).
import { RAIL, ROADS, TRAILS, circuit, pitLane, dirtStrip, offroad, propertyDrives, highways, junctions, RXC, MXC, SCC, HCC, MAP_HCC, MAP_STAGES, PDC } from './county.js';
import { makeRoadIndex } from './farmRoads.js';
import { CLEAR } from './railLine.js';

const ROADS_HALF = { highway: 5.5, street: 5, gravel: 4, dirt: 3.2 };   // PROPOSAL half widths for the hand-built roads
let cached = null;
export function roadLines() {
  const out = [], add = (pts, half, dirt, name) => { if (pts?.length > 1) out.push({ pts, half, dirt, name }); };
  ROADS.forEach((r, i) => add(r.path.pts, ROADS_HALF[r.kind] ?? 4, r.kind === 'dirt' || r.kind === 'gravel', `county ${r.kind} ${i}`));
  (highways()?.roads || []).forEach(r => add(r.pts, r.style.half, r.kind === 'dirt', r.name || r.kind));
  TRAILS.forEach(t => add(t.path.pts, 3.3, true, t.kind + ' trail'));
  add(circuit.pts, 7.5, false, 'circuit'); add(pitLane.pts, 4.6, false, 'pit lane'); add(dirtStrip.pts, 4.6, true, 'dirt strip'); add(offroad.pts, 5, true, 'off-road track');
  add(RXC.line.pts, 6, true, 'rallycross'); add(RXC.joker.pts, 6, true, 'rallycross joker');
  add(MXC.main.pts, 5, true, 'MX compound'); add(MXC.mid.pts, 5, true, 'MX mid line');
  add(SCC.path.pts, 6, true, 'stadium course');
  if (HCC) add(HCC.path.pts, 4, true, 'hill climb');
  [...MAP_HCC, ...MAP_STAGES].forEach(L => add(L.path.pts, 4, true, L.name.toLowerCase()));
  PDC.roads.forEach(r => add(r.path.pts, 3.6, true, r.name));
  propertyDrives.forEach(d => add(d.pts, d.core, d.material === 'dirt', 'property drive'));
  (junctions()?.roadside?.sites || []).forEach(s => s.drive && add(s.drive.pts, 4.5, s.drive.material !== 'asphalt', 'roadside drive'));
  if (RAIL) [RAIL.main, ...RAIL.sidings].forEach((L, i) => add(L, CLEAR, false, i ? 'rail siding' : 'rail line'));   // the right of way: fields, trees and buildings keep off
  return out;
}
export const roadIndex = () => (cached ??= makeRoadIndex(roadLines()));
