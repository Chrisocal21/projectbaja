// World plan D, Walt's place (PROPOSAL): the post-and-wire fence round the yard and its open pipe gates (worlds/waltsYard.js lays
// them out; the windbreak and shade trees go with the valley's trees in WildScenery.jsx). Real map only. The fence is solid: its posts
// and wires join the shared collider grid as a chain of small circles, so the car stops at it; the gateways stay open.
import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { height } from './county.js';
import { waltsYard } from './cover.js';
import { TRUNKS } from './biomes/trunks.js';

const POST_H = 1.35, WIRES = [0.45, 0.8, 1.15];
const wood = new THREE.MeshStandardMaterial({ color: '#7c6448', roughness: 1 }), wire = new THREE.MeshStandardMaterial({ color: '#5d5a55', roughness: 0.6, metalness: 0.5 });
const pipe = new THREE.MeshStandardMaterial({ color: '#a9aeb0', roughness: 0.45, metalness: 0.6 });
const BOX = new THREE.BoxGeometry(1, 1, 1);

function Inst({ list, mat, set, shadow = true }) {
  const ref = useRef();
  useEffect(() => { const m = new THREE.Matrix4(); list.forEach((t, i) => { set(m, t); ref.current.setMatrixAt(i, m); }); ref.current.instanceMatrix.needsUpdate = true; ref.current.computeBoundingSphere(); }, [list]);
  return <instancedMesh ref={ref} args={[BOX, mat, Math.max(1, list.length)]} castShadow={shadow} receiveShadow />;
}

/** an open five-bar pipe gate, hinged at (x, z), swung to point along yaw */
function Gate({ x, z, yaw, len }) {
  const y = height(x, z);
  return <group position={[x, y, z]} rotation={[0, yaw, 0]}>
    {[0.25, 0.5, 0.75, 1.0, 1.25].map(h => <mesh key={h} material={pipe} position={[0, h, len / 2]} castShadow><boxGeometry args={[0.05, 0.05, len]} /></mesh>)}
    {[0.05, len - 0.05].map(d => <mesh key={d} material={pipe} position={[0, 0.72, d]} castShadow><boxGeometry args={[0.06, 1.12, 0.06]} /></mesh>)}
    <mesh material={pipe} position={[0, 0.75, len * 0.45]} rotation={[Math.atan2(1.0, len * 0.9), 0, 0]}><boxGeometry args={[0.04, 0.04, Math.hypot(1.0, len * 0.9)]} /></mesh>
  </group>;
}

export default function WaltsYard() {
  const D = waltsYard();
  const r = useMemo(() => {
    if (!D) return null;
    const posts = D.posts.map(([x, z]) => ({ x, z, y: height(x, z) }));
    const wires = D.spans.flatMap(({ a, b }) => { const ya = height(a[0], a[1]), yb = height(b[0], b[1]); return WIRES.map(h => ({ a, b, ya: ya + h, yb: yb + h })); });
    const cx = posts.reduce((s, p) => s + p.x, 0) / posts.length, cz = posts.reduce((s, p) => s + p.z, 0) / posts.length;
    const gates = D.gates.flatMap(g => {
      const ax = Math.sin(g.ry), az = Math.cos(g.ry), inward = Math.atan2(cx - g.x, cz - g.z), len = Math.min(4.6, g.w / 2 - 0.3);
      return [-1, 1].map(i => ({ x: g.x + ax * i * g.w / 2, z: g.z + az * i * g.w / 2, yaw: inward + i * 0.22, len }));
    });
    const gatePosts = gates.map(g => ({ x: g.x, z: g.z, y: height(g.x, g.z) }));
    const solid = [];   // circles every metre along the fence: posts, wires and the gate posts
    for (const { a, b } of D.spans) { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]))); for (let j = 0; j <= n; j++) { const x = a[0] + (b[0] - a[0]) * j / n, z = a[1] + (b[1] - a[1]) * j / n; solid.push([x, z, 0.35, height(x, z) + POST_H]); } }
    for (const p of gatePosts) solid.push([p.x, p.z, 0.3, p.y + 1.6]);
    return { posts, wires, gates, gatePosts, solid };
  }, [D]);
  useEffect(() => { if (!r) return; TRUNKS.set('walts-fence', r.solid); return () => TRUNKS.remove('walts-fence'); }, [r]);
  if (!r) return null;
  const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return <>
    <Inst list={r.posts} mat={wood} set={(m, t) => m.compose(p.set(t.x, t.y + POST_H / 2 - 0.05, t.z), q.identity(), s.set(0.12, POST_H, 0.12))} />
    <Inst list={r.gatePosts} mat={wood} set={(m, t) => m.compose(p.set(t.x, t.y + 0.75, t.z), q.identity(), s.set(0.22, 1.6, 0.22))} />
    <Inst list={r.wires} mat={wire} shadow={false} set={(m, t) => {
      const dx = t.b[0] - t.a[0], dz = t.b[1] - t.a[1], len = Math.hypot(dx, dz), dy = t.yb - t.ya;
      e.set(-Math.atan2(dy, len), Math.atan2(dx, dz), 0, 'YXZ');
      m.compose(p.set((t.a[0] + t.b[0]) / 2, (t.ya + t.yb) / 2, (t.a[1] + t.b[1]) / 2), q.setFromEuler(e), s.set(0.018, 0.018, Math.hypot(len, dy)));
    }} />
    {r.gates.map((g, i) => <Gate key={i} {...g} />)}
  </>;
}
