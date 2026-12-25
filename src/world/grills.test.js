// Which grills have a spit on the pavement.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hatches, spits } from './grills.js';
import { ROOM } from './rooms.js';

/** A shop on a wall that runs along x and looks to +z, from x0 on. */
const shop = (x0, word, more = {}) => ({ room: ROOM.grill, lit: true, W: { busy: 0.5 }, word, u0: 0, u1: 5, from: 2, to: 4, n: [0, 1], dice: () => 0.2, at: (u, out) => [x0 + u, out], ...more });
const flat = () => 0, at = (list) => list.map((q) => +q.x.toFixed(2));

test('only grills with a spit, that are wide enough and on a street with people', () => {
  assert.deepEqual(at(spits([shop(0, 'ΣΟΥΒΛΑΚΙΑ')], flat)), [4.15]);
  for (const word of ['ΨΗΤΟΠΩΛΕΙΟ', 'Σουβλάκια', 'ΓΥΡΟΣ', 'Ο Γύρος του κόσμου', 'Καλαμάκι Bar', 'Souvlaki Story']) assert.equal(spits([shop(0, word)], flat).length, 1, word);
  for (const word of ['BURGER', 'ΠΙΤΣΑ', 'ΑΡΓΥΡΟΠΟΥΛΟΣ']) assert.equal(spits([shop(0, word)], flat).length, 0, word);
  for (const more of [{ room: ROOM.bakery }, { W: { busy: 0 } }, { u1: 2 }]) assert.equal(spits([shop(0, 'ΣΟΥΒΛΑΚΙΑ', more)], flat).length, 0, JSON.stringify(more));
});
test('every shop that says so has a door, at the other end than the spit, however quiet the street', () => {
  assert.deepEqual(hatches([shop(0, 'ΣΟΥΒΛΑΚΙΑ'), shop(10, 'ΟΒΕΛΙΣΤΗΡΙΟ', { W: { busy: 0 }, dice: () => 0.9 }), shop(20, '', { name: 'Η πίτα του παππού' }), shop(30, 'ΠΙΤΣΑ'), shop(40, 'ΦΟΥΡΝΟΣ', { room: ROOM.bakery }), { W: {}, k: 1, let: true }]), [[0.6, 0, 0, 1], [14.4, 0, 0, 1], [20.6, 0, 0, 1]]);
});
test('at the end of the shop, in front of its wall, and the bay behind it is known', () => {
  const [a] = spits([shop(0, 'ΣΟΥΒΛΑΚΙΑ')], flat), [b] = spits([shop(0, 'ΣΟΥΒΛΑΚΙΑ', { dice: () => 0.9 })], flat);
  assert.deepEqual([a.k, b.k, +b.x.toFixed(2), a.z > 0.2 && a.z < 0.6, a.n], [3, 2, 0.85, true, [0, 1]]);
});
test('never on a steep pavement, not two side by side, three at most, and the real ones first', () => {
  assert.equal(spits([shop(0, 'ΣΟΥΒΛΑΚΙΑ')], (x) => x * 0.2).length, 0);
  const row = [0, 30, 60, 90, 120, 200, 300, 400].map((x) => shop(x, 'ΣΟΥΒΛΑΚΙΑ'));
  row[1].name = 'Σουβλάκια η Μαρία';
  const got = at(spits(row, flat));
  assert.equal(got.length, 3);
  assert.equal(got[0], 34.15);
  for (const a of got) for (const b of got) assert.ok(a === b || Math.abs(a - b) >= 80);
});
