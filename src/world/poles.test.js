import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { packed, rows, standing, NEXT, REACH } from '../../tools/poles.mjs';
import { everything } from '../../tools/dividers.mjs';
import { onStreet } from '../game/decks.js';
import { poles, polesIn, read, ready } from './poles.js';
import { columns, waiting, waits } from './unfinished.js';

const file = fs.readFileSync(new URL('../../public/south/poles.bin', import.meta.url)), buf = file.buffer.slice(file.byteOffset, file.byteOffset + file.length), nav = everything(), all = [...read(buf).values()].flat();

test('the poles belong to the map as it is: if not, run tools/poles.mjs again', () => {
  assert.deepEqual([...new Int16Array(buf)], rows(nav, standing()).flatMap(packed));
  assert.ok(all.length > 9000 && all.length < 20000);
});

test('they stand at the kerb, look at their street, and no cable is too long', () => {
  let away = 0; // on a hairpin bend one may
  for (const { x, z, r, next } of all.filter((_, k) => k % 7 === 0)) {
    const near = [...nav.hash.query(x - 12, z - 12, x + 12, z + 12)].filter(({ e }) => e.cls <= 6).map(({ e }) => [onStreet(e, x, z)[0] - e.hw, e]).sort((a, b) => a[0] - b[0])[0];
    assert.ok(near[0] > 0.15 && near[0] < 0.6, `${x} ${z}: ${near[0]} m from the asphalt`);
    if (onStreet(near[1], x + r[0], z + r[1])[0] > near[0] + near[1].hw - 0.4) away++;
    if (next) { const l = Math.hypot(next[0] - x, next[1] - z); assert.ok(l > NEXT && l <= REACH + 0.2, `${l} m`); }
  }
  assert.ok(away < 6, `${away} look away`);
});

test('cables hang clear of lorries, go to a few houses, and a piece without its list has none', async () => {
  const P = { quad() {}, box: () => P.n++, thin: () => P.n++, n: 0 }, flat = () => 0;
  await ready(async () => { throw new Error('gone'); });
  assert.equal(polesIn(0, 0).length, 0);
  const again = await import('./poles.js?again');
  await again.ready(async (path, as, of) => (assert.equal(path, 'south/poles.bin'), of(Int16Array.from([1, 1, 3, 90, 90, 330, 0, 330, 0]).buffer)));
  assert.deepEqual(again.polesIn(0, 0).map((p) => [p.x, p.z, p.next]), [[10, 10, [43, 10]], [43, 10, [76, 10]], [76, 10, undefined]]);
  const house = { style: 1, seed: 3, y: 0, top: 4, rings: [[[14, 13, 1], [6, 13, 1], [6, 22, 0], [14, 22, 0]]] }, W = again.poles(P, [house, { ...house, seed: 4 }, { ...house, seed: 5, style: 6 }], 0, 0, flat, true);
  assert.equal(W.length % 6, 0);
  assert.ok(W.every(Number.isFinite) && W.every((v, k) => k % 3 !== 1 || v > 3.5));
  for (let k = 0; k < W.length; k += 6) if (W[k] > 15) assert.ok(W[k + 1] > 5.3, 'over the street');
  assert.ok(P.n === 15, 'a pole and four insulators each');
});

test('on roofs that wait the columns stand within the walls, seldom in the centre, and phones have few', () => {
  const b = (seed, more) => ({ style: 0, levels: 2, area: 90, seed, top: 6, y: 0, up: [], rings: [[[0, 0, 1], [9, 0, 2], [9, 10, 0], [0, 10, 0]]], ...more }), share = (...a) => Array.from({ length: 2000 }, (_, k) => waits(b(k), ...a)).filter(Boolean).length / 2000;
  assert.ok(share(-7000, false) > 0.3 && share(-7000, false) < 0.4 && share(0, true) < 0.09);
  for (const no of [{ style: 1 }, { levels: 5 }, { area: 900 }, { up: [1] }, { kept: true }]) assert.ok(!waits(b(1, no), -7000, false));
  const count = (fine) => { let n = 0; waiting({ quad: () => n++, box: () => (n += 5), thin: () => (n += 3) }, b(1), fine); return n; };
  assert.ok(count(true) > 60 && count(false) < count(true) / 2.5, `${count(false)} of ${count(true)}`);
  for (const fine of [true, false]) for (const [x, z] of columns(b(1), fine)) assert.ok(x > 0.2 && x < 8.8 && z > 0.2 && z < 9.8);
});
