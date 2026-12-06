// A model file (GLB) drawn many times: each mesh in the file becomes one instanced mesh (one draw call per part, however many copies);
// parts that differ only in colour are merged first (worlds/kitMerge.js).
// Used for the Proving Grounds models (ChatGPT's PG_*.glb: pit garages, haulers, pop-up tents, grandstands, race control, lights).
// list: [{ x, z, ry, y?, sx?, color? }] (y defaults to the ground; sx stretches along the model's own x; color tints the `tint` materials).
// prep(root, clips): pose the model before it is baked (hold an animation's last frame, mirror a part). glow: material names that light
// up at night (lamp lenses).
import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { dayPhase } from './clock.js';
import { clockHour } from '../game/clock.js';
import { mergeKitParts } from './kitMerge.js';

const flipWinding = g => {   // a mirrored part: turn its triangles round so they still face out
  if (!g.index) g.setIndex([...Array(g.getAttribute('position').count).keys()]);
  const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
  g.index.needsUpdate = true;
};

/** hold every animation clip at its last frame (the hauler's awnings, folded out) */
export const holdClipsAtEnd = (root, clips) => {
  const mixer = new THREE.AnimationMixer(root);
  for (const c of clips) { const a = mixer.clipAction(c); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); }
  mixer.update(Math.max(0, ...clips.map(c => c.duration)) + 0.01);
};

function Kit({ file, list, tint = [], prep, glow = [], height }) {
  const gltf = useGLTF(file);
  const parts = useMemo(() => {
    const root = gltf.scene.clone(true);
    if (prep) prep(root, gltf.animations);
    root.updateMatrixWorld(true);
    const out = [];
    root.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if (o.matrixWorld.determinant() < 0) flipWinding(g);
      g.computeBoundingSphere();
      const name = o.material.name, tinted = tint.includes(name), lit = glow.includes(name);
      const mat = o.material.clone();
      if (tinted) mat.color.set('#ffffff');
      if (lit) { mat.emissive = new THREE.Color('#fff1d0'); mat.emissiveIntensity = 0; }
      out.push({ geo: g, mat, tinted, lit, glass: mat.transparent });
    });
    return typeof window !== 'undefined' && window.__kitMergeOff ? out : mergeKitParts(out);   // parts that differ only in colour drawn as one (worlds/kitMerge.js)
  }, [gltf]);
  const refs = useRef([]);
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);
    parts.forEach((pt, j) => {
      const im = refs.current[j]; if (!im) return;
      list.forEach((t, i) => {
        m.compose(p.set(t.x, t.y ?? height(t.x, t.z), t.z), q.setFromAxisAngle(Y, t.ry || 0), s.set(t.sx || 1, 1, 1));
        im.setMatrixAt(i, m); if (pt.tinted) im.setColorAt(i, c.set(t.color || '#ffffff'));
      });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
    });
  }, [parts, list]);
  const tick = useRef(0);
  useFrame(() => {   // lamps on from dusk to dawn
    if (!glow.length || tick.current++ % 30) return;
    const on = 1 - dayPhase(clockHour());
    for (const pt of parts) if (pt.lit) pt.mat.emissiveIntensity = 0.15 + 2.2 * on;
  });
  if (!list.length) return null;
  return parts.map((pt, j) => <instancedMesh key={j} ref={el => { refs.current[j] = el; }} args={[pt.geo, pt.mat, list.length]} castShadow={!pt.glass && !pt.lit} receiveShadow={!pt.glass} />);
}

/** the model drawn at every place in `list`; nothing shows until the file has loaded */
export default function GlbKit(props) {
  return <React.Suspense fallback={null}><Kit {...props} /></React.Suspense>;
}
