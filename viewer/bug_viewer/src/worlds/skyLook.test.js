import test from 'node:test';
import assert from 'node:assert/strict';
import { skyLook, skyAt } from './skyLook.js';
import { SUNRISE, SUNSET } from './clock.js';

const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
test('sky and light: blue overhead by day with a paler horizon, warm at sunrise and sunset, dark with stars at night', () => {
  const noon = skyLook(12.5), dawn = skyLook(SUNRISE + 0.3), dusk = skyLook(SUNSET - 0.3), night = skyLook(1);
  assert.ok(noon.zenith[2] > noon.zenith[0] * 2 && lum(noon.horizon) > lum(noon.zenith), 'a blue day sky, paler at the horizon');
  for (const L of [dawn, dusk]) assert.ok(L.horizon[0] > L.horizon[2] && L.halo > noon.halo && L.sunIntensity < noon.sunIntensity, 'a warm horizon, a big halo and a weaker sun when it is low');
  assert.ok(lum(night.zenith) < 0.01 && night.stars > 0.9 && noon.stars === 0 && night.disc === 0 && noon.disc === 1, 'stars and no sun at night; no stars by day');
  const flat = (x, z, k = Math.hypot(x, z)) => [x / k, 0, z / k];
  const toSun = skyAt(dusk, flat(dusk.sunDir[0], dusk.sunDir[2])), away = skyAt(dusk, flat(-dusk.sunDir[0], -dusk.sunDir[2]));
  assert.ok(toSun[0] - toSun[2] > away[0] - away[2] + 0.05, 'the haze toward a setting sun is warmer than away from it (the fog follows)');
  for (let h = 0; h < 24; h += 0.5) { const L = skyLook(h); for (const k of ['zenith', 'horizon', 'sun', 'hemiSky']) assert.ok(L[k].every(v => v >= 0 && v <= 1.0001), `${k} in range at ${h}`); }
});
