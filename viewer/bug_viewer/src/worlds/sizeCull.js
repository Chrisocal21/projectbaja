// Streaming focus S1 (Dec 5): the swap distance follows the size (docs/research/OPEN_WORLD_STREAMING.md, rule 3). Anything that would be
// smaller than MIN_PX on screen is not drawn and casts no shadow: a work-light lens goes at about 60 m, a crate at a few hundred, a barn
// only past the fog. It is one extra test in three.js's own culling (Frustum.intersectsObject, used by the main pass and the shadow
// pass), so the game's own show / hide logic is never touched and moving things (cars, the train, what you carry) are judged where they
// are this frame. Off by default; the real map switches it on and tells it where the camera is every frame (<SizeCull />).
// Exempt: anything glowing (lamps, signals, lit windows; a light at night is seen from far off) while it is dark (setGlowFar: the sky
// switches it off by day, when a lamp is no easier to see than anything else), and objects marked userData.keepFar.
// Instanced meshes are judged by the sphere round all their copies, so a scattered set is never dropped by this, unless it says how big
// one copy is (userData.itemR): then it goes once one copy at its nearest edge would be too small. chunkBy() splits a map-wide set into
// squares so each can go on its own.
// The sun's shadow pass (setShadowSun) also skips a caster whose shadow cannot be in view: a shadow lies along the sunlight from the
// caster down to the ground, so when that whole stretch is outside one side of the camera's view, nothing of it can be seen (in the
// garage about half of ~940 shadow draws a frame were behind you, falling away from you). Exact: no shadow you could see is dropped.
// It also skips specks: a caster under SHADOW_MIN_TEXELS shadow-map texels in radius (bolts, clips, small brackets on the car: ~70 of its
// ~210 shadow draws; their shadows were a few texels, mostly inside the car's own). shadowTrim.small = false brings them back.
import * as THREE from 'three';

export const MIN_PX = 1;   // radius on screen, pixels (PROPOSAL: raise for more frame rate, lower if things pop in)
const cam = { on: false, x: 0, y: 0, z: 0, k: 0, glowFar: true };   // k = pixels per (radius / distance)
const view = new THREE.Frustum(), vp = new THREE.Matrix4();   // the camera's view this draw
const sun = { light: null, fr: null, dx: 0, dy: -1, dz: 0, minR: 0 };   // fr: the sun's shadow frustum; d: the way its light travels; minR: see SHADOW_MIN_TEXELS
export const SHADOW_DROP = 40;   // shadows are followed down to this far below the camera (m): receivers lower than that are not looked for
export const SHADOW_MAX = 120;   // and never further along the light than the shadow camera reaches
export const SHADOW_MIN_TEXELS = 2;   // a caster smaller than this radius in shadow-map texels casts none (a bolt's shadow is a speck, mostly inside the car's own)

/** switch for checking: shadowTrim.on = false draws every shadow caster again (the picture must not change) */
export const shadowTrim = { on: true, small: true };
if (typeof window !== 'undefined') window.__shadowTrim = shadowTrim;   // test hook

/** the light whose shadow pass is trimmed to casters whose shadow could be in view (null: none) */
export function setShadowSun(light) { sun.light = light || null; }

/** could the shadow of a sphere (centre x, y, z, radius r) be in the camera's view? */
export function shadowSeen(x, y, z, r) {
  if (sun.dy > -0.05) return true;   // the sun at the horizon: shadows run very long, keep them all
  const L = Math.min(SHADOW_MAX, Math.max(0, (y + r - (cam.y - SHADOW_DROP)) / -sun.dy)), ex = x + sun.dx * L, ey = y + sun.dy * L, ez = z + sun.dz * L;
  for (const p of view.planes) { const n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < -r && n.x * ex + n.y * ey + n.z * ez + p.constant < -r) return false; }
  return true;
}

/** keep glowing things however far off (true: night, and any world without a day / night sky) or judge them like the rest (day) */
export function setGlowFar(on) { cam.glowFar = !!on; }

