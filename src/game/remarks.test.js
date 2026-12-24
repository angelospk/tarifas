import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REMARKS, remark, words } from './remarks.js';

const kind = (ride, not) => remark(ride, not, () => 0).replace(/\d$/, '');
test('what went wrong comes before what went well', () => {
  assert.equal(kind({ hits: 9, tour: true, stars: 1 }), 'wreck');
  assert.equal(kind({ hits: 3, stars: 3 }), 'crash');
  assert.equal(kind({ hits: 1, lost: 1, wet: true, stars: 4 }), 'lost');
  assert.equal(kind({ hits: 1, stars: 4.5 }), 'bump');
  assert.equal(kind({ stars: 5 }), 'clean');
  assert.equal(kind({ stars: 2, asks: 1 }), 'poor');
  assert.equal(kind({ stars: 3, asks: 1 }), 'plain');
});
test('nobody hears that there was no conversation when there was one, or that they found it alone when they had asked', () => {
  for (let i = 0; i < 200; i++) {
    assert.doesNotMatch(remark({ stars: 5, talked: true, asks: 1 }), /quiet|clean/);
    assert.doesNotMatch(remark({ stars: 5, arrow: true }), /clean/);
  }
});
test('the same one does not come twice in a row, if there is another', () => {
  assert.equal(remark({ hits: 4 }, ['crash0', 'crash1'], () => 0), 'crash2');
  assert.equal(remark({ stars: 3, asks: 1 }, ['plain0'], () => 0), 'plain0');
});
test('an id leads to its words, and anything else to none', () => {
  for (const [k, list] of Object.entries(REMARKS)) list.forEach((w, i) => assert.equal(words(k + i), w));
  for (const id of ['crash9', 'constructor0', 'toString1', '', 'crash']) assert.equal(words(id), '');
});
