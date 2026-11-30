import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBorder, SEA_Y } from './border.js';

// a 4x3 toy map, 10 m cells: west column is sea (bit0), one Salton Sea cell (bit1)
const meta = { nx: 4, nz: 3, cell: 10, x0: -20, z0: -10, lakeLevel: -8.9 };
const H = Float32Array.from([-5, 3, 10, 50, -5, 3, -12, 50, -5, 3, 10, 50]);
const M = Uint8Array.from([1, 0, 0, 0, 1, 0, 2, 0, 1, 0, 0, 0]);
const B = makeBorder(meta, H, M);

test('height is bilinear between cells and open sea outside the box', () => {
  assert.equal(B.heightAt(-20, -10), -5);
  assert.equal(B.heightAt(-15, -10), (-5 + 3) / 2);
  assert.ok(B.heightAt(500, 500) < -20);
});
test('water: ocean at sea level, Salton Sea at its own level, none on land', () => {
  assert.equal(B.waterAt(-20, 0), SEA_Y);
  assert.equal(B.waterAt(0, 0), meta.lakeLevel);
  assert.equal(B.waterAt(10, 0), null);
  assert.equal(B.surfaceAt(-20, 0).key, 'water');
});
test('shore sand fades inland and leaves high ground unchanged', () => {
  assert.ok(B.shoreAt(-10, -10) > B.shoreAt(0, -10));
  assert.equal(B.shoreAt(10, -10), 0);
});

test('the Salton Sea shore is a smooth line, not the data cells\' staircase; stray lake specks stay as they were', () => {
  // 40 x 40 cells of 20 m, land 1.2 m above the lake; the lake is a diagonal staircase (i + j < 30) plus one stray cell
  const n = 40, lakeLevel = -8.88, H = new Float32Array(n * n).fill(lakeLevel + 1.2), M = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (i + j < 30) { M[j * n + i] = 2; H[j * n + i] = lakeLevel; }
  M[37 * n + 37] = 2;
  const B = makeBorder({ nx: n, nz: n, cell: 20, x0: 0, z0: 0, lakeLevel }, H, M);
  // the waterline across many rows (fine steps between data rows): its distance from the diagonal barely changes (the old
  // staircase, only the lake cells sunk, wobbles 1.3 m here)
  const offs = [];
  for (let z = 200; z <= 400; z += 2) {
    let x = 0; while (B.heightAt(x, z) < lakeLevel && x < 780) x += 0.25;
    offs.push((x + z) / Math.SQRT2);
  }
  const mean = offs.reduce((a, b) => a + b, 0) / offs.length, wobble = Math.max(...offs.map(o => Math.abs(o - mean)));
  assert.ok(wobble < 0.5, `shoreline wobbles ${wobble.toFixed(2)} m`);
  assert.ok(Math.abs(B.lakeAt(mean / Math.SQRT2 + 0.5, mean / Math.SQRT2 - 0.5) - 0.5) < 0.12);
  assert.equal(B.waterAt(100, 100), lakeLevel); assert.equal(B.waterAt(700, 700), null);
  assert.ok(B.heightAt(100, 100) < lakeLevel - 1.4);
  assert.ok(Math.abs(B.heightAt(740, 740) - (lakeLevel - 1.5)) < 1e-4); assert.equal(B.waterAt(740, 740), lakeLevel);   // the speck: sunk, as before
  assert.ok(Math.abs(B.heightAt(700, 740) - (lakeLevel + 1.2)) < 1e-4);
});
