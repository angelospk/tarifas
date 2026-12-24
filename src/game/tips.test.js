import test from 'node:test';
import assert from 'node:assert/strict';
import { Tips, charge } from './tips.js';

const game = () => {
  const g = { said: [], notes: [], car: { v: 0 }, hud: { tip: (key, text) => g.said.push([key, text]) }, record: { note: (...n) => g.notes.push(n), use() {} } };
  return g;
};
test('without a pass the talk key says what it takes: with a passenger, once a shift and twice in all', () => {
  const g = Object.assign(game(), { used: 0, fares: { ride: null } }), talk = { plain: true, can: { passes: [{ cents: 120 }, { cents: 270 }] } };
  g.record.use = () => g.used++;
  let tips = new Tips(g, null);
  tips.unheard(talk);
  assert.equal(g.said.length, 0, 'nobody is there to hear them');
  g.fares.ride = {};
  tips.unheard({ plain: true, can: {} });
  assert.equal(g.said.length, 0, 'nothing is for sale');
  for (let n = 0; n < 5; n++) tips.unheard(talk);
  assert.deepEqual([g.said.length, g.used], [1, 7]);
  assert.match(g.said[0][1], /από 1,20\u00a0€/);
  for (const seen of [1, 2]) (tips = Object.assign(new Tips(g, null), { seen: { pass: seen } })).unheard(talk);
  assert.equal(g.said.length, 2);
  assert.equal(charge({ plain: false, can: talk.can }), null, 'whoever has one is told nothing');
});

const push = (tips, secs, gas = 1) => {
  let stuck;
  for (let t = 0; t < secs; t += 0.03) stuck = tips.blocked(0.03, gas);
  return stuck;
};

test('whoever pushes against a tree hears how to back out, once each time and three times in all', () => {
  const g = game(), tips = new Tips(g, null);
  assert.equal(push(tips, 1), false, 'not at once: anybody starts slowly');
  assert.equal(push(tips, 5), true);
  assert.deepEqual([g.said.length, g.said[0][0]], [1, 'S']);
  for (let n = 0; n < 4; n++) push(tips, 0.1, 0), push(tips, 2);
  assert.deepEqual([g.said.length, g.notes.length, g.notes.at(-1)[1].told], [3, 5, false]);
});
test('nobody hears it who moves, stands without gas, or goes backwards', () => {
  const g = game(), tips = new Tips(g, {});
  assert.equal(push(tips, 9, 0), false);
  g.car.v = 3;
  assert.equal(push(tips, 9), false);
  g.car.v = -3;
  assert.equal(push(tips, 9), false);
  g.car.v = 0.1;
  assert.equal(push(tips, 2), true);
  assert.deepEqual(g.said.map(([key]) => !!key), [false], 'with thumbs there is no key');
});
