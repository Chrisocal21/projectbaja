// World plan F3 (PROPOSAL, Dec 4): a local freight on the rail line (worlds/railLine.js). A locomotive at each end and a mixed string of
// cars between: it waits in the yard north of El Centro, runs up the line past Walt's to the buffer stop, waits, and comes back; then
// (Dec 6, PROPOSAL) on south through El Centro to the buffer stop at Calexico, stops a moment and runs back up to the yard. It
// speeds up and brakes like a heavy train, and stops for anything standing on the track ahead. Silent for now (Chris, Dec 4: sound is
// on hold). The long waits are in the yard and at the far end: at Calexico it would stand across the CA-86 crossing, so it only
// stops there long enough to change ends. Pure: the state steps forward with dt; the caller says whether the track ahead is blocked.
import { YARD_S } from './railLine.js';

export const CONSIST = ['loco', 'boxcar', 'hopper', 'hopper', 'tank', 'boxcar', 'boxcar', 'hopper', 'tank', 'tank', 'boxcar', 'hopper', 'boxcar', 'loco'];
export const CAR_LEN = { loco: 21, boxcar: 15.5, hopper: 18, tank: 17 };
export const GAP = 1.3;                                   // m coupler to coupler
export const RUN = { vmax: 16, accel: 0.22, brake: 0.35, emergency: 1.1, yardWait: 240, endWait: 150, southWait: 20, tailYard: 22, headEnd: 14 };   // m/s (about 36 mph), m/s², s, m

/** the cars' centres, measured from the tail: [{ kind, at, len, flip }] and the train's whole length. A car's front (a diesel's cab and
 * headlight) faces the head end unless flipped: the tail diesel is flipped, so both diesels face outward */
export function layout(consist = CONSIST) {
  const out = []; let at = 0;
  consist.forEach((kind, i) => { const len = CAR_LEN[kind]; out.push({ kind, at: at + len / 2, len, flip: i === 0 && kind === 'loco' }); at += len + GAP; });
  return { cars: out, length: at - GAP };
}

/** where the tail stands at each stop: lineLen = the main line's length, yardS = where the freight yard begins along it */
export const ends = (lineLen, trainLen, yardS = YARD_S) => ({ south: RUN.tailYard, yard: yardS + RUN.tailYard, far: lineLen - RUN.headEnd - trainLen });

// the run, stop by stop: a standing phase (its wait and the phase that follows) and a moving one (where it is going, the stop it reaches)
const STAND = { yard: 'north', far: 'south', end: 'back' };
const MOVE = { north: ['far', 'far', 'endWait'], south: ['south', 'end', 'southWait'], back: ['yard', 'yard', 'yardWait'] };   // [ends() key, phase on arrival, its wait]

/** a new train, waiting in the yard (`wait` s still to wait) */
export const newTrain = (lineLen, trainLen, wait = 60, yardS = YARD_S) => ({ phase: 'yard', s: ends(lineLen, trainLen, yardS).yard, v: 0, wait });

/**
 * one step: st = { phase, s (the tail, m along the line), v (m/s, >= 0), wait (s) }. The phases in turn: 'yard' (waiting) -> 'north'
 * -> 'far' (waiting at the buffer stop past Walt's) -> 'south' (back through the yard and El Centro) -> 'end' (a moment at Calexico)
 * -> 'back' (up to the yard). blocked: m from the leading end to something on the track ahead, or Infinity. Returns the new state.
 */
export function stepTrain(st, dt, lineLen, trainLen, blocked = Infinity, yardS = YARD_S) {
  const e = ends(lineLen, trainLen, yardS), out = { ...st };
  if (STAND[st.phase]) {
    out.wait = st.wait - dt;
    if (out.wait <= 0) { out.phase = STAND[st.phase]; out.wait = 0; }
    return out;
  }
  const [to, next, wait] = MOVE[st.phase], goal = e[to], north = goal > st.s, left = Math.abs(goal - st.s);
  const room = Math.max(0, Math.min(left, blocked - 12));   // stop 12 m short of anything on the track
  const can = Math.sqrt(2 * RUN.brake * room);                // the fastest it may go and still stop in time
  out.v = st.v < can ? Math.min(st.v + RUN.accel * dt, RUN.vmax, can) : Math.max(can, st.v - RUN.emergency * dt);
  const step = Math.min(out.v * dt, room);                    // never past the stop point
  out.s = north ? st.s + step : st.s - step;
  if (step < out.v * dt - 1e-9) out.v = room > 0 ? out.v : 0;
  if (Math.abs(goal - out.s) < 0.05) { out.s = goal; out.v = 0; out.phase = next; out.wait = RUN[wait]; }
  return out;
}

/** the arc length of the leading end (the end that goes first) */
export const leadS = (st, trainLen) => (st.phase === 'south' ? st.s : st.s + trainLen);
/** which diesel's headlight is on: the one leading, or standing, the one that will lead next ('head' = the north end) */
export const lampEnd = st => (st.phase === 'far' || st.phase === 'south' ? 'tail' : 'head');
/** which way it is going: +1 north, -1 south, 0 standing */
export const heading = st => (st.phase === 'north' || st.phase === 'back' ? 1 : st.phase === 'south' ? -1 : 0);

/** is a crossing at arc length cs active (gates down, lamps flashing)? While the train is within `warn` m of it, or on it */
export function crossingActive(st, trainLen, cs, warn = 260) {
  if (STAND[st.phase]) return cs >= st.s - 30 && cs <= st.s + trainLen + 30;
  return cs >= st.s - warn && cs <= st.s + trainLen + warn;
}
