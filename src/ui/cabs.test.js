import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WIDE, dots } from './cabs.js';

const read = (f) => readFileSync(new URL(`../../public/${f}`, import.meta.url), 'utf8');
const PLACES = { syntagma: [73, 40], piraeus: [-8300, 3700], glyfada: [1700, 12300], voula: [3700, 14800] };

test('without the southern suburbs the small map is as it always was, and a cab down there stands at its border', () => {
  assert.deepEqual(dots([PLACES.syntagma]), [{ x: ((73 + 5200) / 11100) * 100, y: ((40 + 7200) / 11100) * 100, n: 1 }]);
  assert.deepEqual(dots([PLACES.piraeus, PLACES.voula]).map((d) => [d.x === 1, d.y === 99]), [[true, false], [false, true]]);
});

test('with them every street is on it, and every cab where it is', () => {
  const at = Object.values(PLACES), seen = dots(at, true);
  assert.equal(seen.length, at.length);
  for (const [i, { x, y }] of seen.entries()) {
    assert.ok(Math.abs(WIDE.x + (x / 100) * WIDE.size - at[i][0]) < 1 && Math.abs(WIDE.z + (y / 100) * WIDE.size - at[i][1]) < 1);
  }
  for (const f of ['map', 'south']) for (const e of JSON.parse(read(`${f}/graph.json`)).edges) for (let k = 0; k < e[9].length; k += 2) {
    const x = e[9][k] / 10 - WIDE.x, z = e[9][k + 1] / 10 - WIDE.z;
    assert.ok(Math.min(x, z) >= WIDE.size * 0.005 && Math.max(x, z) <= WIDE.size * 0.995, `${x} ${z}`);
  }
});

test('both pictures are light, and the style sheets have both', () => {
  for (const name of ['athens', 'south']) {
    assert.ok(read(`icons/${name}.svg`).length < 32_000);
    for (const css of ['./style.css', '../../app/admin/admin.css']) assert.match(readFileSync(new URL(css, import.meta.url), 'utf8'), new RegExp(`icons/${name}\\.svg`));
  }
});
