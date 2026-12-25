// What is kept of a ride for its clip, and which part of it is picked.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LONG, Tape, linesOf, seconds, trim } from './tape.js';

const voice = (duration) => ({ duration }), mic = (secs) => [new Int16Array(16000 * secs).fill(5000)];
const set = () => Object.assign(new Tape(), { on: true, road: [{ t: 0 }, { t: 1 }] });
/** One exchange: how long each of them speaks, and its marks. */
function talk(t, { asks, mine = 4, answer = 5, worth = 1, text = 'x' }) {
  if (asks) t.says(asks, 'id').push(voice(3));
  const take = t.heard(text, mic(mine));
  t.mark(worth);
  t.put({ who: 'p', text: 're ' + text, sound: answer ? [voice(answer)] : [], gap: 0, read: true });
  t.done(take);
}
const words = (t) => t.cut()?.lines.map((l) => l.text);

test('the best of a ride is the exchange with the best marks, with the question before it', () => {
  const t = set();
  talk(t, { asks: 'q1', text: 'a', worth: 0.3 });
  talk(t, { asks: 'q2', text: 'b', worth: 2.4 });
  talk(t, { asks: 'q3', text: 'c', worth: 1.9 });
  assert.deepEqual(words(t), ['q2', 'b', 're b']);
  assert.equal(t.cut().worth, 2.4);
});
test('neighbours come along while they are about the same thing, are fair, and fit', () => {
  const t = set();
  talk(t, { asks: 'q1', text: 'a', worth: 1 });
  talk(t, { text: 'b', worth: 2 });
  talk(t, { text: 'c', worth: 0.2 });
  assert.deepEqual(words(t), ['q1', 'a', 're a', 'b', 're b']);
  const long = set();
  talk(long, { asks: 'q1', text: 'a', worth: 1, mine: 9, answer: 9 });
  talk(long, { text: 'b', worth: 2, mine: 9, answer: 9 });
  assert.deepEqual(words(long), ['re a', 'b', 're b']); // what they had just said is where it begins
});
test('without room the question before it stays out', () => {
  const t = set();
  talk(t, { asks: 'q', text: 'a', worth: 2, mine: 14, answer: 14 });
  assert.deepEqual(words(t), ['a', 're a']);
  assert.ok(t.cut().lines.reduce((n, l) => n + seconds(l), 0) <= LONG);
});
test('no clip of a dull ride, of one with hatred in it, or of one where the answer could only be read', () => {
  const dull = set(), mean = set(), silent = set();
  talk(dull, { asks: 'q', worth: 1.4 });
  talk(mean, { asks: 'q', worth: 2.9 });
  mean.mark(0, true);
  talk(mean, { worth: 2.9 });
  talk(silent, { asks: 'q', worth: 2.9, answer: 0 });
  assert.deepEqual([dull.cut(), mean.cut(), silent.cut()], [null, null, null]);
});
test('whoever tries it out gets one of any talk', () => {
  const t = Object.assign(set(), { good: 0 });
  talk(t, { asks: 'q', text: 'a', worth: 0 });
  talk(t, { text: 'b', worth: 0 });
  assert.deepEqual(words(t), ['q', 'a', 're a', 'b', 're b']);
});
test('an answer that was broken off is not in it, and what follows does not count as its neighbour', () => {
  const t = set();
  talk(t, { asks: 'q', text: 'a', worth: 1 });
  t.heard('b', mic(3)), t.mark(3), t.stop();
  talk(t, { text: 'c', worth: 2 });
  assert.deepEqual(words(t), ['re a', 'c', 're c']);
});
test('directions are not part of the talk, a recorded word in the middle of an answer is', () => {
  const t = set();
  assert.equal(t.says('Δεξιά στη Σταδίου'), undefined);
  const take = t.heard('a', mic(3)), sound = t.says('Σοβαρά;');
  t.mark(2);
  t.done(take);
  assert.equal(t.cut(), null); // its recording has not arrived yet
  sound.push(voice(1));
  assert.deepEqual(words(t), ['a', 'Σοβαρά;']);
});
test('where no clip can be made nothing is kept', () => {
  const t = new Tape();
  assert.equal(t.says('q', 'id'), undefined);
  talk({ ...t, says: () => [], heard: t.heard.bind(t), mark: t.mark.bind(t), put: t.put.bind(t), done: t.done.bind(t) }, { worth: 3 });
  t.drive(0.1, { x: 0, z: 0, v: 9 }, () => [], 0, true);
  assert.deepEqual([t.takes.length, t.last, t.road.length], [0, null, 0]);
});
test('it holds no more than a minute and a half of sound, and the best of it stays', () => {
  const t = set();
  talk(t, { asks: 'q', text: 'best', worth: 3, mine: 8, answer: 8 });
  for (let i = 0; i < 12; i++) talk(t, { asks: 'q' + i, text: 'n' + i, worth: 0.5, mine: 8, answer: 8 });
  assert.ok(t.takes.length < 8);
  assert.deepEqual(words(t), ['q', 'best', 're best']);
});
test('the silence around what the driver said goes', () => {
  const pcm = new Int16Array(16000 * 4);
  pcm.fill(3000, 16000, 32000);
  assert.ok(Math.abs(trim([pcm.subarray(0, 20000), pcm.subarray(20000)]).length / 16000 - 1.34) < 0.05);
  assert.equal(trim([new Int16Array(16000)]).length, 0);
});
test('of the road the last half minute stays, and of a cab that stands only the moment it stops', () => {
  const t = set();
  t.road = [];
  const car = { x: 0, z: 0, h: 0, v: 10 }, other = { x: 700, z: 0, h: 0, v: 5, deck: 6 }, far = { x: 900, z: 0, h: 0, v: 5 };
  for (let i = 0; i < 60 * 60; i++) (car.x += 10 / 60), t.drive(1 / 60, car, () => [other, far], i, true);
  assert.ok(t.road.at(-1).t - t.road[0].t > 34 && t.road.length < 480);
  const { cars, moves, deck } = t.road.at(-1);
  assert.deepEqual([cars.length, moves[6], deck], [1, 6, 0]); // only the near one, up on its bridge
  const before = t.road.length;
  car.v = 0;
  for (let i = 0; i < 20 * 60; i++) t.drive(1 / 60, car, () => [], i, true);
  assert.ok(t.road.length - before <= 15);
});
test('the way on the map is kept from the first metre, a place every few metres, and never too many', () => {
  const t = new Tape();
  for (let i = 0; i <= 1000; i++) t.trace({ x: i, z: 0 });
  assert.deepEqual([t.way.length, t.way[0], t.way[1]], [126, [0, 0], [8, 0]]);
  for (let i = 1000; i < 40000; i++) t.trace({ x: i, z: 0 });
  assert.ok(t.way.length <= 2001 && t.way[0][0] === 0 && t.way.at(-1)[0] > 39900);
  t.clear();
  assert.equal(t.way.length, 0);
});

