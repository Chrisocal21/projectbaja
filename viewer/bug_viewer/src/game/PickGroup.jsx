import React, { forwardRef, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { boxAssist, boxEntry } from './pickRay.js';
import { wallBlocks } from './aim.js';

const entries = new Map();
const inv = new THREE.Matrix4(), relative = new THREE.Matrix4(), piece = new THREE.Box3();
const localEye = new THREE.Vector3(), localDir = new THREE.Vector3(), point = new THREE.Vector3();
const ray = new THREE.Raycaster(), intersections = [];
const minSize = new THREE.Vector3(0.25, 0.25, 0.25);
const size = new THREE.Vector3(), center = new THREE.Vector3();

export function registerPick(key, root, slotAt) {
  const e = { key, root, slotAt, box: new THREE.Box3(), meshes: [], dirty: true, watched: [] };
  const invalidate = () => { e.dirty = true; };
  function unwatch() {
    for (const o of e.watched) {
      o.removeEventListener('childadded', invalidate);
      o.removeEventListener('childremoved', invalidate);
    }
    e.watched.length = 0;
  }
  e.measure = () => {
    unwatch();
    e.box.makeEmpty(); e.meshes.length = 0;
    root.updateWorldMatrix(true, true);
    inv.copy(root.matrixWorld).invert();
    root.traverseVisible(o => {
      o.addEventListener('childadded', invalidate);
      o.addEventListener('childremoved', invalidate);
      e.watched.push(o);
      if (!o.isMesh || o.material?.depthWrite === false) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      relative.multiplyMatrices(inv, o.matrixWorld);
      e.box.union(piece.copy(o.geometry.boundingBox).applyMatrix4(relative));
      e.meshes.push(o);
    });
    if (!e.box.isEmpty()) {
      e.box.getSize(size).max(minSize);
      e.box.setFromCenterAndSize(e.box.getCenter(center), size);
    }
    e.dirty = false;
  };
  root.userData.pick = key;
  entries.set(key, e);
  return () => { unwatch(); if (entries.get(key) === e) entries.delete(key); delete root.userData.pick; };
}

export const PickGroup = forwardRef(function PickGroup({ pick, ...props }, outer) {
  const ref = useRef();
  useLayoutEffect(() => pick && registerPick(pick, ref.current), [pick]);
  return <group {...props} ref={o => {
    ref.current = o;
    if (typeof outer === 'function') outer(o); else if (outer) outer.current = o;
  }} />;
});

export const pickModel = key => entries.get(key);
export function modelHit(e, eye, dir, reach, walls, precise) {
  const root = e.root;
  for (let p=root;p;p=p.parent) if (!p.visible) return null;
  if (e.dirty) e.measure();
  if (e.box.isEmpty()) return null;
  root.updateWorldMatrix(true,false);
  inv.copy(root.matrixWorld).invert();
  localEye.copy(eye).applyMatrix4(inv);
  localDir.copy(eye).add(dir).applyMatrix4(inv).sub(localEye);
  if (e.box.distanceToPoint(localEye) > reach*localDir.length()) return null;
  let distance = boxEntry(localEye,localDir,e.box,reach), angle = 0, object = null;
  const direct = distance !== null;
  if (direct && precise) {
    ray.set(eye,dir); ray.far = reach; intersections.length = 0;
    ray.intersectObjects(e.meshes,false,intersections);
    const hit = intersections[0];
    if (!hit) return null;
    distance = hit.distance; point.copy(hit.point); object = hit.object;
  } else if (direct) point.copy(eye).addScaledVector(dir,distance);
  else {
    const scale = localDir.length();
    const assist = boxAssist(localEye,localDir.multiplyScalar(1/scale),e.box,reach*scale);
    if (!assist) return null;
    distance = assist.distance/scale; angle = assist.angle;
    point.copy(assist.point).applyMatrix4(root.matrixWorld);
  }
  if (wallBlocks(eye,point.x,point.z,walls)) return null;
  return {key:e.key,direct,distance,angle,entry:e,slot:e.slotAt?.(object,point),object};
}

// Helpers live outside the target's hierarchy so their geometry is never picked.
export function pickOverlay(scene) {
  const helpers = new Map();
  let lit = null, restore = [];
  function light(hit) {
    const next = hit?.object && hit.entry.slotAt ? hit.object : hit?.entry;
    if (next === lit) return;
    for (const [mesh, original, copies] of restore) {
      mesh.material = original;
      copies.forEach(m => m.dispose());
    }
    lit = next; restore = [];
    const meshes = next?.isMesh ? [next] : next?.meshes || [];
    for (const mesh of meshes) {
      const original = mesh.material, materials = Array.isArray(original) ? original : [original];
      const copies = materials.map(m => {
        const copy = m.clone();
        if (copy.emissive) { copy.emissive.add(new THREE.Color(0x73551d)); copy.emissiveIntensity = Math.max(0.7,copy.emissiveIntensity); }
        else copy.color?.lerp(new THREE.Color(0xffdb94),0.2);
        return copy;
      });
      mesh.material = Array.isArray(original) ? copies : copies[0];
      restore.push([mesh,original,copies]);
    }
  }
  return {
    update(hit, debug) {
      light(hit);
      const selected = hit?.entry;
      const shown = new Set();
      for (const e of debug || (selected && !selected.meshes ? [selected] : [])) {
        if (!e || e.box.isEmpty()) continue;
        let h = helpers.get(e);
        if (!h) {
          h = new THREE.Box3Helper(e.box,0xffdd92); const group = new THREE.Group();
          group.matrixAutoUpdate = false; group.add(h); scene.add(group);
          helpers.set(e,group);
        }
        const group = helpers.get(e);
        group.matrix.copy(e.root.matrixWorld); group.matrixWorldNeedsUpdate = true;
        group.children[0].material.color.setHex(e===selected ? 0xffdd92 : 0x52daf0);
        shown.add(e);
      }
      for (const [key,group] of helpers) if (!shown.has(key)) {
        scene.remove(group); group.children[0].dispose(); helpers.delete(key);
      }
    },
    dispose() { this.update(null,null); },
  };
}

// A service bay or doorway is an interaction area even when it has no separate
// model. Use the same ray test and wall check as registered scene objects.
export function zone(key,x,y,z,width,height,length,yaw=0) {
  const root = new THREE.Object3D();
  root.position.set(x,y,z); root.rotation.y=yaw; root.updateMatrixWorld();
  const box = new THREE.Box3(new THREE.Vector3(-width/2,0,-length/2),new THREE.Vector3(width/2,height,length/2));
  return {key,root,box};
}
