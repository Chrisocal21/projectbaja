import { socketsOnRay } from './socketRay.js';
import { held, packItems } from './items.js';
import { bodyById } from '../build.js';
import { isFitted } from '../rules/restore.js';
import { wallBlocks } from './aim.js';

export function aimedFit(work,eye,dir,floor,walls,cycle) {
  if (!work) return null;
  const hand=held(), items=hand && hand.kind!=='tool'?[hand]:packItems();
  const pose=work.pose, c=Math.cos(pose.h), s=Math.sin(pose.h);
  const dx=eye.x-pose.x,dz=eye.z-pose.z;
  const origin=[dx*c-dz*s,eye.y-floor,dx*s+dz*c];
  const direction=[dir.x*c-dir.z*s,dir.y,dir.x*s+dir.z*c];
  const mounts=work.def.mounts || bodyById[work.build.body]?.wheels;
  const sockets=[];
  for (const it of items) {
    if (it.kind!=='stock') continue;
    for (const slot of work.def.slots) {
      if (it.id==='wheel' ? !slot.wheel : it.id!==slot.id) continue;
      if (isFitted(work.def,work.build,slot.id)) continue;
      const side=slot.zone==='driver'?1:slot.zone==='passenger'?-1:0;
      const end=slot.zone==='front'?1:slot.zone==='rear'?-1:0;
      const center=slot.wheel?mounts?.[slot.wheel]?.center:[side*work.width*0.45,slot.id==='engine'?0.5:0.9,end*work.length*0.34];
      if (center) sockets.push({slot,center,uid:it.uid});
    }
  }
  const hits=socketsOnRay(sockets,origin,direction).filter(({center:[x,,z]})=>
    !wallBlocks(eye,pose.x+c*x+s*z,pose.z-s*x+c*z,walls));
  if (!hits.length) return null;
  const options=sockets.filter(o=>o.uid===hits[0].uid && !wallBlocks(eye,pose.x+c*o.center[0]+s*o.center[2],pose.z-s*o.center[0]+c*o.center[2],walls));
  const signature=work.id+'/'+hits[0].uid+'/'+hits[0].slot.id;
  if (cycle.signature!==signature) { cycle.signature=signature; cycle.offset=0; }
  const i=options.findIndex(o=>o.slot.id===hits[0].slot.id);
  const selected=options[((i+cycle.offset)%options.length+options.length)%options.length];
  return {...selected,vehicle:work.id,signature,count:options.length};
}
