// keeps the farm ground's textures (farmTexture.js, farmRoadTexture.js) and the build sites (siteShader.js) centred on you and up to date
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { farmFill } from './farmTexture.js';
import { paintFarmRoads } from './farmRoadTexture.js';
import { roadIndex } from './roadLines.js';
import { setSiteUniforms } from './siteShader.js';
import { savedClaims, claimsVersion } from '../game/claims.js';
import { farmDay } from '../game/farmDate.js';

const RECENTRE = 600, ROAD_RECENTRE = 900;   // m
export default function FarmGroundUpdater() {
  const { camera } = useThree(), done = useRef(null), job = useRef(null), roads = useRef(null), sites = useRef(null);
  useFrame(() => {
    const { x, z } = camera.position, day = farmDay(), last = job.current || done.current;
    const r = roads.current;
    if (!r || Math.hypot(x - r.x, z - r.z) > ROAD_RECENTRE) { paintFarmRoads(roadIndex(), x, z); roads.current = { x, z }; }
    const s = sites.current, v = claimsVersion();
    if (!s || s.v !== v || Math.hypot(x - s.x, z - s.z) > 150) { setSiteUniforms(savedClaims(), x, z); sites.current = { x, z, v }; }
    if (!last) { const first = farmFill(x, z, day); first.step(); done.current = first; return; }   // the first time, all at once
    if (Math.hypot(x - last.x, z - last.z) > RECENTRE || day !== last.day) job.current = farmFill(x, z, day);
    if (job.current?.step(2.5)) { done.current = job.current; job.current = null; }
  });
  return null;
}
