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
import * as THREE from 'three';

export const MIN_PX = 1;   // radius on screen, pixels (PROPOSAL: raise for more frame rate, lower if things pop in)
const cam = { on: false, x: 0, y: 0, z: 0, k: 0, glowFar: true };   // k = pixels per (radius / distance)

/** keep glowing things however far off (true: night, and any world without a day / night sky) or judge them like the rest (day) */
export function setGlowFar(on) { cam.glowFar = !!on; }

/** is a sphere of radius r, d2 = squared distance from the camera, smaller than minPx on screen? k = (screen height / 2) / tan(fov / 2) */
export const tooSmall = (r, d2, k, minPx = MIN_PX) => r * k < minPx * Math.sqrt(d2);

/** the distance past which a radius-r thing is not drawn */
export const farLimit = (r, k, minPx = MIN_PX) => r * k / minPx;

const glows = m => !!m && (Array.isArray(m) ? m.some(glows) : m.emissiveIntensity > 0 && (m.emissive?.r > 0 || m.emissive?.g > 0 || m.emissive?.b > 0));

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
  cam.on = !!camera?.isPerspectiveCamera; if (!cam.on) return;
  const e = camera.matrixWorld.elements; cam.x = e[12]; cam.y = e[13]; cam.z = e[14];
  cam.k = (screenHeight / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
}

/** switch it on for `scene`: every draw of it first records the camera it is drawn with (after three has moved everything). Returns off() */
export function sizeCullScene(scene) {
  installSizeCull();
  const before = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, s, camera, target) {
    setCullCamera(camera, target ? target.height : renderer.domElement.height);
    return before.call(this, renderer, s, camera, target);
  };
  return () => { scene.onBeforeRender = before; cam.on = false; };
}
