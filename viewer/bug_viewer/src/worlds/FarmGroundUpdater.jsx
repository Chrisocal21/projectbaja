// keeps the farm ground's textures (farmTexture.js: the layout once, then the day's crops) and the build sites (siteShader.js) up to date
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { showLand } from './farmTexture.js';
import { land } from './farmLayout.js';
import { setSiteUniforms } from './siteShader.js';
import { savedClaims, claimsVersion } from '../game/claims.js';
import { farmDay } from '../game/farmDate.js';

export default function FarmGroundUpdater() {
  const { camera } = useThree(), shown = useRef(-1), sites = useRef(null);
  useFrame(() => {
    const { x, z } = camera.position, day = farmDay();
    const s = sites.current, v = claimsVersion();
    if (!s || s.v !== v || Math.hypot(x - s.x, z - s.z) > 150) { setSiteUniforms(savedClaims(), x, z); sites.current = { x, z, v }; }
    if (day !== shown.current) { const L = land(); if (L) { showLand(L, day); shown.current = day; } }
  });
  return null;
}
