// Streaming S4 (Dec 5): a draw budget. Each big system's root group carries userData.budget = its name (<Budget name="roads">), and with
// ?perf the counter (game/PerfHud.jsx) counts one frame's draw calls and triangles by system, once a second: the main picture and the
// shadow pass apart. Anything over its budget is marked, so new content can be checked against it before it costs frame rate.
// docs/research/OPEN_WORLD_STREAMING.md (budgets) and docs/PERFORMANCE_WORK.md.

/**
 * PROPOSAL budgets per system for one frame, main pass + shadow pass together: { draws, ktris } (thousands of triangles). Set from the
 * worst of six spots measured on Dec 5 (garage, El Centro, farm valley, open desert, west hill climb, paddock) plus about 20%, so new
 * content that adds cost shows up; raise one only on purpose, and lower it when a system is made cheaper.
 */
export const BUDGETS = {
  ground: { draws: 130, ktris: 450 },
  roads: { draws: 60, ktris: 200 },
  roadside: { draws: 40, ktris: 350 },
  plants: { draws: 150, ktris: 1500 },
  farms: { draws: 80, ktris: 120 },
  town: { draws: 70, ktris: 700 },
  rail: { draws: 25, ktris: 160 },
  racing: { draws: 170, ktris: 420 },
  home: { draws: 800, ktris: 350 },   // set when the sun's shadow drew all of Walt's place (~670 shadow draws); since Dec 5 it skips what can't be seen (PROPOSAL: lower)
  wildlife: { draws: 12, ktris: 10 },
  cars: { draws: 480, ktris: 480 },   // your car alone is ~220 draws
  items: { draws: 40, ktris: 50 },
  sky: { draws: 4, ktris: 10 },
  untagged: { draws: 30, ktris: 100 },
};

/** the budget name of the system an object belongs to: the nearest userData.budget up its parents, else 'untagged' */
export function systemOf(o) {
  for (let q = o; q; q = q.parent) if (q.userData?.budget) return q.userData.budget;
  return 'untagged';
}

/** a fresh tally: { [system]: { draws, tris, shadowDraws, shadowTris } } */
export const newTally = () => ({});

/** add one draw (calls / tris: what it added to the renderer's counters) */
export function addDraw(tally, system, calls, tris, shadow) {
  const t = tally[system] ??= { draws: 0, tris: 0, shadowDraws: 0, shadowTris: 0 };
  if (shadow) { t.shadowDraws += calls; t.shadowTris += tris; } else { t.draws += calls; t.tris += tris; }
}

/** rows, most draws first: [{ name, draws, tris, shadowDraws, shadowTris, over }] (over: 'draws', 'tris', 'draws+tris' or '') */
export function budgetRows(tally, budgets = BUDGETS) {
  return Object.entries(tally).map(([name, t]) => {
    const b = budgets[name], d = t.draws + t.shadowDraws, k = (t.tris + t.shadowTris) / 1000;
    const over = !b ? '' : [d > b.draws && 'draws', k > b.ktris && 'tris'].filter(Boolean).join('+');
    return { name, ...t, over };
  }).sort((a, b) => b.draws + b.shadowDraws - (a.draws + a.shadowDraws));
}

/** the whole frame: { draws, shadowDraws, tris } */
export const frameTotal = rows => rows.reduce((a, r) => ({ draws: a.draws + r.draws, shadowDraws: a.shadowDraws + r.shadowDraws, tris: a.tris + r.tris + r.shadowTris }), { draws: 0, shadowDraws: 0, tris: 0 });

/** HUD lines: 'roads      112 (+40 sh)  180k  OVER draws' */
export function budgetLines(rows, n = 8) {
  return rows.slice(0, n).map(r => `${r.name.padEnd(9)}${String(r.draws).padStart(5)}${r.shadowDraws ? ` (+${r.shadowDraws} sh)` : ''}  ${Math.round((r.tris + r.shadowTris) / 1000)}k${r.over ? '  OVER ' + r.over : ''}`);
}

const counting = new WeakSet();
/**
 * count the next frame's draws on renderer gl by system: call it, let a frame render, call the returned stop() to get the tally (null: already counting).
 * It wraps gl.renderBufferDirect for that frame only (three counts each draw in gl.info.render inside it, so the change is exact).
 */
export function countFrame(gl) {
  if (counting.has(gl)) return null;   // already counting this renderer (two counters on one canvas): wrapping twice could unwrap wrongly
  counting.add(gl);
  const own = Object.prototype.hasOwnProperty.call(gl, 'renderBufferDirect'), prev = gl.renderBufferDirect, tally = newTally(), info = gl.info.render;
  gl.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    const c0 = info.calls, t0 = info.triangles;
    const r = prev.call(this, camera, scene, geometry, material, object, group);
    const dc = info.calls - c0, dt = info.triangles - t0;
    if (dc > 0 || dt > 0) addDraw(tally, systemOf(object), dc, dt, !!(material?.isMeshDepthMaterial || material?.isMeshDistanceMaterial));
    return r;
  };
  return () => { if (own) gl.renderBufferDirect = prev; else delete gl.renderBufferDirect; counting.delete(gl); return tally; };
}
