// World plan E2, signs of life (PROPOSAL, Nov 30): birds. Pure: where each bird is at time t, near the player. Flocks of small dark
// birds (blackbirds) wheel low over the farmland, and turkey vultures circle high over anything. Each flock and vulture belongs to a
// fixed patch of ground (a grid cell), so they don't follow you: drive away and they stay behind, come back and they are still there.

export const FLOCK_CELL = 520, VULTURE_CELL = 1400;
const hash = (a, b, k) => { const s = Math.sin(a * 127.1 + b * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

/** the flocks round (px, pz): cells within one of yours, about half of them with a flock. farm(x, z): is this farmland */
export function flocksNear(px, pz, t, farm = () => true) {
  const ci = Math.floor(px / FLOCK_CELL), cj = Math.floor(pz / FLOCK_CELL), out = [];
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    if (hash(i, j, 1) > 0.5) continue;
    const hx = (i + 0.2 + hash(i, j, 2) * 0.6) * FLOCK_CELL, hz = (j + 0.2 + hash(i, j, 3) * 0.6) * FLOCK_CELL;
    if (!farm(hx, hz)) continue;
    const k = hash(i, j, 4) * 50, x = hx + Math.sin(t * 0.045 + k) * 130, z = hz + Math.cos(t * 0.031 + k * 1.3) * 100;
    out.push({ id: i * 7919 + j, x, z, alt: 12 + 8 * Math.sin(t * 0.07 + k), n: 10 + Math.floor(hash(i, j, 5) * 12) });
  }
  return out;
}

/** one bird of a flock: { x, y (above the ground), z, heading, flap 0..1 }. The flock swirls round its moving centre */
export function flockBird(f, b, t) {
  const r = 5 + hash(f.id, b, 6) * 11, w = (0.35 + hash(f.id, b, 7) * 0.35) * (b % 3 ? 1 : -1), a0 = hash(f.id, b, 8) * Math.PI * 2;
  const a = a0 + t * w, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r * 0.7;
  const heading = Math.atan2(-Math.sin(a) * w, Math.cos(a) * w * 0.7);   // along its circle (x, z velocity)
  return { x, y: f.alt + Math.sin(t * 0.9 + b) * 2.5, z, heading, flap: (t * 5.5 + hash(f.id, b, 9)) % 1 };
}

/** the vultures round (px, pz): two circling over most cells, high, slow, hardly ever flapping */
export function vulturesNear(px, pz, t) {
  const ci = Math.floor(px / VULTURE_CELL), cj = Math.floor(pz / VULTURE_CELL), out = [];
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
    if (hash(i, j, 11) > 0.6) continue;
    const cx = (i + 0.5) * VULTURE_CELL, cz = (j + 0.5) * VULTURE_CELL;
    for (let b = 0; b < 2; b++) {
      const r = 45 + hash(i + b, j, 12) * 30, w = 0.12 + hash(i, j + b, 13) * 0.05, a = hash(i, j, 14 + b) * 6.28 + t * w;
      out.push({ x: cx + Math.cos(a) * r, y: 80 + b * 18 + Math.sin(t * 0.05 + b) * 6, z: cz + Math.sin(a) * r, heading: Math.atan2(-Math.sin(a), Math.cos(a)), flap: 0 });
    }
  }
  return out;
}
