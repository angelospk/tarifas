// The houses that OpenStreetMap does not have (tools/unmapped.mjs): only where most are missing, and never on a street.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Hash, pointInRing, ringArea, toLat, toLon } from '../../tools/geo.mjs';
import { unmapped } from '../../tools/unmapped.mjs';

const at = [-9000, 2000], rect = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]].map(([a, b]) => [at[0] + a, at[1] + b]);
const street = { cls: 4, name: 7, hw: 4.3, walk: 2.4, pts: [[-300, 0], [300, 0]].map(([x, z]) => [at[0] + x, at[1] + z]) };
/** found: rings that Microsoft has. mapped: those of the map. */
function run(found, mapped = [], more = {}) {
  const file = join(mkdtempSync(join(tmpdir(), 'houses-')), 'houses.json'), houses = new Hash(40), streets = new Hash(50);
  writeFileSync(file, JSON.stringify({ houses: found.map((r, i) => [`${(i + 1).toString(16).padStart(8, '0')}-a/0`, r.flatMap(([x, z]) => [toLon(x), toLat(z)])]) }));
  for (const r of mapped) houses.insert(...r[0], ...r[2], { rings: [r], area: Math.abs(ringArea(r)), cx: (r[0][0] + r[2][0]) / 2, cz: (r[0][1] + r[2][1]) / 2 });
  streets.insert(...street.pts[0], ...street.pts[1], { e: street, k: 1 });
  return unmapped(file, { houses, streets, ways: [], grounds: [], ours: () => true, ...more });
}
const row = (n, z = 8) => Array.from({ length: n }, (_, k) => rect(-100 + k * 13, z, 12, 14)); // houses side by side along the street
const both = [...row(14), ...row(14, -22)]; // and on the other side of it as well

test('a row of houses that the map lacks is there afterwards, with floors and a number', () => {
  const { houses } = run(both);
  assert.equal(houses.length, 28);
  for (const b of houses) assert.ok(b.levels >= 1 && b.height > 3 && Number.isInteger(b.seed) && b.seed < 32749 && ringArea(b.rings[0]) > 0 && Math.abs(b.area - 168) < 3, JSON.stringify(b));
});

test('a house gives way to the street and its pavements, and goes if too little is left of it', () => {
  const { houses, count } = run([...row(14, 3), ...row(14, -22), rect(90, -4, 12, 12)]);
  assert.equal(houses.length, 28);
  assert.equal(count['given way'], 1);
  for (const b of houses) for (const [, z] of b.rings[0]) assert.ok(Math.abs(z - at[1]) > street.hw + street.walk - 0.05, `${z - at[1]}`);
});

test('where the map has its houses nothing is added: there it is a shed or a lorry', () => {
  const { houses, count } = run([rect(-100, -30, 8, 8), rect(-60, -30, 8, 8)], row(14));
  assert.deepEqual([houses.length, count.scattered], [0, 2]);
});

test('no house twice, none on the grounds of a park, none far from a street', () => {
  const park = rect(-105, 0, 45, 40);
  assert.equal(run(both, both.slice(0, 3)).houses.length, 25);
  const { houses } = run(both, [], { grounds: [park] });
  assert.ok(houses.length === 25 && houses.every((b) => !pointInRing(b.cx, b.cz, park)), `${houses.length}`);
  assert.equal(run([...row(14, 80), ...row(14, 95)]).houses.length, 0);
});
