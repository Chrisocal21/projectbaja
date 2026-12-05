// A map-wide instanced set split into squares (worlds/sizeCull.js chunkBy), one InstancedMesh each, so three can cull the squares out of
// view and the size cull can drop squares too far off for one copy to show. Streaming focus S1 (Dec 5).
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { chunkBy } from './sizeCull.js';

/**
 * items: anything; xz(item) -> [x, z]; place(item, obj, color) sets obj's position / rotation / scale (and color, returning true if it
 * set one). geometry and material are shared by every square (not disposed here). itemR: the radius of one copy (m).
 */
export default function ChunkedInstances({ items, xz, place, geometry, material, itemR = 1, cell = 600, castShadow = false, receiveShadow = false }) {
  const group = useRef();
  const meshes = useMemo(() => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    return chunkBy(items, xz, cell).map(list => {
      const m = new THREE.InstancedMesh(geometry, material, list.length); let colored = false;
      list.forEach((it, i) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); if (place(it, o, c)) { m.setColorAt(i, c); colored = true; } o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.instanceMatrix.needsUpdate = true; if (colored) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere(); m.userData.itemR = itemR; m.castShadow = castShadow; m.receiveShadow = receiveShadow;   // the sphere round this square's copies
      return m;
    });
  }, [items, geometry, material]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const g = group.current; meshes.forEach(m => g.add(m)); return () => meshes.forEach(m => { g.remove(m); m.dispose(); }); }, [meshes]);
  return <group ref={group} />;
}
