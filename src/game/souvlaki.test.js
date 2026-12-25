// The souvlaki once it is in the cab: what becomes of it, who says what about the smell, and what their answers do.
import assert from 'node:assert/strict';
import { test } from 'node:test';

globalThis.location = new URL('http://localhost/?q=light');
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
const kept = {};
globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v), removeItem: (k) => void delete kept[k] };
const { Bought, bought, BITES, PRICES, RIDES } = await import('./bought.js'), { LINES, may, REFUSE, remark, REMARKS, SAY, Smell, TAKE, TIPS, turning, YES } = await import('./souvlaki.js'), { Fares } = await import('./fares.js'), { Answers, means } = await import('./answers.js');
const of = (id) => REMARKS.find((r) => r.id === id);

/** luck: what Math.random says, one after the other, and 0 from then on. */
function ride(p = {}, more = {}, luck = []) {
  const said = [], notes = [], f = Object.create(Fares.prototype), real = Math.random;
  Object.assign(f, {
    state: 'ride', money: 0, hush: -9, queue: [], asking: null, refusal: { step: null }, talk: { busy: false, note() {} }, workshop: { waits: () => false }, say(el, en, who) { said.push(who === 'me' ? '> ' + el : el), (this.hush = 1); },
    ride: { t: 0, p, mood: 0, tourist: p.tourist, ...more }, g: { car: { v: 8 }, clock: { now: 1e12 }, street: { grills: { ahead: {} } }, record: { note: (...n) => n[0] !== 'reply' && notes.push(n) }, hud: { choices: (l) => (f.shown = l), runs() {} }, sound: { left: 0 } },
  });
  Object.defineProperty(f, 'turning', { value: false });
  f.answers = new Answers(f), f.smell = new Smell(f);
  f.smell.board(f.ride);
  const go = (secs, d = 2000) => {
    Math.random = () => luck.shift() ?? 0;
    for (let i = 0; i < secs * 10; i++) (f.ride.t += 0.1), f.converse(0.1), f.smell.update(f.ride, d);
    Math.random = real;
  };
  return { f, R: f.ride, said, notes, go };
}
const fresh = () => (bought.clear(), bought.add('souvlaki'));

