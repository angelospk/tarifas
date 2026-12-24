import test from 'node:test';
import assert from 'node:assert/strict';
import { ahead, gentle, turned } from './thumb.js';

test('a thumb on the knob, or above the wheel, starts straight ahead', () => {
  for (const x of [90, 119, 149]) assert.equal(turned(x, ahead(x, 119)), 0);
  for (const x of [20, 119, 250]) assert.equal(turned(x, ahead(x)), 0);
});
test('a press on an end of the wheel turns that way, and harder further out', () => {
  const at = (x) => turned(x, ahead(x, 119));
  assert.ok(at(200) > at(170) && at(170) > 0);
  assert.ok(at(38) < at(68) && at(68) < 0);
  assert.ok(Math.abs(at(151)) < 0.05, 'no jump at the rim of the knob');
});
test('from the knob, full lock is 90 pixels away on both sides', () => {
  assert.equal(turned(209, 119), 1);
  assert.equal(turned(29, 119), -1);
  assert.ok(turned(164, 119) === 0.5);
});
test('a thumb close to the left edge can still turn all the way', () => {
  assert.equal(turned(6, 60), -1);
  assert.ok(turned(0, 20) >= -0.5, 'but not at the slightest move');
});
test('gentle around the middle, all of it at the end', () => {
  assert.equal(gentle(1), 1);
  assert.equal(gentle(-1), -1);
  assert.ok(gentle(0.2) < 0.2 && gentle(-0.2) > -0.2);
});
