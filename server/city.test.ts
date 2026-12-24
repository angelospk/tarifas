import assert from 'node:assert/strict';
import { test } from 'node:test';
import { City, FLAG, T, type ToPlayer } from './city';
import { EXTRA, LAST } from '../lib/settings';
import { SPAWNS, spawn } from './spawns';

/** A city with a clock we turn by hand. got: everything it told each player. */
function open(licences = 2, from = 0, ready = true) {
  let t = from;
  const got: Record<string, ToPlayer[]> = {}, hung: string[] = [], heard: string[] = [], out: (ToPlayer | Uint8Array)[] = [];
  const city = new City({
    now: () => t, send: (id, m) => void (got[id] ??= []).push(m), close: (id) => void hung.push(id), chance: () => 0, sound: (ids) => void heard.push(ids.join('')), outside: (m) => void out.push(m),
    seal: (what, id) => `${what}|${id}`, open: (k, id) => (k.endsWith(`|${id}`) ? k.slice(0, k.lastIndexOf('|')) : null),
  }, { licences, radio: 0, quiet: {} });
  const wait = (secs: number) => { for (let i = 0; i < secs; i++) (t += 1000), city.tick(); };
  if (ready) wait(T.grace / 1000);
  const last = <K extends ToPlayer['t']>(id: string, k: K) => got[id]?.findLast((m) => m.t === k) as Extract<ToPlayer, { t: K }> | undefined;
  return { city, got, hung, heard, out, wait, last, state: (id: string) => city.people.get(id)?.state, drive: (...ids: string[]) => ids.forEach((id) => (city.join(id), city.take(id))), get t() { return t; } };
}

