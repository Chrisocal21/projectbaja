// three builds a material's shader the first time something is drawn with it, on that frame. On Windows (D3D11) a standard material
// with the yard's lamps takes about half a second to build, so whatever first came into view stalled the game: teleporting home from
// the desert froze for 2-10 s. This hands three each material not yet built, the way it will be drawn, soon after it is added to the
// scene, a few milliseconds a frame, so the build runs in the background (the browser compiles shaders on other threads) before it is
// first seen. Anything that changes the set of lights or which of them cast shadows changes every material's shader and undoes this:
// switch lights off by intensity, not by removing them (DriveWorld's headlights, the extension's lamps, the sun's shadow at night or switched off in
// worlds/DayNightSky.jsx). docs/PERFORMANCE_WORK.md
import * as THREE from 'three';

const built = new WeakMap();   // material -> the (version, how it is drawn) keys already handed to three

/** how an object changes the shader of the material it is drawn with (three reads these off the object and its geometry) */
export function drawFlags(o) {
  const a = o.geometry?.attributes || {}, mo = o.geometry?.morphAttributes || {};
  return (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (o.isBatchedMesh ? 8 : 0)
    | (a.color ? (a.color.itemSize === 4 ? 48 : 16) : 0) | (a.tangent ? 64 : 0) | (a.uv1 ? 128 : 0) | (a.uv2 ? 256 : 0) | (a.uv3 ? 512 : 0)
    | (mo.position || mo.normal || mo.color ? 1024 : 0);
}

// three draws a see-through two-sided material back faces first, then front, marking it changed both times, every frame: its version
// says nothing, so it isn't counted
const twoPass = m => m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass;

/** true if one of o's materials hasn't been handed to three yet the way o draws it (and marks them handed) */
export function isNew(o) {
  if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || !o.material) return false;
  const f = drawFlags(o); let fresh = false;
  for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
    if (!m) continue;
    let seen = built.get(m); if (!seen) built.set(m, (seen = new Set()));
    const k = (twoPass(m) ? 0 : m.version) * 2048 + f; if (!seen.has(k)) { seen.add(k); fresh = true; }
  }
  return fresh;
}

/**
 * a warm-up for one scene: call step(gl, scene, camera, dt) each frame. Every `every` seconds it looks for objects whose materials
 * aren't built yet; while any wait, it hands them to three for about `budgetMs` a frame. A stand-in scene carries the lights, so each
 * hand-over is small and the real scene's set-up is untouched. step returns how many objects it handed over.
 */
export function createWarmup({ every = 1, budgetMs = 6, now = () => performance.now() } = {}) {
  const lit = new THREE.Scene(), one = new THREE.Object3D();
  let queue = [], lights = [], wait = 0;
  lit.traverseVisible = cb => { for (const l of lights) cb(l); };
  one.traverseVisible = () => {};
  return function step(gl, scene, camera, dt) {
    if (!queue.length) {
      if ((wait -= dt) > 0) return 0;
      wait = every;
      scene.traverse(o => { if (isNew(o)) queue.push(o); });
      if (!queue.length) return 0;
      lights = []; scene.traverseVisible(o => { if (o.isLight) lights.push(o); });
    }
    lit.fog = scene.fog; lit.environment = scene.environment;
    const t0 = now(); let n = 0;
    while (queue.length && (n === 0 || now() - t0 < budgetMs)) {
      const o = queue.pop();
      let top = o; while (top.parent) top = top.parent;
      if (top !== scene) continue;   // taken out of the scene since
      one.traverse = cb => cb(o);    // three's compile(object, camera, scene) builds the materials under `object` for the lights of `scene`
      gl.compile(one, camera, lit);
      n++;
    }
    return n;
  };
}
