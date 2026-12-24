import test from 'node:test';
import assert from 'node:assert/strict';
import { SIDES, sideOf } from './bits.js';

const at = (degrees, was) => SIDES[sideOf((degrees * Math.PI) / 180, was && SIDES.indexOf(was))];

test('the word under the arrow says where it points, all the way round', () => {
  assert.deepEqual([0, 30, -30, 60, 120, 150, 180, -180, -150, -120, -60].map((d) => at(d)), ['μπροστά', 'μπροστά', 'μπροστά', 'δεξιά', 'δεξιά', 'πίσω', 'πίσω', 'πίσω', 'πίσω', 'αριστερά', 'αριστερά']);
});

test('at the edge between two sides the word stays, and a little further it changes', () => {
  assert.equal(at(47, 'μπροστά'), 'μπροστά');
  assert.equal(at(43, 'δεξιά'), 'δεξιά');
  assert.equal(at(55, 'μπροστά'), 'δεξιά');
  assert.equal(at(-133, 'πίσω'), 'πίσω');
  assert.equal(at(-125, 'πίσω'), 'αριστερά');
});
