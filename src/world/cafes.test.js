// Out of which cafés somebody brings a coffee.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cafes } from './cafes.js';
import { ROOM } from './rooms.js';

/** A shop on a wall that runs along x and looks to +z. */
const shop = (word, more = {}) => ({ room: ROOM.cafe, lit: true, word, u0: 0, u1: 5, n: [0, 1], dice: () => 0.2, at: (u, out) => [100 + u, 50 + out], ...more });

test('every café that is open has a door at one end of its front, in the wall', () => {
  assert.deepEqual(cafes([shop('ΚΑΦΕ')]), [[100.6, 50, 0, 1]]);
  assert.deepEqual(cafes([shop('CAFE', { dice: () => 0.9 })]), [[104.4, 50, 0, 1]]);
  assert.equal(cafes([shop('ΚΑΦΕ'), shop('ΚΑΦΕΚΟΠΤΕΙΟ')]).length, 2);
  for (const name of ['Το Ποδήλατο', 'Coffee Lab', 'Cafe Bar 67', 'Μπαρμπα-Γιάννης Καφέ', 'Barcelona']) assert.equal(cafes([shop('', { name })]).length, 1, name);
});
test('not one that is shut, no bars, and no other shops', () => {
  for (const more of [{ lit: false }, { room: ROOM.bakery }, { room: ROOM.grill }, { u1: 1.5 }]) assert.equal(cafes([shop('ΚΑΦΕ', more)]).length, 0, JSON.stringify(more));
  for (const name of ['Μπαρ', 'The Bar', 'Six d.o.g.s Cocktails', 'Irish Pub', 'Wine o’clock']) assert.equal(cafes([shop('', { name })]).length, 0, name);
});
