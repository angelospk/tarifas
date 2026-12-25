// The voice of the GPS: once before a turn and once at it, never over anybody else, and dry when nobody listens to it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIECES, Voice } from './gps-voice.js';
import { ACTS } from '../game/way.js';

function cab(v = 12) {
  const said = [], sound = { mute: false, speaking: false, listening: false, aired: false, left: 0 }, fares = { hush: 0, queue: [], talk: { busy: false }, ride: null };
  const way = { shows: 'way', dest: {}, strays: 0, again: false, turn: null }, voice = new Voice({ sound, fares, car: { v } }, way);
  Object.assign(voice, { load() {}, cut() { said.push('cut'), (this.on = null), (this.end = this.t); }, play: (names) => (said.push(names.join(' ')), names.reduce((s, n) => s + PIECES[n][1], 0)) });
  const wait = (secs) => { for (let t = 0; t < secs; t += 0.05) voice.update(0.05); };
  /** Towards a turn so many metres ahead, until it is so near. */
  const near = (turn, from, to = 0) => { for (let at = from; at > to; at -= v * 0.05) (way.turn = { side: 1, x: 0, z: 0, ...turn, at }), voice.update(0.05); };
  return { said, sound, fares, way, voice, wait, near };
}

test('it has a piece for all there is to do, and the pieces do not run into each other', () => {
  for (const kind of Object.keys(ACTS)) for (const side of [1, -1]) assert.ok(PIECES[kind] || PIECES[`${kind}:${side > 0 ? 'r' : 'l'}`], kind);
  const all = Object.values(PIECES).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < all.length; i++) assert.ok(all[i][0] >= all[i - 1][0] + all[i - 1][1] + 0.1);
});
test('it speaks of a turn early and once more when it is there, sooner for a fast cab', () => {
  const at = (v, turn, from) => { const c = cab(v); c.near(turn, from); return c.said; };
  assert.deepEqual(at(12, { kind: 'turn' }, 600), ['100 turn:r', 'turn:r']);
  assert.deepEqual(at(14, { kind: 'keep', side: -1 }, 600), ['200 keep:l', 'keep:l']);
  assert.deepEqual(at(25, { kind: 'under' }, 900), ['300 under', 'under']);
  assert.deepEqual(at(12, { kind: 'sharp' }, 62), ['50 sharp:r'], 'one time is enough for a turn that comes at once');
  assert.deepEqual(at(12, { kind: 'turn' }, 34), ['turn:r']);
  const c = cab();
  c.near({ kind: 'turn' }, 150), c.near({ kind: 'slant', side: -1, x: 80 }, 60);
  assert.deepEqual(c.said, ['100 turn:r', 'turn:r', '50 slant:l']);
});
test('it does not talk over anybody', () => {
  for (const who of [(c) => (c.sound.speaking = true), (c) => (c.sound.listening = true), (c) => (c.sound.aired = true), (c) => (c.sound.mute = true), (c) => (c.sound.left = 2), (c) => (c.fares.hush = 1), (c) => (c.fares.queue = [1]), (c) => (c.fares.talk.busy = true), (c) => (c.fares.ride = { lead: 2 })]) {
    const c = cab();
    who(c), c.near({ kind: 'turn' }, 200);
    assert.deepEqual(c.said, [], `${who}`);
  }
  const c = cab();
  c.sound.speaking = true, c.near({ kind: 'turn' }, 200, 45), (c.sound.speaking = false), c.near({ kind: 'turn' }, 45);
  assert.deepEqual(c.said, ['50 turn:r'], 'it says how far it is by then');
});
test('it stops when somebody begins to speak', () => {
  const c = cab();
  c.near({ kind: 'turn' }, 110, 105);
  assert.deepEqual(c.said, ['100 turn:r']);
  c.voice.on = {}, (c.sound.speaking = true), c.wait(0.2);
  assert.deepEqual(c.said, ['100 turn:r', 'cut']);
});
test('one after the other, for those who go elsewhere', () => {
  const c = cab(), { way } = c;
  for (let i = 1; i < 6; i++) (way.shows = 'calc'), (way.again = true), (way.strays = i), c.wait(1), (way.shows = 'way'), (way.again = false), c.wait(3);
  assert.deepEqual(c.said, ['again:0', 'again:1', 'again:2', 'again:3', 'again:0']);
  way.dest = {}, (way.strays = 0), c.wait(1), (way.shows = 'calc'), (way.again = true), (way.strays = 1), c.wait(1);
  assert.equal(c.said.at(-1), 'again:0', 'another ride begins from the beginning');
});
test('switched off it takes leave once, stops in the middle of a word, and is silent', () => {
  const c = cab();
  c.voice.bye(), c.voice.bye(), assert.deepEqual(c.said, ['again:3']);
  c.wait(1);
  for (let at = 200; at > 0; at -= 0.6) (c.way.turn = { kind: 'turn', side: 1, x: 0, z: 0, at }), c.voice.update(0.05, false);
  assert.deepEqual(c.said, ['again:3']);
  c.voice.on = {}, c.voice.bye(), assert.deepEqual(c.said, ['again:3', 'cut']);
});
test('it asks for a U-turn once, and again after a while', () => {
  const c = cab();
  c.way.turn = { kind: 'back', side: -1 }, c.wait(20);
  assert.deepEqual(c.said, ['anywhere']);
  c.wait(10), assert.equal(c.said.length, 2);
});
test('it says that one is there once, with a word about parking the first time', (t) => {
  t.mock.method(Math, 'random', () => 0.9);
  const c = cab();
  c.way.shows = 'there', c.wait(8);
  assert.deepEqual(c.said, ['there parking']);
  c.way.dest = {}, (c.way.shows = 'way'), c.wait(1), (c.way.shows = 'there'), c.wait(8);
  assert.deepEqual(c.said, ['there parking', 'there']);
});
