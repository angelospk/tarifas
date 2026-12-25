// Dry grass and earth where the map knows of nothing: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EARTH, GRASS, segments, wild, within } from '../../tools/wild.mjs';

// a field of 600 m by 400 m between two streets, with a house in it, a pitch, and water in its south-east
const street = [[0, 0], [600, 0]], house = [200, 100, 220, 115], pitch = [[300, 100], [400, 100], [400, 160], [300, 160]], wet = (x, z) => x > 500 && z > 300;
const got = wild({ x0: 0, z0: 0, wide: 600, deep: 400 }, { lines: segments(street, 10), boxes: [house], rings: [pitch], wet });
const on = (kind, x, z) => got.some((p) => p.kind === kind && within(p.rings, x, z));

test('nothing grows on streets, in houses, in the water, or where the map says what is there', () => {
  for (const [x, z] of [[300, 5], [210, 107], [350, 130], [560, 350]]) assert.ok(!on(GRASS, x, z) && !on(EARTH, x, z), `${x}, ${z}`);
  for (const [x, z] of [[100, 50], [190, 107], [420, 130], [480, 380], [560, 250]]) assert.ok(on(GRASS, x, z), `${x}, ${z}`);
});
test('earth lies only within the grass, and there is less of it', () => {
  let earth = 0, grass = 0;
  for (let x = 1; x < 600; x += 7) for (let z = 1; z < 400; z += 7) {
    if (on(GRASS, x, z)) grass++;
    if (on(EARTH, x, z)) earth++, assert.ok(on(GRASS, x, z), `${x}, ${z}`);
  }
  assert.ok(earth > grass * 0.1 && earth < grass * 0.7, `${earth} of ${grass}`);
});
test('a yard is no field', () => {
  assert.equal(wild({ x0: 0, z0: 0, wide: 25, deep: 25 }, { lines: [], boxes: [], rings: [], wet: () => false }).length, 0);
});
