import * as THREE from 'three';
import { HOLD } from './restPose.js';

let preview, flight;
export function setFitPreview(record) { preview=record; }
export function clearFitPreview(node) { if (preview?.node===node) preview=null; }
export function finishFitVisual() { if (flight) flight.clone.removeFromParent(); flight=null; }
export function confirmFitVisual(uid,vehicle) {
  if (!preview || preview.uid!==uid || preview.vehicle!==vehicle) return;
  finishFitVisual();
  const {node,camera,scene,center}=preview;
  node.updateWorldMatrix(true,true);
  const clone=node.clone(true);
  clone.visible=true;
  node.matrixWorld.decompose(clone.position,clone.quaternion,clone.scale);
  const end=clone.position.clone();
  const from=new THREE.Vector3(HOLD.right,-HOLD.down,-HOLD.forward).applyMatrix4(camera.matrixWorld).sub(center);
  scene.add(clone); clone.position.add(from);
  flight={clone,end,from,start:performance.now()};
}
export function stepFitVisual() {
  if (!flight) return;
  const {clone,end,from,start}=flight,t=Math.min(1,(performance.now()-start)/200);
  clone.position.copy(end).addScaledVector(from,(1-t)**2);
  if (t>=1) finishFitVisual();
}
