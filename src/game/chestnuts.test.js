// The chestnuts once they are in the cab: who asks for one, what a yes and a no do, and what happens to the bad one.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.location = new URL('http://localhost/?q=light');
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const kept = {};
globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v), removeItem: (k) => void delete kept[k] };
const { Bought, bought, PIECES } = await import('./bought.js'), { ANSWERS, ASK, LINES, REPLY, SAY, Treat } = await import('./chestnuts.js'), { Fares } = await import('./fares.js'), { Answers } = await import('./answers.js');

/** luck: what Math.random says, one after the other, and 0.5 from then on. */
function ride(luck = [], more = {}) {
  const said = [], notes = [], f = Object.create(Fares.prototype), real = Math.random;
  Object.assign(f, {
    state: 'ride', hush: -9, queue: [], asking: null, refusal: { step: null }, talk: { busy: false, note() {} }, workshop: { waits: () => false }, say(el, en, who) { said.push(who === 'me' ? '> ' + el : el), (this.hush = 1); },
    ride: { t: 0, p: {}, mood: 0, ...more }, g: { record: { note: (...n) => n[0] !== 'reply' && notes.push(n) }, hud: { choices: (l) => (f.shown = l), runs() {} }, sound: { left: 0 } },
  });
  Object.defineProperty(f, 'turning', { value: false });
  f.answers = new Answers(f), f.treat = new Treat(f);
  const go = (secs, d = 2000) => {
    Math.random = () => luck.shift() ?? 0.5;
    for (let i = 0; i < secs * 10; i++) (f.ride.t += 0.1), f.converse(0.1), f.treat.update(f.ride, d);
    Math.random = real;
  };
  return { f, said, notes, go };
}
const full = () => (bought.clear(), bought.add('nuts'));

test('a passenger asks once, and a yes makes them glad and the cone emptier', () => {
  full();
  const r = ride();
  r.go(15), assert.deepEqual(r.said, []);
  r.go(4), assert.deepEqual([r.said, r.f.shown.length], [[ASK[0]], 2]);
  r.f.answers.give(0, 'key'), r.go(5);
  assert.deepEqual([r.said.slice(1), bought.nuts, r.f.ride.mood, r.notes], [['> ' + ANSWERS.yes[0], REPLY.yes[0]], PIECES - 1, 1, [['chestnut', { yes: true, left: PIECES - 1 }]]]);
  r.go(60), assert.equal(r.said.length, 3);
});
test('a no costs nothing, not even the tip', () => {
  full();
  const r = ride();
  r.go(20), r.f.answers.give(1, 'key'), r.go(5);
  assert.deepEqual([r.said.at(-1), bought.nuts, r.f.ride.mood, r.notes], [REPLY.no[0], PIECES, 0, [['chestnut', { yes: false, left: PIECES }]]]);
});
test('exactly one of them is bad, whoever gets it says so, and the paper goes with the last', () => {
  for (const unlucky of [0, 3, 5]) {
    full();
    const got = [];
    for (let i = 0; i < PIECES; i++) {
      const r = ride([0.1, i === unlucky ? 0 : 0.999 - (i === PIECES - 1 && unlucky > i ? 1 : 0)]);
      r.go(20), r.f.answers.give(0, 'key'), r.go(5), got.push(r.said.at(-1));
    }
    assert.deepEqual([got.map((l) => l === REPLY.bad[0]), bought.nuts, bought.has.has('nuts')], [Array.from({ length: PIECES }, (_, i) => i === unlucky), 0, false]);
  }
});
test('nobody asks without any in the cab, near the end, when they do not care for them, or before the mechanic has spoken', () => {
  bought.clear();
  const none = ride();
  none.go(60), assert.deepEqual(none.said, []);
  full();
  const near = ride(), not = ride([0.9]), later = ride();
  near.go(60, 100), not.go(60), (later.f.workshop.waits = () => true), later.go(60);
  assert.deepEqual([near.said, not.said, not.f.ride.nut, later.said], [[], [], -1, []]);
});
test('whoever talks to them may answer in words', () => {
  full();
  const r = ride();
  assert.equal(r.f.answers.hears('Ναι'), false);
  r.go(20);
  assert.equal(r.f.answers.hears('Ναι, πάρτε'), true);
  assert.deepEqual([bought.nuts, r.f.answers.hears('Όχι')], [PIECES - 1, false]);
  const no = ride();
  no.go(20), assert.equal(no.f.answers.hears('Τα έχω μετρημένα'), true, 'what stands on the button');
  assert.equal(bought.nuts, PIECES - 1);
});
test('they are still there the next time, and the lines are short', () => {
  full(), bought.take(true);
  const again = new Bought();
  assert.deepEqual([again.nuts, again.bad, again.has.has('nuts')], [PIECES - 1, false, true]);
  bought.clear();
  assert.deepEqual([bought.nuts, new Bought().has.size], [0, 0]);
  for (const l of [...LINES, ...Object.values(SAY)].flat()) assert.ok(l.length < 62, l);
});
