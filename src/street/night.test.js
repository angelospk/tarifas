// The women on Συγγρού and the lamps round Φυλής, without a picture: when they come and go, where they stand, and what a lamp does to the light of the street.
import assert from 'node:assert/strict';
import { test } from 'node:test';

const nothing = () => null;
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: nothing, setItem() {}, removeItem() {} }, document: { createElement: () => ({ getContext: nothing }) }, window: globalThis });
globalThis.location = { search: '?q=high', href: 'http://x/', protocol: 'http:', host: 'x' };
const { Night, doorLamp } = await import('./night.js'), { groups, LANE, ROOM } = await import('./late.js'), { momentOf } = await import('../game/clock.js');

const DAY = 9000;
/** One long straight side road, along which the groups of the night stand, with these parked cars and customers. */
function street({ hour = 23, seen = false, k = 1, cars = [], hail = [], detail = 'on' } = {}) {
  const at = { hour }, q = groups(DAY)[4], put = new Set(), folk = new Set(), e = { name: 1, len: 4000, hw: 4 };
  // s: metres along it, counted from 2000 before the place of the group
  const on = (s, w = 0) => [q.x + q.dx * (s - 2000) - q.dz * w, q.z + q.dz * (s - 2000) + q.dx * w], along = (x, z) => (x - q.x) * q.dx + (z - q.z) * q.dz + 2000;
  const chunks = new Map(), g = {
    clock: { get hour() { return at.hour; }, get moment() { return momentOf(at.hour < 12 ? DAY + 1 : DAY, at.hour); } }, car: { x: q.x - q.dx * 120, z: q.z - q.dz * 120 }, weather: { rain: 0 },
    nav: { names: [null, ['Πάροδος Συγγρού']], nearest: (x, z, r, ok) => { const s = along(x, z), [px, pz] = on(s); return ok(e) && Math.hypot(px - x, pz - z) < r ? { e, s, x: px, z: pz } : null; }, offRoad: () => true },
    people: { actors: [], others: [], path: () => [5, 3995, 0.5, 1.9], side: (_, s, sgn, behind) => [...on(s, e.hw + behind), q.dx, q.dz] },
    fares: { hail: hail.map((s) => { const [x, z] = on(s, 4.4); return { x, z }; }) }, city: { H: () => 0, version: 1, chunks, around: () => [{ detail }] },
  };
  const st = { g, k, closed: { seen: () => seen }, places: { clear: () => true, cars: () => cars.map((s) => { const [x, z] = on(s, 2.9); return { x, z }; }) }, folk: { add: (_, x, z, y, h, o) => { const w = { ...o, x, z, y }; return folk.add(w), w; }, drop: (w) => folk.delete(w) },
    things: { put: (name, x, y, z, h, o) => { const t = { name, x, y, z, h, ...o }; return put.add(t), t; }, paint() {}, drop: (t) => put.delete(t) } };
  const night = new Night(st), go = (secs = 2) => { for (let i = 0; i < secs * 20; i++) (g.people.others.length = 0), night.update(0.05, true); };
  return { night, g, at, q, go, along, put, folk, chunks, n: () => night.here.size };
}

test('they come at night and are gone by day, and never before the eyes of the driver', () => {
  const s = street();
  s.go();
  assert.equal(s.n(), 1);
  assert.ok(s.g.people.actors.length + s.folk.size >= 1);
  assert.ok(s.g.people.others.length >= 1); // passers-by walk round them
  s.at.hour = 6;
  s.go();
  assert.deepEqual([s.n(), s.g.people.actors.length, s.folk.size, s.put.size], [0, 0, 0, 0]);
  for (const o of [{ hour: 15 }, { seen: true }, { detail: 'loading' }]) { const t = street(o); t.go(); assert.equal(t.n(), 0, JSON.stringify(o)); }
});

