// Baja County's day/night cycle: ticks the clock, then turns it into the sky, fog and sun. Mounted once, for the
// 'county' world only (the dev test worlds keep their fixed daylight — see DriveWorld.jsx). The clock itself (game.clock)
// is advanced imperatively every frame so it costs nothing; this component only re-renders a few times a second,
// which is plenty smooth for something that takes 18 real minutes to complete one lap.
// World plan B (sky and light): the sky is our own dome (blue overhead, dusty haze at the horizon, a warm halo round a low sun,
// soft drifting clouds, stars at night); its colours come from skyLook.js, and the fog takes the sky's colour where you look,
// so distant hills fade into the sky instead of into a flat tan.
import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { tickClock, clockHour } from '../game/clock.js';
import { sunPosition } from './clock.js';
import { skyLook, skyAt } from './skyLook.js';
import { REAL } from './world.js';
import { setGlowFar, setShadowSun } from './sizeCull.js';
import { shadowMode } from '../game/settings.js';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
uniform vec3 uZenith, uHorizon, uGround, uGlow, uCloudLit, uCloudShade, uSun, uSunDir;
uniform float uHalo, uDisc, uClouds, uStars, uTime;
varying vec3 vDir;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
void main() {
  vec3 d = normalize(vDir);
  float y = d.y, t = pow(max(y, 0.0), 0.4);
  vec3 col = mix(uHorizon, uZenith, t);
  col = mix(col, uGround, smoothstep(0.0, -0.12, y));
  float mu = max(dot(d, uSunDir), 0.0);
  col += uGlow * pow(mu, 8.0) * uHalo * (1.0 - 0.6 * t);
  col += uGlow * pow(mu, 200.0) * 0.8 * uDisc;
  col = mix(col, uSun * 6.0, smoothstep(0.99955, 0.99975, mu) * uDisc);
  if (y > 0.0) {
    vec2 p = d.xz / (y + 0.12) * 1.6 + uTime * vec2(0.006, 0.0025);
    float n = fbm(p), c = smoothstep(1.0 - uClouds, 1.0 - uClouds + 0.32, n) * smoothstep(0.0, 0.18, y);
    float edge = fbm(p + uSunDir.xz * 0.06) - n;   // lit on the side toward the sun
    vec3 cc = mix(uCloudShade, uCloudLit, clamp(0.55 + edge * 6.0 + 0.25 * pow(mu, 3.0), 0.0, 1.0)) + uGlow * pow(mu, 6.0) * uHalo * 0.6;
    col = mix(col, cc, c * 0.92);
    vec3 q = floor(d * 380.0);
    float s = fract(sin(dot(q, vec3(127.1, 311.7, 74.7))) * 43758.5453), b = fract(s * 97.31);
    col += vec3(0.85, 0.9, 1.0) * step(0.9982, s) * (0.35 + 0.65 * b) * uStars * smoothstep(0.02, 0.2, y) * (1.0 - c);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function SkyDome({ look }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: Object.fromEntries(['uZenith', 'uHorizon', 'uGround', 'uGlow', 'uCloudLit', 'uCloudShade', 'uSun', 'uSunDir'].map(k => [k, { value: new THREE.Vector3() }])
      .concat(['uHalo', 'uDisc', 'uClouds', 'uStars', 'uTime'].map(k => [k, { value: 0 }]))),
  }), []);
  const ref = useRef();
  useFrame(({ camera, clock }) => {
    const L = look.current, u = mat.uniforms; if (!L) return;
    ref.current.position.copy(camera.position);
    for (const [k, v] of [['uZenith', L.zenith], ['uHorizon', L.horizon], ['uGround', L.ground], ['uGlow', L.glow], ['uCloudLit', L.cloudLit], ['uCloudShade', L.cloudShade], ['uSun', L.sun], ['uSunDir', L.sunDir]]) u[k].value.set(v[0], v[1], v[2]);
    u.uHalo.value = L.halo; u.uDisc.value = L.disc; u.uClouds.value = L.clouds; u.uStars.value = L.stars; u.uTime.value = clock.elapsedTime;
  });
  return <mesh ref={ref} material={mat} renderOrder={-1000} frustumCulled={false}><sphereGeometry args={[3000, 48, 24]} /></mesh>;
}

const fwd = new THREE.Vector3();
export default function DayNightSky({ sun }) {
  const [, force] = useState(0), acc = useRef(0), look = useRef(null), fog = useRef();
  useFrame(({ camera }, dt) => {
    tickClock(Math.min(dt, 0.25));
    const L = look.current = skyLook(clockHour());
    setGlowFar(L.night > 0.02);   // lamps and lit windows are kept far off only once it gets dark (worlds/sizeCull.js)
    setShadowSun(sun?.current);   // its shadow pass skips casters whose shadow can't be in view (worlds/sizeCull.js)
    // after dark, or with shadows off (Settings, or the governor on a slow machine), the sun's shadow is switched off by strength and its
    // pass skipped, not by castShadow: that changes every material's shader, and rebuilding them all froze the game for 5-20 s
    // (game/shaderWarmup.js)
    const sh = sun?.current?.shadow, lit = L.day > 0.08 && shadowMode() !== 'off'; if (sh) { sh.intensity = lit ? 1 : 0; sh.autoUpdate = lit; }
    if (fog.current) {   // the fog takes the sky's colour at the horizon straight ahead
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
      const c = skyAt(L, [fwd.x, 0, fwd.z]); fog.current.color.setRGB(c[0], c[1], c[2]);
      fog.current.near = 300 - 260 * L.night; fog.current.far = 4300 - 3700 * L.night;
    }
    acc.current += dt;
    if (acc.current > 0.15) { acc.current = 0; force(n => n + 1); }   // re-render a few times a second, not every frame
  });
  const sm = shadowMode(), reach = sm === 'low' ? 18 : 36;   // low: shadows only close to you, far fewer things drawn twice
  const L = look.current || skyLook(clockHour()), pos = sunPosition(clockHour()), col = c => new THREE.Color().setRGB(c[0], c[1], c[2]);
  return <>
    <SkyDome look={look} />
    <fog ref={fog} attach="fog" args={['#c6d3de', 300, 4300]} />
    <ambientLight intensity={L.ambient} />
    <hemisphereLight color={col(L.hemiSky)} groundColor={col(L.hemiGround)} intensity={L.hemi} />
    <directionalLight ref={sun} position={pos} color={col(L.sun)} intensity={L.sunIntensity} castShadow shadow-mapSize={REAL ? [1024, 1024] : [2048, 2048]}
      shadow-camera-left={-reach} shadow-camera-right={reach} shadow-camera-top={reach} shadow-camera-bottom={-reach} shadow-camera-near={1} shadow-camera-far={120} shadow-normalBias={0.025} />
  </>;
}
