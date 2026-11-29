// keeps the farm ground's textures (farmTexture.js) centred on you and on today's date
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { farmFill } from './farmTexture.js';
import { farmDay } from '../game/farmDate.js';

const RECENTRE = 600;   // m
export default function FarmGroundUpdater() {
  const { camera } = useThree(), done = useRef(null), job = useRef(null);
  useFrame(() => {
    const { x, z } = camera.position, day = farmDay(), last = job.current || done.current;
    if (!last) { const first = farmFill(x, z, day); first.step(); done.current = first; return; }   // the first time, all at once
    if (Math.hypot(x - last.x, z - last.z) > RECENTRE || day !== last.day) job.current = farmFill(x, z, day);
    if (job.current?.step(2.5)) { done.current = job.current; job.current = null; }
  });
  return null;
}
