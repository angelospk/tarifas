import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Adverts, type Airing, type Spot, type ToRadio } from './adverts';

const MIN = 60_000;
/** An hour of radio in no time. told: who heard of which advert, and how long before its first word. */
function set(...spots: Partial<Spot>[]) {
  let t = 1_000_000_000_000;
  const told: [string, string, number][] = [], out: Airing[] = [], heard: [number, string][] = [], opened: [number, string][] = [];
  const a = new Adverts({ now: () => t, tell: (id, m: ToRadio) => told.push([id, m.hash, m.in]), aired: (x) => out.push(x), heard: (at, id) => heard.push([at, id]), opened: (at, id) => opened.push([at, id]) });
  const all = spots.map((s, i): Spot => ({ id: 'abc'[i], name: 'Για μένα', link: '', hash: '#' + 'abc'[i], secs: 10, gain: 1, every: 15, on: true, last: 0, ...s }));
  a.plan(all);
  const pass = (ms: number) => { for (const end = t + ms; t < end; t += 1000) a.tick(); };
  return { a, all, told, out, heard, opened, pass, now: () => t };
}
const minutes = (out: Airing[], from: number) => out.map((o) => [o.id, Math.round((o.at - from) / MIN)]);

test('nobody turns the radio on and gets an advert, and after that they come by the clock', () => {
  const { a, out, told, pass, now } = set({}), from = now();
  pass(10 * MIN);
  assert.equal(out.length, 0); // nobody would have heard it
  a.dial('nikos', true);
  pass(19_000);
  assert.equal(out.length, 0);
  pass(3000);
  assert.deepEqual([out.length, out[0].radios, out[0].byHand, told], [1, 1, false, [['nikos', '#a', 6000]]]);
  pass(50 * MIN);
  assert.deepEqual(minutes(out, from), [['a', 10], ['a', 25], ['a', 40], ['a', 55]]);
});
test('two never follow each other closely, and the one that is late comes first', () => {
  const { a, out, pass, now } = set({ every: 5 }, { every: 5 }, { on: false }), from = now();
  a.dial('nikos', true);
  pass(16 * MIN);
  assert.deepEqual(minutes(out, from), [['a', 0], ['b', 4], ['a', 7], ['b', 10], ['a', 14]]);
  for (let i = 1; i < out.length; i++) assert.ok(out[i].at - out[i - 1].at >= 180_000 + 10_000);
});
test('an admin plays one at once, also one that is switched off, and its clock begins anew', () => {
  const { a, out, pass, now, told } = set({ every: 15, last: 1_000_000_000_000 - 14 * MIN }, { on: false });
  assert.deepEqual(a.play('a'), { radios: 0, secs: 0 }); // nobody is listening: it does not go out
  assert.equal(out.length, 0);
  assert.equal(a.play('x'), null);
  a.dial('nikos', true), a.dial('eleni', true);
  assert.deepEqual(a.play('b'), { radios: 2, secs: 6 });
  assert.deepEqual([out[0].id, out[0].byHand, out[0].radios, told.length], ['b', true, 2, 2]);
  // while that one is on: as soon as it is over
  assert.equal(a.play('a')!.secs, 6 + 10 + 2 + 6);
  pass(20_000);
  assert.deepEqual([out.length, out[1]?.id, out[1]?.byHand], [2, 'a', true]);
  assert.ok(out[1].at - out[0].at >= 12_000);
  const from = now();
  pass(20 * MIN);
  assert.deepEqual(minutes(out.slice(2), from), [['a', 15]]);
});
test('its name goes out only together with a link', () => {
  const said: ToRadio[] = [], spot: Spot = { id: 'a', name: 'Althyna', link: 'https://althyna.com', hash: '#a', secs: 10, gain: 1, every: 15, on: true, last: 0 };
  for (const link of [spot.link, '']) {
    const a = new Adverts({ now: () => 1_000_000, tell: (_, m) => said.push(m), aired() {}, heard() {}, opened() {} });
    a.plan([{ ...spot, link }]), a.dial('nikos', true), a.play('a');
  }
  const { name, link, ...rest } = said[0];
  assert.deepEqual([name, link], ['Althyna', 'https://althyna.com']);
  assert.deepEqual(said[1], rest);
});
test('who turns the radio on in the middle hears the rest, once', () => {
  const { a, told, pass } = set({});
  a.dial('nikos', true), a.play('a');
  pass(9000);
  a.dial('eleni', true), a.dial('eleni', true);
  assert.deepEqual(told.slice(1), [['eleni', '#a', -3000]]);
  pass(8000);
  a.dial('petros', true);
  assert.equal(told.length, 2);
});
test('only who had the radio on, at the end of the last one, has heard it', () => {
  const { a, heard, out, pass } = set({});
  a.dial('nikos', true), a.play('a');
  const { at } = out[0];
  pass(12_000);
  a.heard('nikos', at);
  assert.deepEqual(heard, []); // it is not over yet
  pass(5000);
  a.heard('nikos', at), a.heard('eleni', at), a.heard('nikos', at + 1);
  assert.deepEqual(heard, [[at, 'nikos']]);
  pass(2 * MIN);
  a.heard('nikos', at);
  assert.equal(heard.length, 1);
});
test('its link is opened while it plays or shortly after, by somebody whose radio is on', () => {
  const { a, opened, out, pass } = set({ link: 'https://althyna.com' }, {});
  a.dial('nikos', true), a.play('a');
  const { at } = out[0];
  a.opened('nikos', at);
  assert.deepEqual(opened, []); // nobody can have seen it yet
  pass(8000);
  a.opened('nikos', at), a.opened('nikos', at), a.opened('eleni', at), a.opened('nikos', at + 1);
  assert.deepEqual(opened, [[at, 'nikos'], [at, 'nikos']]);
  pass(2 * MIN);
  a.opened('nikos', at);
  a.play('b'), pass(8000), a.opened('nikos', out[1].at); // that one has no link
  assert.equal(opened.length, 2);
});
test('a new city server goes on where the one before stopped, and what the database does not know yet is not forgotten', () => {
  const { a, all, out, pass, now } = set({});
  a.dial('nikos', true), a.play('a');
  a.plan(all); // the database is slower than we are
  assert.equal(a.air?.last, out[0].at);
  const next = set({ last: out[0].at, every: 15 });
  next.a.dial('nikos', true);
  assert.deepEqual(next.told, [['nikos', '#a', 6000]]); // the one that is on: the page knows it by its first word
  next.pass(14 * MIN);
  assert.equal(next.out.length, 0);
  next.pass(2 * MIN);
  assert.equal(next.out.length, 1);
  assert.ok(now() > 0 && pass);
});
test('what comes next, and when', () => {
  const { a, now } = set({ every: 30, last: 1_000_000_000_000 - 20 * MIN }, { every: 5, last: 1_000_000_000_000 - MIN });
  assert.deepEqual(a.next, { id: 'b', at: now() + 4 * MIN - 6000 }); // when the pages are told, not its first word
  assert.equal(set({ on: false }).a.next, null);
});
