// Flats down to the ground on quiet streets, and the lamps on their balconies.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { homely, lived } from './houses.js';
import { EXARCHIA, HOMELY, KOLONAKI, PLAKA, PORT, RIVIERA } from './quarters.js';
import { bayOf } from './signs.js';

const glsl = fs.readFileSync(new URL('./materials.js', import.meta.url), 'utf8');
const house = (seed, more = {}, busy = 0) => ({ seed, style: 0, levels: 5, area: 200, q: 0, shops: [], rings: [[[0, 0, 1, busy], [12, 0, 0, 0], [12, 9, 0, 0], [0, 9, 0, 0]]], ...more });
const share = (of) => { let n = 0; for (let seed = 0; seed < 2000; seed++) n += of(seed); return n / 2000; };

test('nine in ten blocks on quiet streets have flats at street level, in the south and in the centre', () => {
  for (const south of [true, false]) {
    const all = share((s) => homely(house(s), south));
    assert.ok(all > 0.87 && all < 0.93, `${all}`);
    for (const [name, b] of [['a busy street', (s) => house(s, {}, 2)], ['the port', (s) => house(s, { q: PORT })], ['Εξάρχεια', (s) => house(s, { q: EXARCHIA })], ['Πλάκα', (s) => house(s, { q: PLAKA })],
      ['an old house', (s) => house(s, { style: 1 })], ['a single floor', (s) => house(s, { levels: 1 })], ['a shop on the map', (s) => house(s, { shops: [[6, 0.1]] })]])
      assert.equal(share((s) => homely(b(s), south)), 0, name);
  }
  assert.ok(share((s) => homely(house(s, { q: RIVIERA }), true)) > 0.87);
  assert.ok(share((s) => homely(house(s, { q: KOLONAKI }), false)) > 0.87);
});

test('where a street has a little more going on, the centre mixes flats and shops, and the south keeps its shops', () => {
  assert.equal(share((s) => homely(house(s, {}, 1), true)), 0);
  const without = share((s) => homely(house(s, {}, 1), false)), beside = share((s) => homely(house(s, { shops: [[30, -8]] }, 1), false));
  assert.ok(without > 0.82 && without < 0.88, `${without}`);
  assert.ok(beside > 0.5 && beside < 0.6, `${beside}`);
});

test('they have no shops, and still a front door', () => {
  for (let seed = 0; seed < 300; seed++) {
    const bays = Array.from({ length: 6 }, (_, k) => bayOf(house(seed, { homely: true }), { n: 6, door: 3 }, k, true));
    assert.deepEqual(bays, ['', '', 'd', '', '', '']);
  }
  // the wall shader is told by the number of the door, which has to fit into a byte with it
  assert.ok(HOMELY > 60 && HOMELY * 2 <= 256);
  assert.match(glsl, /float front = mod\(vBal\.w, \$\{HOMELY\}\.\);/);
  assert.ok(glsl.indexOf('if (style == 0 && vBal.w > ${HOMELY - 0.5})') < glsl.indexOf('if (bld < .76) return cell < F.x'), 'before any shop is drawn');
});

test('some balconies have a lamp, strong machines only, and every lamp knows when people go to bed', () => {
  const lamps = (fine) => {
    const out = [];
    for (let seed = 0; seed < 200; seed++) {
      const P = { quad: (a, b, c, d, n, layer) => { const o = { part: () => o, glow: (v) => (layer === 14 && out.push(v), o) }; return o; }, box: () => {} };
      lived(P, { b: { ...house(seed), fh: 3, floors: 5 }, i: 0, bay: 3, at: (u, o, y) => [u, y, o], N3: [0, 0, 1], R3: [1, 0, 0], D: 1.25, awnings: true, awnLayer: 4, awnCol: 0, fine, u0: 0.1, u1: 11.9, last: 4 }, 2, 7, [[0, 2], [2, 4]]);
    }
    return out;
  };
  assert.equal(lamps(false).length, 0);
  const on = lamps(true), at = (awake) => on.filter((v) => v < awake).length / on.length;
  assert.ok(on.length / 2 > 80 && on.length / 2 < 160, `${on.length / 2} of 400`);
  assert.ok(at(0.6) === 1 && at(0.36) < 0.75 && at(0.08) < 0.25, `${at(0.36)}, ${at(0.08)}`);
});
