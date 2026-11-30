// The vehicle condition readout (PURE, loads under node): what the driver can see at a glance, from numbers the game already keeps.
// Only real systems: the Bug is air-cooled, so there is no coolant, and there is no oil system yet, so neither is shown (do not fake them).
import { tempText } from './units.js';
import { flatCorners, worstShock, inspect, CORNERS } from '../wear.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lvl = health => (health < 0.35 ? 'bad' : health < 0.65 ? 'warn' : '');
/** o: { temp (C), damage 0..1, wear (wear.js numbers), psi }. -> [{ label, frac 0..1 (how full the bar is), note, level: ''|'warn'|'bad' }] */
export function condRows({ temp = 70, damage = 0, wear, psi = 30, tempUnit = 'C' }) {
  const w = wear || {}, hot = temp > 110, flats = flatCorners(w).length;
  const eng = 1 - clamp(Math.max(w.engine || 0, damage || 0)), tire = 1 - clamp(flats ? Math.max(w.tires || 0, 0.6) : w.tires || 0), sus = 1 - clamp(Math.max(w.shocks || 0, worstShock(w))), ali = 1 - clamp(w.align || 0);
  return [
    { label: 'TEMP', frac: clamp((temp - 70) / 80), note: tempText(temp, 'C', tempUnit), level: temp >= 120 ? 'bad' : hot ? 'warn' : '' },
    { label: 'ENGINE', frac: eng, note: `${Math.round(eng * 100)}%`, level: lvl(eng) },
    { label: 'TIRES', frac: tire, note: `${flats ? flats + ' FLAT · ' : ''}${Math.round(psi)} PSI`, level: flats ? 'bad' : lvl(tire) },
    { label: 'SUSPENSION', frac: sus, note: `${Math.round(sus * 100)}%`, level: lvl(sus) },
    { label: 'ALIGNMENT', frac: ali, note: `${Math.round(ali * 100)}%`, level: lvl(ali) },
  ];
}

/** the phone's Vehicle app (Chris, Nov 29: the HUD shows icons only, the phone says what each one means). The same numbers as the HUD
 *  tiles, with the mechanic's words from wear.js inspect() under each, and the four corners for tires and dampers.
 *  o: condRows' input plus { fuel, tank, fuelWord }; temp null = not running (a parked car: no temperature row).
 *  -> [{ key, name, value, level, frac, lines: [..], corners?: { FL: ''|'warn'|'bad', .. } }] */
export function vehicleReport(o) {
  if (o.temp === null) return vehicleReport({ ...o, temp: 70 }).slice(1);
  const w = o.wear || {}, psi = o.psi ?? 30, rows = condRows(o), said = inspect(w, psi), by = p => said.filter(l => l.startsWith(p));
  const [temp, eng, tire, sus, ali] = rows, cap = s => s.charAt(0).toUpperCase() + s.slice(1), ok = l => (l.length ? l.map(cap) : ['Good.']);
  const fuelFrac = o.tank > 0 ? clamp((o.fuel || 0) / o.tank) : 0;
  return [
    { key: 'TEMP', name: 'Engine temperature', value: temp.note, level: temp.level, frac: temp.frac,
      lines: [temp.level === 'bad' ? 'Overheating: it loses power and the engine wears. Stop and let it cool.' : temp.level === 'warn' ? 'Running hot: ease off. Heat wears the engine.' : 'Normal.'] },
    { key: 'ENGINE', name: 'Engine', value: eng.note, level: eng.level, frac: eng.frac, lines: ok(by('Engine:').map(l => l.slice(8))) },
    { key: 'TIRES', name: 'Tires', value: tire.note, level: tire.level, frac: tire.frac,
      lines: [...ok(by('Tires:').map(l => l.slice(7))), ...by('Tire pressure')],
      corners: Object.fromEntries(CORNERS.map(c => [c, w.flat?.[c] ? 'bad' : ''])) },
    { key: 'SUSPENSION', name: 'Suspension', value: sus.note, level: sus.level, frac: sus.frac, lines: ok(by('Shocks:').map(l => l.slice(8))),
      corners: Object.fromEntries(CORNERS.map(c => { const s = w.shockC?.[c] ?? 0; return [c, s >= 0.4 ? 'bad' : s >= 0.2 ? 'warn' : '']; })) },
    { key: 'ALIGNMENT', name: 'Alignment', value: ali.note, level: ali.level, frac: ali.frac, lines: ok(by('Alignment:').map(l => l.slice(11))) },
    { key: 'FUEL', name: 'Fuel', value: `${Math.round(o.fuel || 0)} of ${Math.round(o.tank || 0)} L`, level: fuelFrac < 0.15 ? 'bad' : '', frac: fuelFrac,   // the HUD's low mark
      lines: [o.fuelWord ? `Gauge: ${o.fuelWord}.` : fuelFrac < 0.15 ? 'Nearly empty.' : 'Fine.'] },
  ];
}