test('nobody of them waves, and none stands where somebody hails a cab', () => {
  const s = street({ hail: [2000] });
  s.go(5);
  const [{ who }] = s.night.here.values();
  for (const p of who) assert.ok(!p.wave && !p.hail && Math.abs(s.along(p.x, p.z) - 2000) > ROOM - 5);
  assert.ok(s.night.near(who[0].x + 20, who[0].z) && !s.night.near(who[0].x + 80, who[0].z));
});

test('where cars are parked all along, they stand where there is a gap', () => {
  const cars = []; // bumper to bumper, but for a crossing
  for (let c = 1800; c < 2200; c += 5.4) if (c < 2030 || c > 2052) cars.push(c);
  const s = street({ cars });
  s.go();
  const [{ who }] = s.night.here.values(), at = s.along(who[0].x, who[0].z);
  assert.ok(at > 2035 && at < 2052, `${at}`);
});

test('they do not come and go in turns where the nearest gap is far from their place', () => {
  const cars = [];
  for (let c = 1800; c < 2200; c += 5.4) if (c < 2065) cars.push(c); // free kerb only 80 metres further on
  const s = street({ cars });
  s.go();
  const [{ who }] = s.night.here.values();
  assert.ok(s.along(who[0].x, who[0].z) > 2070);
  for (const d of [168, 150, 120]) (s.g.car.x = s.q.x - s.q.dx * d), (s.g.car.z = s.q.z - s.q.dz * d), s.go(), assert.equal([...s.night.here.values()][0]?.who[0], who[0]);
});

test('a weak machine draws one instead of two', () => {
  for (const k of [1, 0.4]) {
    const s = street({ k });
    s.go(1);
    s.night.go(s.q.n), (s.night.all = [{ ...s.q, many: 2, phone: false, walks: false }]), s.go(1);
    assert.equal(s.g.people.actors.length, k < 0.45 ? 1 : 2);
  }
});

test('one alone walks up and down and never far', () => {
  const s = street();
  s.go(0.1), s.night.go(s.q.n), (s.night.all = [{ ...s.q, many: 1, phone: false, walks: true }]);
  let far = 0, least = Infinity, most = -Infinity;
  for (let i = 0; i < 120; i++) { s.go(1); const [p] = s.g.people.actors, a = s.along(p.x, p.z); (least = Math.min(least, a)), (most = Math.max(most, a)), (far = Math.max(far, most - least)); }
  assert.ok(far > 3 && far < 5.5, `${far}`);
});

test('a lamp lights the street while it is on, and only then', () => {
  assert.ok(doorLamp().attributes.position.count < 600);
  const s = street(), doors = [], glows = [1, 2, 3, 4, 5, 6, 7]; // a window that was there before
  for (let k = 1; k < LANE.length; k++) for (let t = 0; t < 1; t += 0.1) doors.push(LANE[k - 1][0] + (LANE[k][0] - LANE[k - 1][0]) * t + 6, 90, LANE[k - 1][1] + (LANE[k][1] - LANE[k - 1][1]) * t, -1, 0, 1);
  s.chunks.set('a', { detail: 'on', d: { doors: Float32Array.from(doors), glows } });
  s.go();
  const lamps = [...s.put].filter((t) => t.name === 'doorLamp'), sum = () => glows.slice(7).reduce((a, v, k) => a + (k % 7 > 3 ? v : 0), 0);
  assert.ok(lamps.length > 8 && lamps.length < 50, `${lamps.length}`);
  assert.equal(glows.length, 7 + 7 * lamps.length);
  assert.ok(lamps.every((l) => l.lit === 1) && sum() > 0 && s.g.city.version > 1);
  s.at.hour = 13;
  const was = s.g.city.version;
  s.go();
  assert.ok(lamps.every((l) => l.lit === 0) && sum() === 0 && s.g.city.version === was + 1); // all at once, or the light of the street would be made anew for each
  s.chunks.clear(), s.g.city.version++;
  s.go();
  assert.equal([...s.put].filter((t) => t.name === 'doorLamp').length, 0);
});
