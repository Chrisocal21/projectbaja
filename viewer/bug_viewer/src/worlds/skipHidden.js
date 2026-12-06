// Before every draw three walks the whole scene to bring each object's place in the world up to date (scene.updateMatrixWorld), and
// it walks hidden branches too: at Walt's that is ~3,500 of ~7,150 objects (items waiting to be shown, plants and racing pieces out
// of range), ~1.5 ms of a ~25 ms frame. Three's own view check and the shadow pass already stop at a hidden object; this makes the
// matrix walk stop there as well, for the scene it is switched on for, and only in that per-frame walk: a hidden branch is brought
// fully up to date the frame it is shown again, before anything is drawn. Explicit calls (obj.updateMatrixWorld(true),
// updateWorldMatrix, getWorldPosition) work as before, so code that measures a hidden object asks for it and gets it right.
// What it changes: reading a hidden object's .matrixWorld straight off, without asking for an update first, gives where it was
// when it was hidden (raycasts into hidden meshes the same). Checked Dec 5: the game's readers ask first or skip hidden ones.
// docs/PERFORMANCE_WORK.md
import * as THREE from 'three';

/** switch for checking: skipHidden.on = false walks hidden branches again (the picture must not change) */
export const skipHidden = { on: true };
if (typeof window !== 'undefined') window.__skipHidden = skipHidden;

const STALE = Symbol('staleWhileHidden');
let installed = false;
/** three r170's Object3D.updateMatrixWorld, with one change in the children loop (walk = in the per-frame walk of a switched-on scene) */
function install() {
  if (installed) return; installed = true;
  const P = THREE.Object3D.prototype;
  let walking = 0;   // > 0 while inside a skipping walk entered through an object with its own updateMatrixWorld (a camera)
  const update = (obj, force, walk) => {
    if (obj.matrixAutoUpdate) obj.updateMatrix();
    if (obj.matrixWorldNeedsUpdate || force) {
      if (obj.matrixWorldAutoUpdate === true) {
        if (obj.parent === null) obj.matrixWorld.copy(obj.matrix);
        else obj.matrixWorld.multiplyMatrices(obj.parent.matrixWorld, obj.matrix);
      }
      obj.matrixWorldNeedsUpdate = false;
      force = true;
    }
    const children = obj.children;
    for (let i = 0, l = children.length; i < l; i++) {
      const child = children[i];
      if (!walk) { if (child[STALE] === true) { child[STALE] = false; child.updateMatrixWorld(true); } else child.updateMatrixWorld(force); continue; }
      if (child.visible === false) { child[STALE] = true; continue; }   // hidden: left as it is until shown
      let f = force; if (child[STALE] === true) { child[STALE] = false; f = true; }   // shown again: all of it, now
      if (child.updateMatrixWorld === patched) update(child, f, true);
      else { walking++; try { child.updateMatrixWorld(f); } finally { walking--; } }
    }
  };
  // the renderer calls scene.updateMatrixWorld() with no argument before each draw; that call (and only it) starts a skipping walk
  const patched = function (force) {
    update(this, force, walking > 0 || (this.isScene === true && force === undefined && this.userData.skipHidden === true && skipHidden.on));
  };
  P.updateMatrixWorld = patched;
}

/** switch it on for `scene` (the game's world). Returns off() */
export function skipHiddenScene(scene) {
  install();
  scene.userData.skipHidden = true;
  return () => {
    scene.userData.skipHidden = false;
    scene.traverse(o => { if (o[STALE]) { o[STALE] = false; o.matrixWorldNeedsUpdate = true; } });
  };
}