/** So many seconds of road, at 30 pictures a second. */
const go = (t, secs, v, cars = []) => {
  for (let i = 0; i < secs * 30; i++) t.drive(1 / 30, { x: t.at * v, z: 0, h: 0, v }, () => cars, i, false);
};
const line = (text) => ({ who: 'p', text, sound: [], gap: 0.1, secs: 2 });
test('without a talk the hardest crash stays, with the seconds around it, and hardly anything else', () => {
  const t = new Tape(), way = Array.from({ length: 40 }, (_, i) => [i * 8, 0]);
  Object.assign(t, { on: true, short: true, way });
  go(t, 60, 12), t.moment(0.4, { worth: 2.05, force: 5, line: line('ένα') });
  go(t, 20, 9), t.moment(0.4, { worth: 2.12, force: 12, line: line('δύο') });
  go(t, 20, 9), t.moment(0.4, { worth: 2.04, force: 4, line: line('τρία') });
  go(t, 30, 16);
  const { peak, road } = t.quick(line('αντίο'));
  assert.deepEqual([peak.line.text, peak.force], ['δύο', 12]);
  assert.ok(Math.abs(peak.at - 79.6) < 0.1 && peak.at - road[0].t > 2.8 && road.at(-1).t - peak.at > 4.8);
  assert.ok(road.length < 90 && t.road.length < 60);
  assert.ok(road.every((p, i) => !i || p.t > road[i - 1].t));
});
test('a ride in which nothing happened shows where it went fastest, and the goodbye', () => {
  const t = Object.assign(new Tape(), { on: true, short: true });
  go(t, 10, 9), go(t, 3, 15), go(t, 30, 10), t.moment(0.4, { worth: 2.02, force: 2, line: line('γρατσουνιά') });
  const { peak } = t.quick(line('αντίο'));
  assert.deepEqual([peak.line.text, peak.force], ['αντίο', undefined]);
  assert.ok(peak.at > 9.9 && peak.at < 10.3);
  const slow = Object.assign(new Tape(), { on: true, short: true });
  go(slow, 30, 6);
  assert.equal(slow.quick(line('αντίο')), null);
});
test('nothing of it for the other half, or after what nobody should send around', () => {
  const other = Object.assign(new Tape(), { on: true }), mean = Object.assign(new Tape(), { on: true, short: true });
  for (const t of [other, mean]) go(t, 20, 12);
  mean.mark(0, true);
  assert.deepEqual([other.quick(line('α')), other.road.length, mean.quick(line('α'))], [null, 0, null]);
});
test('a phone without memory for the street keeps the way, for a film of the map', () => {
  const t = Object.assign(new Tape(), { flat: true, short: true });
  go(t, 20, 12, [{ x: 0, z: 0 }]);
  assert.equal(t.quick(), null); // too short a way
  for (let i = 0; i < 40; i++) t.trace({ x: i * 9, z: 0 });
  const clip = t.quick();
  assert.deepEqual([clip.flat, clip.way.length, clip.road.at(-1).cars.length, t.peak], [true, 40, 0, null]);
});
