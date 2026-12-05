import test from 'node:test';
import assert from 'node:assert/strict';
import { boxEntry, boxAssist, firstPick, PICK_REACH } from './pickRay.js';
import { wallBlocks } from './aim.js';

const eye = { x:0, y:1, z:0 }, forward = { x:0, y:0, z:1 };
const bounds = (x,y,z,w,h,d) => ({min:{x,y,z},max:{x:x+w,y:y+h,z:z+d}});
function candidate(key,box,walls=[]) {
  const distance=boxEntry(eye,forward,box,PICK_REACH.hand);
  if (distance===null) return null;
  return {key,distance,direct:true,blocked:wallBlocks(eye,0,distance,walls)};
}
for (const [name,front,back] of [
  ['item on workbench','wrench','bench'],['tire leaning on Bug','tire','door'],['overlapping parts','front part','rear part'],
]) test(name+' picks the first surface in either registration order',()=>{
  const a=candidate(front,bounds(-0.13,0.88,1.2,0.26,0.25,0.25));
  const b=candidate(back,bounds(-1,0,1.52,2,1.4,0.8));
  assert.equal(firstPick([b,a],back).key,front);
  assert.equal(firstPick([a,b],back).key,front);
});
test('a wall before the selected surface blocks a direct hit',()=>{
  assert.equal(firstPick([candidate('bin',bounds(-0.4,0,1.8,0.8,1.2,0.7),[[0,1,0.2,99]])]),null);
});
test('a miss uses the nearest edge of a box within three degrees and reach',()=>{
  const b=bounds(0.05,0.3,1.9,1,1,0.1);
  assert.equal(boxEntry(eye,forward,b,2.5),null);
  assert.ok(boxAssist(eye,forward,b,2.5).angle<0.03);
  assert.equal(boxAssist(eye,forward,b,1),null);
  assert.equal(boxAssist(eye,forward,bounds(0.4,0.5,1,0.3,1,0.3),2.5),null);
});
test('assist is stable for a near tie, and a direct hit immediately wins',()=>{
  const a={key:'a',direct:false,angle:0.02,distance:1}, b={...a,key:'b',angle:0.019};
  assert.equal(firstPick([b,a],'a'),a);
  assert.equal(firstPick([a,{...b,direct:true}],'a').key,'b');
});