test('one is eaten bite by bite, smells for three rides, and is still there after a reload', () => {
  fresh();
  assert.deepEqual([bought.bites, bought.smells, bought.has.has('souvlaki')], [BITES, RIDES, true]);
  bought.bite(), bought.air();
  const again = new Bought();
  assert.deepEqual([again.bites, again.smells, again.has.has('souvlaki')], [BITES - 1, RIDES - 1, true]);
  bought.bite(Infinity);
  assert.deepEqual([bought.bites, bought.has.has('souvlaki'), new Bought().has.size, bought.smells], [0, false, 0, RIDES - 1]);
  bought.air(), bought.air(), bought.air();
  assert.equal(bought.smells, 0);
  bought.add('souvlaki'), (bought.smell = 0);
  assert.equal(bought.smells, 1, 'whatever is not finished smells');
  bought.clear();
  assert.deepEqual([bought.bites, bought.smells, new Bought().smells], [0, 0, 0]);
});
test('somebody asks for a bite as long as there is one, once in a ride', () => {
  fresh();
  const r = ride(), { say, answers: [[yes, thanks]] } = of('bite');
  r.go(12), assert.deepEqual(r.said, []);
  r.go(3), assert.deepEqual([r.said, r.f.shown.length], [[say[0]], 2]);
  r.f.answers.give(0, 'key'), r.go(5);
  assert.deepEqual([r.said.slice(1), bought.bites, r.R.mood, r.notes], [['> ' + yes[0], thanks[0]], BITES - 1, 1, [['smell', { of: 'bite', yes: true, left: BITES - 1 }]]]);
  r.go(90), assert.equal(r.said.length, 3);
});
test('who asks for a little may finish it, and a lie costs a part of the tip', () => {
  fresh(), bought.heard('bite');
  const r = ride({ woman: true });
  r.go(15), assert.equal(r.said[0], of('whole').say[0]);
  r.f.answers.give(0, 'key'), r.go(5);
  assert.deepEqual([bought.bites, r.R.mood], [0, 1]);
  const lie = ride();
  lie.go(15), assert.equal(lie.said[0], of('cheek').say[0]);
  lie.f.answers.give(1, 'key'), lie.go(5);
  assert.deepEqual([lie.said.at(-1), lie.R.mood, lie.notes[0][1]], ['Έχετε τζατζίκι στο μάγουλο.', -1, { of: 'cheek', yes: false, left: 0 }]);
});
test('what has been said comes again only after everything else', () => {
  fresh();
  const is = { left: 0, luck: 0 }, said = [];
  for (let i = 0; i < 8; i++) said.push(remark(is, said).id);
  assert.deepEqual([new Set(said.slice(0, 4)).size, said.slice(0, 4)], [4, said.slice(4)]);
  assert.ok(!said.includes('bite') && !said.includes('pine') && !said.includes('gyros'));
  assert.equal(remark({ ...is, tree: true }, said).id, 'pine', 'with a scented tree');
  assert.equal(remark({ ...is, old: true }, said).id, 'home');
  for (let q = 0; q < 1; q += 0.1) assert.equal(remark({ left: 5, tourist: true, old: true, woman: true, tree: true, luck: q }).id, 'gyros', 'tourists have one line of their own');
});
test('nobody says a word without a smell, near the end, when the chestnuts were asked for, or before the mechanic has spoken', () => {
  bought.clear();
  const none = ride();
  none.go(60), assert.deepEqual([none.said, none.R.smelled], [[], undefined]);
  fresh();
  const near = ride();
  near.go(60, 100), assert.deepEqual(near.said, []);
  const nuts = ride({}, { nut: 20 }), seen = ride({}, { admired: 9 });
  fresh();
  const later = ride();
  (later.f.workshop.waits = () => true), later.go(60);
  nuts.go(60), seen.go(60);
  assert.deepEqual([nuts.said, nuts.R.smelled, seen.said, later.said], [[], -1, [], []]);
  fresh(), bought.air(), bought.air();
  const shy = ride({}, {}, [0.7]);
  shy.go(60), assert.equal(shy.R.smelled, -1, 'after two rides not everybody notices');
});
test('who has never been to a grill hears of them when one comes in sight, each time in other words, until they have been there', () => {
  const told = (more = {}, minutes = 0) => { const r = ride({}, more.ride); Object.assign(r.f, { money: 10, ...more.f }), Object.assign(r.f.g, more.g); r.f.g.clock.now += minutes * 6e4; r.go(40); return r; };
  bought.clear();
  for (const more of [{ f: { money: 3 } }, { g: { street: { grills: {} } } }, { g: { car: { v: 20 } } }, { ride: { tourist: true } }]) assert.deepEqual(told(more).said, [], JSON.stringify(more));
  const first = told();
  assert.deepEqual([first.said, first.notes, first.R.ask], [[TIPS[0][0]], [['smell', { of: 'tip0', left: 0 }]], undefined]);
  assert.deepEqual([told({}, 5).said, told({}, 16).said, told({}, 32).said], [[], [TIPS[1][0]], []]);
  bought.clear(), bought.call('grill', 1e12 - 1e9);
  assert.deepEqual(told().said, [], 'they have said no there');
});
test('an answer may be spoken', () => {
  fresh();
  const r = ride();
  r.go(15), assert.equal(r.f.answers.hears('Ναι, πάρτε μία'), true);
  assert.equal(bought.bites, BITES - 1);
  for (const yes of ["Απ' όλα παρακαλώ", 'Τύλιξέ το', 'Βάλε ένα']) assert.equal(means(YES)(yes, [TAKE, REFUSE]), true, yes);
  for (const no of [REFUSE, 'Κάνω δίαιτα σήμερα', 'Δεν πεινάω']) assert.equal(means(YES)(no, [TAKE, REFUSE]), false, no);
});
test('he comes over to who has stopped, can pay and has none, at any hour; the spit is outside from eleven until four', () => {
  const now = { hour: 14, rain: 0, still: 3, done: 3, state: 'free', hailer: 1e9, money: 10, since: Infinity, red: false }, has = { bites: 0 };
  for (const hour of [3, 9, 14, 23]) assert.equal(may({ ...now, hour }, has), '');
  for (const [more, why] of [[{ money: PRICES.souvlaki - 1 }, 'no money'], [{ red: true }, 'red'], [{ since: 60 }, 'too soon'], [{ still: 1 }, 'moving'], [{ hailer: 20 }, 'somebody waits'], [{ done: 0 }, 'first ride']]) assert.equal(may({ ...now, ...more }, has), why);
  assert.equal(may(now, { bites: 2 }), 'has one');
  assert.deepEqual([10.9, 11, 23, 3.9, 4, 8].map(turning), [false, true, true, true, false, false]);
});
test('the lines are short, nobody shouts, and both answers stand on a button', () => {
  for (const { line } of LINES) assert.ok(line[0].length < 62 && line[1].length < 66 && !/!/.test(line.join()), line[0]);
  for (const l of Object.values(SAY).flat()) assert.ok(l.length < 62 && !/!/.test(l), l);
  for (const r of REMARKS) assert.ok(!r.answers || (r.answers.length === 2 && r.answers.every(([[mine]]) => mine.length < 26)), r.id);
  assert.equal(new Set(REMARKS.map((r) => r.id)).size, REMARKS.length);
});