test('whoever comes to a full city waits, and gets the first licence that comes free', () => {
  const c = open();
  c.drive('a', 'b');
  c.city.join('c'), c.city.join('d'), c.wait(1);
  assert.deepEqual([c.last('c', 'wait'), c.last('d', 'wait')], [{ t: 'wait', place: 1, of: 2 }, { t: 'wait', place: 2, of: 2 }]);
  c.city.leave('a');
  assert.deepEqual(c.last('c', 'offer'), { t: 'offer', licence: 1, secs: 45, spawn: SPAWNS[0] }); // d wants it too
  assert.deepEqual(c.last('d', 'wait'), { t: 'wait', place: 1, of: 1 });
  c.city.take('c');
  assert.equal(c.last('c', 'seat')?.licence, 1);
});
test('an offer runs out only while somebody else waits', () => {
  const c = open(1);
  c.city.join('a');
  assert.equal(c.last('a', 'offer')?.secs, null);
  c.wait(200);
  assert.equal(c.state('a'), 'offer');
  c.city.join('b');
  assert.equal(c.last('a', 'offer')?.secs, 45); // the 45 seconds start now, not 200 seconds ago
  c.wait(44);
  assert.equal(c.state('a'), 'offer');
  c.wait(2);
  assert.deepEqual([c.last('a', 'out')?.why, c.state('b')], ['late', 'offer']);
  c.city.leave('b'), c.city.join('e');
  c.wait(301);
  assert.equal(c.last('e', 'out')?.why, 'late'); // not for ever either
});
test('nobody is put out for having driven long, only for being away while others wait', () => {
  const c = open(1);
  c.drive('a');
  c.city.join('b');
  for (let i = 0; i < 6 * 60; i++) c.wait(60), c.city.alive('a'); // six hours
  assert.equal(c.state('a'), 'drive');
  c.wait(181);
  assert.equal(c.last('a', 'warn')?.secs, 30);
  c.city.alive('a');
  assert.equal(c.last('a', 'warn')?.secs, null);
  c.wait(181 + 31);
  assert.deepEqual([c.last('a', 'out')?.why, c.state('b')], ['idle', 'offer']);
});
test('with nobody waiting an idle driver stays, and a warning is taken back when the queue empties', () => {
  const c = open(1);
  c.drive('a');
  c.wait(3600);
  assert.equal(c.state('a'), 'drive');
  c.city.join('b'), c.wait(1);
  assert.equal(c.last('a', 'warn')?.secs, 30);
  c.city.leave('b'), c.wait(1);
  assert.equal(c.last('a', 'warn')?.secs, null);
});
test('a lost connection keeps its place for a minute', () => {
  const c = open(1);
  c.drive('a');
  c.city.at('a', [80, 45, 1, 3, 0, c.t]);
  c.city.join('b'), c.city.join('c');
  c.city.lost('a'), c.wait(50);
  assert.deepEqual(c.city.cabs(), []); // the others do not see it meanwhile
  c.city.join('a');
  assert.deepEqual(c.last('a', 'back'), { t: 'back', licence: 1, at: [80, 45, 1, 3, 0] });
  c.city.lost('b'), c.city.leave('a');
  assert.equal(c.state('c'), 'offer'); // nobody can be offered anything on a dead line
  c.city.join('b');
  assert.equal(c.last('b', 'wait')?.place, 1);
  c.city.lost('c'), c.wait(62);
  assert.equal(c.state('b'), 'offer');
});
test('a phone that sleeps keeps its place in the queue for ten minutes, and nobody waits for it', () => {
  const c = open(1);
  c.drive('a');
  c.city.join('b'), c.city.join('c'), c.city.join('d'), c.wait(1);
  c.city.lost('b'), c.wait(30);
  assert.equal(c.last('c', 'wait')?.place, 2); // may be back in a moment
  c.wait(31);
  assert.deepEqual([c.last('c', 'wait'), c.last('d', 'wait')], [{ t: 'wait', place: 1, of: 2 }, { t: 'wait', place: 2, of: 2 }]);
  assert.equal(c.city.counts.waiting, 2);
  c.city.leave('a');
  assert.equal(c.state('c'), 'offer');
  c.city.take('c');
  for (let i = 0; i < 4; i++) c.wait(100), c.city.alive('c');
  c.city.join('b');
  assert.deepEqual([c.last('b', 'wait')?.place, c.last('d', 'wait')?.place], [1, 2]);
  c.city.lost('b'), c.wait(601);
  assert.equal(c.state('b'), undefined);
});
test('an offer to somebody who is gone passes on after ten seconds, and they are first when they come back', () => {
  const c = open(1);
  c.drive('a');
  c.city.join('b'), c.city.join('c');
  c.city.leave('a');
  assert.equal(c.state('b'), 'offer');
  c.city.lost('b'), c.wait(5);
  assert.equal(c.state('b'), 'offer'); // has only loaded the page again
  c.wait(6);
  assert.deepEqual([c.state('b'), c.state('c')], ['wait', 'offer']);
  c.city.join('d'), c.city.join('b');
  assert.deepEqual([c.last('b', 'wait')?.place, c.last('d', 'wait')?.place], [1, 2]);
});
test('hundreds who come at once are not news for each other every time', () => {
  const c = open(1);
  c.drive('a');
  c.city.shifts = Array.from({ length: 300 }, (_, i) => 5 + (i % 40));
  for (let i = 0; i < 400; i++) c.city.join('p' + i);
  c.wait(1);
  const words = Object.values(c.got).flat().filter((m) => m.t === 'wait').length;
  assert.ok(words <= 3 * 400, `${words} for 400 people`);
  assert.deepEqual([c.last('p0', 'wait')?.of, c.last('p399', 'wait')?.place], [400, 400]);
});
test('a restart loses nobody and lets nobody past the queue', () => {
  const c = open();
  c.drive('a', 'b');
  c.wait(5), c.city.join('c'), c.wait(5), c.city.join('d'), c.wait(100);
  const tickets = Object.fromEntries(['a', 'b', 'c', 'd'].map((id) => [id, c.last(id, 'ticket')!.ticket]));
  const n = open(2, c.t + 4000, false);
  n.city.join('new');
  n.wait(3);
  n.city.join('d', tickets.d), n.city.join('b', tickets.b), n.city.join('c', tickets.c), n.city.join('a', tickets.a);
  assert.deepEqual([n.last('a', 'back')?.licence, n.last('b', 'back')?.licence], [1, 2]);
  assert.deepEqual(['c', 'd', 'new'].map((id) => n.last(id, 'wait')?.place), [1, 2, 3]);
  n.wait(30);
  assert.deepEqual(n.city.counts, { licences: 2, driving: 2, offered: 0, waiting: 3 });
});
test('an offer that nobody has answered yet survives a restart as well', () => {
  const c = open(1);
  c.city.join('a'), c.city.join('b'), c.wait(1);
  const n = open(1, c.t + 2000, false);
  n.city.join('b', c.last('b', 'ticket')!.ticket), n.city.join('a', c.last('a', 'ticket')!.ticket);
  assert.deepEqual([n.last('a', 'offer'), n.last('b', 'wait')?.place], [{ t: 'offer', licence: 1, secs: 45, spawn: SPAWNS[0] }, 1]);
  n.city.take('a');
  assert.equal(n.last('a', 'seat')?.licence, 1);
});
test('after a restart whoever is late still has their place in the queue, and their licence if nobody else has it', () => {
  const c = open(3);
  c.drive('a', 'b', 'e');
  c.wait(5), c.city.join('c'), c.wait(5), c.city.join('d'), c.wait(60);
  const k = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, c.last(id, 'ticket')!.ticket])), n = open(3, c.t + 2000, false);
  n.city.join('a', k.a), n.city.join('d', k.d), n.city.join('new');
  n.wait(25); // the licences of b and e are given out: to d and to the new one
  assert.deepEqual([n.state('d'), n.state('new'), n.city.counts.driving], ['offer', 'offer', 1]);
  for (const id of ['x', 'y']) n.wait(1), n.city.join(id);
  n.city.join('b', k.b); // is too late for the licence, but comes before all who are new
  assert.deepEqual(['b', 'x', 'y'].map((id) => n.last(id, 'wait')?.place), [1, 2, 3]);
  n.city.take('d'), n.city.take('new'), n.wait(120);
  n.city.join('c', k.c); // a phone that slept through it all
  assert.ok(n.last('c', 'wait')!.place < n.last('y', 'wait')!.place);
  n.city.leave('c'), n.city.join('c', k.c); // the same ticket again
  assert.equal(n.last('c', 'wait')!.place, n.city.counts.waiting);
  const m = open(3, c.t + 2000, false);
  m.city.join('a', k.a), m.wait(25), m.city.join('e', k.e); // nobody else wants it
  assert.equal(m.last('e', 'back')?.licence, 3);
  m.wait(60), m.city.join('b', k.b);
  assert.deepEqual([m.last('b', 'back'), m.state('b')], [undefined, 'offer']);
});
test('a ticket is worth nothing later, for somebody else, or in the life of the server that gave it', () => {
  const c = open(1);
  c.drive('a'), c.wait(70);
  const k = c.last('a', 'ticket')!.ticket;
  const late = open(1, c.t + 1000);
  late.city.join('z'), late.city.join('a', k);
  assert.equal(late.state('a'), 'wait');
  const other = open(1, c.t + 1000, false);
  other.city.join('thief', k);
  assert.equal(other.state('thief'), 'wait');
  const old = open(1, c.t + T.ticket + 60_000, false);
  old.city.join('a', k);
  assert.equal(old.state('a'), 'wait');
});
test('fewer licences throw nobody out', () => {
  const c = open(3);
  c.drive('a', 'b', 'c');
  c.city.join('d');
  c.city.change({ licences: 1, radio: 0, quiet: {} });
  c.city.leave('a'), c.city.leave('b');
  assert.deepEqual(c.city.counts, { licences: 1, driving: 1, offered: 0, waiting: 1 });
  c.city.leave('c');
  assert.equal(c.state('d'), 'offer');
});
test('when the conversations of the day are used up nobody new gets in and nobody is put out', () => {
  const c = open();
  c.drive('a');
  c.city.change(c.city.settings, true);
  c.city.join('b');
  assert.deepEqual(c.last('b', 'wait'), { t: 'wait', place: 1, of: 1, shut: true });
  c.wait(1000);
  assert.equal(c.state('a'), 'drive');
  c.city.change(c.city.settings, false);
  assert.equal(c.state('b'), 'offer');
});
test('friends, and those with keys of their own, get in also when the conversations are used up', () => {
  const c = open(1);
  c.city.change(c.city.settings, true);
  c.city.join('a'), c.city.join('friend', undefined, true);
  assert.deepEqual([c.state('a'), c.state('friend'), c.last('friend', 'offer')?.secs], ['wait', 'offer', null]); // the one who waits cannot take it anyway
  c.city.take('friend'), c.wait(1000);
  assert.equal(c.state('friend'), 'drive');
  c.city.join('other', undefined, true), c.wait(1);
  assert.equal(c.last('friend', 'warn')?.secs, 30);
  assert.equal(c.last('other', 'wait')?.shut, undefined);
});
const DAY = 86400_000;
test('whoever has paid is in at once, and takes nothing from those who wait', () => {
  const c = open(1), until = c.t + DAY;
  c.drive('a');
  c.city.join('b'), c.city.join('p', undefined, false, { until, which: 'x' });
  assert.deepEqual([c.last('p', 'offer')?.licence, c.last('p', 'offer')?.until, c.last('p', 'offer')?.secs], [21, until, null]); // nobody else can have number 21
  c.city.take('p');
  assert.equal(c.last('b', 'wait')?.place, 1);
  c.city.leave('a');
  assert.deepEqual([c.state('b'), c.last('b', 'offer')?.licence], ['offer', 1]);
  c.city.take('b'), c.city.join('d'), c.city.leave('p');
  assert.equal(c.state('d'), 'wait'); // nor does it go to the queue afterwards
});
test('whoever has paid is never put out for being away, also when the conversations are used up', () => {
  const c = open(1), paid = { until: c.t + DAY, which: 'x' };
  c.city.change(c.city.settings, true);
  c.city.join('p', undefined, false, paid);
  c.city.take('p'), c.city.join('b'), c.city.join('q', undefined, true, { until: c.t + DAY, which: 'y' }), c.city.take('q');
  c.wait(3600);
  assert.deepEqual([c.state('p'), c.state('b'), c.last('p', 'warn')], ['drive', 'wait', undefined]);
  c.city.lost('p'), c.wait(500); // a long tunnel
  c.city.join('p', undefined, false, paid);
  assert.equal(c.last('p', 'back')?.licence, 21);
});
test('after the 24 hours they drive on, in one of the free places', () => {
  const c = open(1);
  c.city.join('p', undefined, false, { until: c.t + 60_000, which: 'x' }), c.city.take('p');
  c.wait(100);
  assert.equal(c.state('p'), 'drive');
  c.city.join('b'), c.city.join('d'), c.wait(1);
  assert.deepEqual([c.state('b'), c.last('b', 'wait')?.place], ['wait', 1]);
  c.wait(112); // away for three and a half minutes in all while others wait, like anybody
  assert.deepEqual([c.last('p', 'out')?.why, c.state('b'), c.state('d')], ['idle', 'offer', 'wait']);
});
test('whoever types in a code while driving leaves the free place to the next one', () => {
  const c = open(1);
  c.drive('a');
  c.city.join('b'), c.city.join('a', undefined, false, { until: c.t + DAY, which: 'x' });
  assert.deepEqual([c.last('a', 'back')?.licence, c.last('b', 'offer')?.licence], [1, 2]); // the number stays on the roof
  c.city.take('b'), c.city.join('d');
  assert.equal(c.state('d'), 'wait');
});
test('there is an end to them too, because of the machine: then whoever has paid is first in the queue', () => {
  const c = open(1);
  c.drive('a');
  for (let i = 0; i < EXTRA; i++) assert.ok(c.city.room), c.city.join(`p${i}`, undefined, false, { until: c.t + DAY, which: `x${i}` }), c.city.take(`p${i}`);
  assert.equal(c.city.room, false);
  c.city.join('b'), c.city.join('late', undefined, false, { until: c.t + DAY, which: 'z' });
  assert.deepEqual([c.last('late', 'wait')?.place, c.last('b', 'wait')?.place], [1, 2]);
  c.city.leave('a');
  assert.deepEqual([c.state('late'), c.last('b', 'offer')?.licence], ['wait', 1]); // the free places stay free
  c.city.leave('p7');
  assert.equal(c.last('late', 'offer')?.licence, 28);
  assert.equal(new Set([...c.city.people.values()].map((p) => p.licence)).size, EXTRA + 1);
});
test('with fifty free licences the numbers still go to 119 and no further', () => {
  const c = open(50), pass = (which: string) => ({ until: c.t + DAY, which });
  for (let i = 0; i < 60; i++) c.city.join(`f${i}`), c.city.take(`f${i}`);
  assert.deepEqual([c.city.counts.driving, c.city.counts.waiting], [50, 10]);
  for (let i = 0; i < LAST - 50; i++) assert.ok(c.city.room, `${i}`), c.city.join(`p${i}`, undefined, false, pass(`x${i}`)), c.city.take(`p${i}`);
  assert.equal(c.city.room, false);
  assert.deepEqual([...c.city.people.values()].filter((p) => p.state === 'drive').map((p) => p.licence).sort((a, b) => a - b), [...Array(LAST).keys()].map((i) => i + 1));
  c.city.change({ licences: 20, radio: 0, quiet: {} }); // throws nobody out, and those who are still there keep their numbers
  c.city.leave('f0');
  assert.deepEqual([c.city.counts.driving, c.city.room], [LAST - 1, true]);
});
test('nobody pays for a place that others are about to pay for, of whom one in five does', () => {
  const c = open(1), pass = (which: string) => ({ until: c.t + DAY, which });
  for (let i = 2; i < EXTRA; i++) c.city.join(`p${i}`, undefined, false, pass(`x${i}`)), c.city.take(`p${i}`);
  const at = [...Array(10).keys()].map((i) => `a${i}`);
  assert.deepEqual([...at, 'c', 'a0'].map((id) => c.city.reserve(id)), [...at.map(() => true), false, true]);
  c.city.join('a0', undefined, false, pass('a')); // has paid
  assert.deepEqual([c.state('a0'), c.city.reserve('c')], ['offer', false]);
  c.city.take('a0');
  c.wait(601); // the others have thought better of it
  assert.equal(c.city.reserve('c'), true);
  c.city.join('d', undefined, false, pass('d')), c.city.take('d');
  assert.deepEqual([c.state('d'), c.city.reserve('e')], ['drive', false]);
});
test('when the money goes back, so does the licence that came with it', () => {
  const c = open(1), pass = (which: string) => ({ until: c.t + DAY, which });
  c.drive('a');
  c.city.join('b'), c.city.join('p', undefined, false, pass('x')), c.city.take('p'), c.city.join('q', undefined, false, pass('y')), c.city.take('q');
  c.city.refund(['x']);
  assert.deepEqual([c.last('p', 'out')?.why, c.state('q'), c.state('a')], ['refund', 'drive', 'drive']);
  c.city.join('p', undefined, false, pass('x')); // the page still has what it was given
  assert.equal(c.last('p', 'wait')?.place, 2);
});
test('a page that was opened before they had a pass does not take it away', () => {
  const c = open(1), paid = { until: c.t + DAY, which: 'x' };
  c.drive('a');
  c.city.join('p', undefined, false, paid), c.city.take('p');
  c.city.join('p'); // the other tab
  c.city.join('q', undefined, false, paid); // and the code is still in one cab only
  assert.deepEqual([c.last('p', 'out')?.why, c.state('q'), c.city.people.size], ['elsewhere', 'offer', 2]);
  c.city.change(c.city.settings, true);
  c.city.take('q'), c.city.join('q');
  c.city.lost('q'), c.wait(120);
  c.city.join('q');
  assert.notEqual(c.state('q'), 'wait');
});
test('one pass is not in two cabs', () => {
  const c = open(1), paid = { until: c.t + DAY, which: 'x' };
  c.city.join('p', undefined, false, paid), c.city.take('p');
  c.city.join('friend', undefined, false, paid);
  assert.deepEqual([c.last('p', 'out')?.why, c.state('friend'), c.city.people.size], ['elsewhere', 'offer', 1]);
});
test('whoever goes to pay keeps the place for ten minutes, and after paying is in', () => {
  const c = open(1);
  c.drive('a');
  c.city.join('b'), c.city.join('d'), c.city.pay('b'), c.city.lost('b');
  c.wait(400);
  c.city.join('b'); // thought better of it
  assert.equal(c.last('b', 'wait')?.place, 1);
  c.city.pay('b'), c.city.lost('b'), c.wait(100), c.city.join('b', undefined, false, { until: c.t + DAY, which: 'x' });
  assert.equal(c.last('b', 'offer')?.licence, 21);
  c.city.pay('d'), c.city.lost('d'), c.wait(601);
  assert.equal(c.state('d'), undefined);
});
test('while the radio is off nothing that is sent mentions it', () => {
  const c = open();
  c.drive('a', 'b'), c.city.join('c'), c.wait(100), c.city.leave('a');
  assert.ok(!/radio|air|talk/i.test(JSON.stringify(c.got)));
  c.city.change({ licences: 2, radio: 5, quiet: {} });
  assert.deepEqual(c.last('b', 'set'), { t: 'set', licences: 2, radio: 5 });
});
test('impossible jumps are not passed on, but a cab may be put back on the road', () => {
  const c = open();
  c.drive('a');
  const at = () => c.city.cabs()[0].slice(1, 3);
  c.city.at('a', [80, 45, 0, 3, 255, c.t]);
  assert.deepEqual(c.city.cabs()[0], [1, 80, 45, 0, 3, 63, 0]); // the page cannot say it is a ghost, or a finer cab
  c.city.at('a', [900, 900, 0, 0, 0, c.t]);
  assert.deepEqual(at(), [80, 45]);
  for (let i = 0; i < 9; i++) c.city.at('a', [900, 900, 0, 0, 0, c.t]);
  assert.deepEqual(at(), [900, 900]);
  for (const bad of [null, [1, 2], [NaN, 0, 0, 0, 0, 0], ['1', 2, 3, 4, 5, 6], [1e9, 0, 0, 0, 0, 0]]) c.city.at('a', bad);
  assert.deepEqual(at(), [900, 900]);
  c.wait(4);
  assert.equal(c.city.cabs()[0][5] & FLAG.idle, FLAG.idle);
});
test('the others see a finer cab for as long as the web says, and the next city knows it too', () => {
  const c = open(), fine = () => c.city.cabs().map((cab) => !!(cab[5] & FLAG.fine)), at = () => (c.city.at('a', [80, 45, 0, 3, 0, c.t]), c.city.at('b', [90, 45, 0, 3, 64, c.t]));
  c.city.join('a', undefined, false, { until: c.t + 48 * 3600e3, which: 'x', fine: c.t + 60e3 }), c.city.take('a');
  c.city.join('b', undefined, false, { until: c.t + 48 * 3600e3, which: 'y' }), c.city.take('b');
  at();
  assert.deepEqual(fine(), [true, false]);
  const next = open();
  next.city.load(JSON.parse(JSON.stringify(c.city.save())));
  assert.deepEqual(next.city.cabs().map((cab) => cab[5] & FLAG.fine), [64, 0]);
  c.wait(61), at();
  assert.deepEqual([fine(), c.state('a')], [[false, false], 'drive']); // the hours of the other one go on
});
test('a place comes with its age, whatever the page says about the time', () => {
  const c = open(), age = (when: number) => (c.city.at('a', [80, 45, 0, 0, 0, when]), c.city.cabs()[0][6]);
  c.drive('a');
  assert.deepEqual([age(c.t - 70), age(c.t + 5000), age(c.t - 60_000), age(0)], [70, 0, 1000, 1000]);
});
test('two who are offered a cab at the same time do not start on top of each other', () => {
  const c = open(3);
  c.city.join('a'), c.city.join('b');
  assert.notDeepEqual(c.last('a', 'offer')?.spawn, c.last('b', 'offer')?.spawn);
  c.city.take('a'), c.city.join('d');
  assert.equal(new Set(['a', 'b', 'd'].map((id) => c.last(id, 'offer')?.spawn[0])).size, 3); // a has not said yet where it is
});
test('a new driver starts near somebody, but not on top of anybody', () => {
  assert.equal(spawn([[80, 45]])[0], 'Ζάππειο'); // Syntagma itself is taken
  assert.equal(spawn([], () => 0.999)[0], 'Μουσείο Ακρόπολης');
  assert.ok(spawn(SPAWNS.map(([, x, z]) => [x, z])));
});
test('a whole evening: never too many, never two with the same licence, first come first served', () => {
  const c = open(20);
  let n = 0, seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, asked: string[] = [], came: string[] = [], until = new Map<string, number>();
  for (let s = 0; s < 6 * 3600; s++) {
    if (rnd() < 1 / 40) { const id = `p${n++}`; asked.push(id), c.city.join(id); }
    for (const p of [...c.city.people.values()]) {
      if (p.state === 'offer') c.city.take(p.id), came.push(p.id), until.set(p.id, s + 300 + rnd() * 2400);
      else if (p.state === 'drive') s > until.get(p.id)! ? c.city.leave(p.id) : s % 60 || c.city.alive(p.id);
    }
    c.wait(1);
    const held = [...c.city.people.values()].filter((p) => p.state !== 'wait').map((p) => p.licence);
    assert.ok(held.length <= 20 && new Set(held).size === held.length && held.every((l) => l >= 1 && l <= 20));
  }
  assert.ok(came.length > 100 && c.city.counts.waiting > 0);
  assert.deepEqual(came, asked.slice(0, came.length));
});
test('an admin sees who drives and can take a licence away, which goes to the next one', () => {
  const c = open(2), since = c.t;
  c.drive('a', 'b');
  c.city.join('d');
  c.wait(60), c.city.alive('b'), c.city.at('b', [812.345, -90.6, 1, 0, 0, c.t]), c.wait(121), c.city.lost('b');
  assert.deepEqual(c.city.drivers, [{ id: 'a', licence: 1, since, at: null, idle: true, away: false, paid: false, radio: false, quiet: false }, { id: 'b', licence: 2, since, at: [812, -91], idle: false, away: true, paid: false, radio: false, quiet: false }]);
  c.city.out('a', 'admin');
  assert.deepEqual([c.last('a', 'out')?.why, c.last('d', 'offer')?.licence, c.city.drivers.length], ['admin', 1, 1]);
  c.city.out('nobody', 'admin'); // gone already
  assert.equal(c.city.drivers.length, 1);
});
test('the queue is told how long it will take, and afterwards we know whether it was true', () => {
  const c = open(1), waited: unknown[] = [];
  (c.city as unknown as { io: { waited: unknown } }).io.waited = (...a: unknown[]) => waited.push(a);
  c.drive('a');
  c.city.join('b');
  assert.equal(c.last('b', 'wait')?.eta, undefined); // no past shifts to go by
  c.city.leave('b');
  c.city.shifts = Array.from({ length: 300 }, () => 8);
  c.wait(3), c.city.join('b');
  assert.deepEqual(c.last('b', 'wait')?.eta, [5, 10]);
  for (let i = 0; i < 7; i++) c.wait(60), c.city.alive('a');
  assert.deepEqual(c.last('b', 'wait')?.eta, [0, 5]);
  c.city.leave('a');
  assert.deepEqual(waited, [[1, [5, 10], 7]]);
  c.city.take('b'), c.city.leave('b'), c.city.join('e');
  assert.equal(waited.length, 1); // walked straight in
});