/** is a sphere of radius r, d2 = squared distance from the camera, smaller than minPx on screen? k = (screen height / 2) / tan(fov / 2) */
export const tooSmall = (r, d2, k, minPx = MIN_PX) => r * k < minPx * Math.sqrt(d2);

/** the size cull's pixels per (radius / distance) for the camera it last saw (0: off); worlds/farStandIn.js sorts parts by it */
export const cullK = () => (cam.on ? cam.k : 0);

/** the distance past which a radius-r thing is not drawn */
export const farLimit = (r, k, minPx = MIN_PX) => r * k / minPx;

export const glows = m => !!m && (Array.isArray(m) ? m.some(glows) : m.emissiveIntensity > 0 && (m.emissive?.r > 0 || m.emissive?.g > 0 || m.emissive?.b > 0));

let installed = false;
export function installSizeCull() {
  if (installed) return; installed = true;
  const inFrustum = THREE.Frustum.prototype.intersectsObject;
  THREE.Frustum.prototype.intersectsObject = function (object) {
    if (!inFrustum.call(this, object)) return false;
    if (!cam.on || object.userData.keepFar) return true;
    const s = object.boundingSphere ?? object.geometry?.boundingSphere; if (!s) return true;   // inFrustum has just worked it out
    const e = object.matrixWorld.elements, c = s.center;
    const x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12] - cam.x, y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13] - cam.y, z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14] - cam.z;
    const sc = Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]));
    if (this === sun.fr && (s.radius * sc < sun.minR || !shadowSeen(x + cam.x, y + cam.y, z + cam.z, s.radius * sc))) return false;   // the sun's shadow pass: a speck, or its shadow is out of view
    const d2 = x * x + y * y + z * z, item = object.userData.itemR;
    if (item) { const edge = Math.max(0, Math.sqrt(d2) - s.radius * sc); if (!tooSmall(item, edge * edge, cam.k)) return true; }   // a set of copies: one copy, at the set's nearest edge
    else if (!tooSmall(s.radius * sc, d2, cam.k)) return true;
    return cam.glowFar && glows(object.material);
  };
}

/** split items into map squares `cell` m wide (an instanced set per square can be culled; one set over the whole map never is): [[item]] */
export function chunkBy(items, xz, cell = 600) {
  const out = new Map();
  for (const it of items) { const [x, z] = xz(it), k = Math.floor(x / cell) + ',' + Math.floor(z / cell); if (!out.has(k)) out.set(k, []); out.get(k).push(it); }
  return [...out.values()];
}

/** say where the camera is (its world matrix) and how tall the picture is, in pixels; an orthographic camera switches it off */
export function setCullCamera(camera, screenHeight) {
  cam.on = !!camera?.isPerspectiveCamera; if (!cam.on) { sun.fr = null; return; }
  const e = camera.matrixWorld.elements; cam.x = e[12]; cam.y = e[13]; cam.z = e[14];
  cam.k = (screenHeight / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const l = sun.light; sun.fr = null;
  if (shadowTrim.on && l?.castShadow && l.shadow) {   // the same light and target positions three's shadow pass is about to use
    const a = l.matrixWorld.elements, b = l.target.matrixWorld.elements, dx = b[12] - a[12], dy = b[13] - a[13], dz = b[14] - a[14], n = Math.hypot(dx, dy, dz);
    if (n > 0) { sun.fr = l.shadow.getFrustum(); sun.dx = dx / n; sun.dy = dy / n; sun.dz = dz / n; }
    const sc = l.shadow.camera; sun.minR = shadowTrim.small && sc?.isOrthographicCamera ? SHADOW_MIN_TEXELS * Math.abs(sc.right - sc.left) / l.shadow.mapSize.x : 0;
  }
}

/** switch it on for `scene`: every draw of it first records the camera it is drawn with (after three has moved everything). Returns off() */
export function sizeCullScene(scene) {
  installSizeCull();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, s, camera, target) {
    setCullCamera(camera, target ? target.height : renderer.domElement.height);
    return before.call(this, renderer, s, camera, target);
  };
  return () => { scene.onBeforeRender = before; cam.on = false; sun.fr = null; };
}
