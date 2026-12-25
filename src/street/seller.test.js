// The street seller at the window, without a picture: when he comes, what a yes does, and that he never gets in the way of the children.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';

const nothing = () => null, kept = {};
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: (k) => kept[k] ?? null, setItem: (k, v) => void (kept[k] = v), removeItem: (k) => void delete kept[k] }, document: { createElement: () => ({ getContext: nothing }) }, window: globalThis });
globalThis.location = { search: '?q=high', href: 'http://x/', protocol: 'http:', host: 'x' };
const { Seller, tray } = await import('./seller.js'), { bought } = await import('../game/bought.js'), { Fares } = await import('../game/fares.js'), { driver } = await import('../game/driver.js');

/** An empty street with a cab in its right lane, at a red light. */
function street({ money = 20, red = true, ...fares } = {}) {
  bought.clear();
  const car = { x: 100, z: 50, h: 0.7, v: 0, len: 4.6 }, notes = [], heard = [], seen = [], toasts = [], put = new Set();
  const right = (x, z) => (z - car.z) * Math.cos(car.h) - (x - car.x) * Math.sin(car.h), f = Object.create(Fares.prototype);
  const g = {
    car, clock: { now: 1e12, hour: 12 }, weather: { rain: 0 }, map: {}, cabin: {}, city: { H: () => 0 }, traffic: { cars: [] }, others: { solid: [] }, people: { actors: [], walkers: [] },
    nav: { shut: { on: [] }, nearest: nothing, offRoad: (x, z) => right(x, z) > 2 || right(x, z) < -5 }, record: { note: (...n) => notes.push(n) },
    hud: { choices: (l) => seen.push(l), subtitle: (line, who) => heard.push(`${who}: ${line}`), toast: (t) => toasts.push(t), stats() {} }, sound: { say: (line, voice) => heard.push(voice), preload() {} }, fares: f,
  };
  Object.assign(f, { g, money, done: 3, state: 'free', hush: -5, queue: [], hail: [], talk: {}, stars: [], stuck: () => red, ride: null, ...fares });
  Object.defineProperty(f, 'turning', { value: false });
  const st = { g, things: { put: (name) => (put.add(name), { name }), set() {}, drop: (t) => put.delete(t.name) }, places: { clear: () => true }, folk: { hold: { who: new Set() } }, sounds: { once() {} } }, seller = (st.seller = new Seller(st));
  const go = (secs, v = 0) => { for (let i = 0; i < secs * 20; i++) (car.v = v), (g.clock.now += 50), (f.hush -= 0.05), seller.update(0.05, true); };
  seller.shift = 500;
  return { st, g, f, car, seller, notes, heard, seen, toasts, put, go };
}

test('he walks up to the window, says what it costs, and a yes takes the money and leaves the thing in the cab', () => {
  const s = street();
  s.go(12);
  assert.equal(s.seller.step, 'ask');
  const [him] = s.seller.who, c = Math.cos(s.car.h), n = Math.sin(s.car.h), u = (him.x - s.car.x) * c + (him.z - s.car.z) * n, v = (him.z - s.car.z) * c - (him.x - s.car.x) * n;
  assert.ok(Math.hypot(u - 1.1, v + 1.45) < 0.4, `${u.toFixed(2)} ahead, ${v.toFixed(2)} to the right`);
  assert.deepEqual([s.heard[0], s.seen.at(-1)], ['Πλανόδιος: Δεντράκι; Τρία ευρώ. Μυρίζει πεύκο, έτσι γράφει.', [['Το παίρνω, 3 €'], ['Όχι, ευχαριστώ']]]);
  assert.equal(s.seller.answer(0), true);
  assert.deepEqual([s.f.money, bought.has.has('tree'), s.toasts, s.notes, s.seen.at(-1), s.seller.answer(0)], [17, true, ['Δεντράκι: −3 €'], [['seller', { ware: 'tree', yes: true }]], null, false]);
  s.go(60);
  assert.deepEqual([s.seller.who, s.seller.step, [...s.put], s.g.people.actors, s.st.folk.hold.who.size], [[], null, [], [], 0], 'and he is gone with his tray');
  s.go(200);
  assert.equal(s.notes.length, 1, 'not again so soon');
  s.go(60);
  assert.equal(s.seller.ware, 'magnet', 'but later, with something else');
  assert.ok(s.seller.step);
});
test('he stays away from a cab that has no money for it, that only stands there, or that has it all', () => {
  for (const s of [street({ money: 2 }), street({ red: false }), street({ done: 0 }), street({ ride: { repair: { part: 'brakes', yes: true }, t: 60, dest: { x: 9e3, z: 0, px: 9e3, pz: 0 } }, state: 'ride' })]) s.go(30), assert.equal(s.seller.who.length, 0);
  const all = street();
  for (const id of ['tree', 'magnet', 'dog']) bought.add(id);
  all.go(30), assert.equal(all.seller.who.length, 0);
});
test('he waits while the children sing, and lets the police work', () => {
  const s = street();
  s.st.kalanta = { step: 'sing' };
  s.go(10), assert.equal(s.seller.who.length, 0);
  s.st.kalanta.step = null, s.st.police = { holds: true };
  s.go(10), assert.equal(s.seller.who.length, 0);
  s.st.police.holds = false;
  s.go(3), assert.equal(s.seller.who.length, 1);
});
test('a no, no answer, and driving off cost nothing and are told apart', () => {
  const no = street();
  no.go(12), no.seller.answer(1);
  assert.deepEqual([no.f.money, bought.nos, no.notes], [20, { tree: 1 }, [['seller', { ware: 'tree', yes: false }]]]);
  const late = street();
  late.go(26);
  assert.deepEqual([late.f.money, late.notes], [20, [['seller', { ware: 'tree', yes: false, late: true }]]]);
  const left = street();
  left.go(12), left.go(1, 5);
  assert.deepEqual([left.f.money, left.notes, left.seen.at(-1), left.seller.step], [20, [['seller', { ware: 'tree', left: true }]], null, 'go']);
});
test('the magnet is for whoever sits at the wheel, and his voice is not that of the passenger', () => {
  const s = street({ money: 5, ride: { t: 60, p: { voice: 'stavros' }, dest: { x: 9e3, z: 0, px: 9e3, pz: 0 } }, state: 'ride' });
  bought.add('tree'), (driver.woman = true);
  s.go(12);
  assert.ok(s.heard[0].includes('Μην τρέχεις, μαμά'));
  assert.equal(s.heard[1], 'miltiadis');
  driver.woman = false;
});
test('cars stop for him as for anybody else on the road', () => {
  const s = street(), someone = {};
  s.g.people.walkers.push(someone), s.go(3);
  assert.deepEqual(s.g.traffic.people.walkers, [someone, s.seller.who[0]]);
  s.g.people.others = [1];
  assert.deepEqual(s.g.traffic.people.others, [1]);
});
test('his tray costs little to draw', () => {
  const g = tray();
  assert.ok(g.index.count / 3 < 1500, `${g.index.count / 3} triangles`);
  assert.ok(g.boundingBox.max.y < 0.35 && g.boundingBox.min.y > -0.2);
  assert.ok(THREE.REVISION);
});
