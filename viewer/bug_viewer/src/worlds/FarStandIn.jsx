// Runs worlds/farStandIn.js for one place each frame: past `near` m, the place's meshes are drawn merged (see that file).
import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { createFarStandIn } from './farStandIn.js';

export default function FarStandIn({ root, center, placeR, near }) {
  const step = useMemo(() => createFarStandIn({ center, placeR, near }), []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => step.dispose(), [step]);
  useFrame((state, dt) => { step(root.current, state.camera, dt, state.gl); });
  return null;
}