/** a and b drive, d waits, and all three want to hear the radio. */
function radio() {
  const c = open(3);
  c.city.change({ licences: 3, radio: 5, quiet: {} });
  c.drive('a', 'b', 'c');
  c.city.join('d');
  for (const id of 'abd') c.city.radio(id, true);
  return { ...c, air: (id: string) => c.last(id, 'air')?.licence };
}
const SOME = new Uint8Array(404);
test('one speaks at a time, to those who want to hear it, the queue included', () => {
  const c = radio();
  c.city.talk('a');
  assert.deepEqual([c.air('a'), c.air('b'), c.air('c'), c.air('d')], [1, 1, undefined, 1]); // c never asked for it
  c.city.talk('b'), c.city.sound('b', SOME), c.city.sound('a', SOME);
  assert.deepEqual([c.last('b', 'busy'), c.heard], [{ t: 'busy' }, ['bd']]);
  c.city.over('b'); // not b's to end
  assert.equal(c.air('b'), 1);
  c.city.over('a');
  assert.deepEqual([c.air('a'), c.air('d')], [null, null]);
  c.city.talk('d'), c.city.talk('c');
  assert.deepEqual([c.air('b'), c.air('d')], [null, null]); // who waits only listens, and who has it off does not speak
  c.city.talk('b');
  assert.equal(c.air('a'), 2);
  c.city.radio('b', false);
  assert.equal(c.air('a'), null); // switched it off in the middle of a sentence
});
test('those who only listen, from the menu, hear all of it, and are not in the city', () => {
  const c = radio(), n = c.city.people.size;
  assert.equal(c.city.speaker, null);
  c.city.talk('a');
  assert.deepEqual(c.city.speaker, { t: 'air', licence: 1 });
  c.city.sound('a', SOME), c.city.over('a');
  assert.deepEqual([c.out, c.city.speaker, c.city.people.size], [[{ t: 'air', licence: 1 }, SOME, { t: 'air', licence: null }], null, n]);
  c.city.change({ licences: 3, radio: 0, quiet: {} });
  c.city.talk('a'), c.city.sound('a', SOME);
  assert.equal(c.out.length, 3);
});
test('nobody keeps the radio: not by speaking on, by letting go without a word, or by leaving', () => {
  const c = radio();
  c.city.talk('a');
  for (let i = 0; i < 14; i++) c.city.sound('a', SOME), c.wait(1);
  assert.equal(c.air('b'), 1);
  c.city.sound('a', SOME), c.wait(1), c.city.sound('a', SOME), c.wait(1);
  assert.equal(c.air('b'), null);
  c.city.talk('a');
  assert.deepEqual(c.got.a.at(-1), { t: 'busy' }); // let others have a chance
  c.wait(2), c.city.talk('a');
  assert.equal(c.air('b'), 1);
  c.wait(2);
  assert.equal(c.air('b'), null);
  c.wait(2), c.city.talk('a'), c.city.lost('a');
  assert.equal(c.air('b'), null);
  c.city.talk('b'), c.city.leave('b');
  assert.equal(c.air('d'), null);
});
test('a blow is passed on to the cab that was hit, if it stands right there', () => {
  const c = open();
  c.drive('a', 'b');
  const at = (id: string, x: number) => c.city.at(id, [x, 0, 0, 0, 0, c.t]);
  at('a', 0), at('b', 4.7);
  c.city.bump('a', 2, [3, 0], 99);
  assert.deepEqual(c.last('b', 'bump'), { t: 'bump', licence: 1, way: [1, 0], force: 30 });
  c.city.bump('a', 2, [1, 0], 5); // too soon
  c.wait(1), at('a', 0), at('b', 14);
  c.city.bump('a', 2, [1, 0], 5), c.city.bump('a', 1, [1, 0], 5), c.city.bump('a', 2, 'x', 5), c.city.bump('a', 2, [0, 0], 5), c.city.bump('zz', 2, [1, 0], 5);
  assert.equal(c.got.b.filter((m) => m.t === 'bump').length, 1);
  assert.equal(c.last('a', 'bump'), undefined);
});
test('whoever is muted by one is not heard by that one, and by three is off the air for ten minutes', () => {
  const c = radio();
  c.city.radio('c', true);
  c.city.mute('b', 1, true), c.city.talk('a'), c.city.sound('a', SOME);
  assert.deepEqual([c.air('b'), c.air('d'), c.heard.at(-1)], [undefined, 1, 'cd']);
  c.city.mute('b', 1, true), c.city.mute('c', 1, true); // twice the same one is one
  assert.equal(c.air('d'), 1);
  c.city.mute('d', 1, true);
  assert.deepEqual([c.last('a', 'air')?.licence, c.last('a', 'quiet')?.secs], [null, 600]);
  const drive = (secs: number) => { for (let i = 0; i < secs; i += 50) c.wait(50), ['a', 'b', 'c'].forEach((id) => c.city.alive(id)); };
  drive(300), c.city.talk('a');
  assert.equal(c.last('a', 'quiet')?.secs, 300);
  drive(350), c.city.mute('b', 1, false), c.city.talk('a');
  assert.deepEqual([c.air('a'), c.air('b')], [1, 1]);
});
test('an admin takes one driver off the air, or all of them, at once', () => {
  const c = radio();
  c.city.talk('a');
  c.city.change({ licences: 3, radio: 5, quiet: { a: c.t + 3600_000 } });
  assert.equal(c.air('b'), null);
  c.wait(3), c.city.talk('a');
  assert.ok(c.last('a', 'quiet')!.secs > 3000);
  c.city.talk('b');
  c.city.change({ licences: 3, radio: 0, quiet: {} });
  assert.deepEqual([c.air('d'), c.last('d', 'set')], [null, { t: 'set', licences: 3 }]);
  const before = JSON.stringify(c.got);
  c.city.radio('a', true), c.city.talk('a'), c.city.sound('a', SOME), c.city.mute('a', 2, true), c.city.over('a');
  assert.equal(JSON.stringify(c.got), before); // as if there had never been one
});
