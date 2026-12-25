import test from 'node:test';
import assert from 'node:assert/strict';

const nothing = () => null;
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: nothing, setItem() {}, removeItem() {} }, document: { createElement: () => ({ getContext: nothing }) }, window: globalThis });
globalThis.location = { search: '?q=high', href: 'http://x/', protocol: 'http:', host: 'x' };
const { chosen, dressed, grannyModels, Grannies, outside } = await import('./granny.js'), { look } = await import('../actors/people.js');

/** Doors along a street of 240 m, one every eight metres, looking south. */
const SEATS = Array.from({ length: 30 }, (_, k) => [-7000 + k * 8, 1200, 0, 1]).flat();

test('she is out by day and when it is dry, in summer until late', () => {
  assert.deepEqual([[12, 11, 0], [20, 11, 0], [20, 6, 0], [3, 6, 0], [12, 6, 0.5]].map((a) => outside(...a)), [true, false, true, false, false]);
});

test('few doors have one, never two close by, and none behind a parked car', () => {
  const all = chosen(SEATS);
  assert.ok(all.length === 2 && Math.hypot(all[0].x - all[1].x, all[0].z - all[1].z) > 60);
  assert.deepEqual(chosen(SEATS), all, 'the same ones each time');
  const cars = Array.from({ length: 60 }, (_, k) => [-7000 + k * 4.5, 1204, 0]).flat();
  assert.equal(chosen(SEATS, cars).length, 0);
  assert.equal(chosen(SEATS, cars.map((v, k) => (k % 3 === 1 ? 1190 : v))).length, 2, 'cars behind the house do not matter');
  assert.equal(chosen(undefined).length, 0);
});

test('she wears black, is an old woman and sits on a chair that is as high as she is low', () => {
  for (let n = 0; n < 50; n++) { const w = dressed(look(), n); assert.ok(w.top.r + w.top.g + w.top.b < 0.12 && w.kind[0] < 0.94 && w.size < 0.94); }
  const { plastic, skirt } = grannyModels();
  assert.ok(plastic.boundingBox.min.y > -0.03 && plastic.boundingBox.max.y < 0.95 && plastic.index.count / 3 < 2600, `${plastic.index.count / 3} triangles`);
  assert.ok(skirt.boundingBox.min.y > 0.1 && skirt.index.count / 3 < 1000, `${skirt.index.count / 3} triangles`);
  for (const g of [plastic, skirt]) for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
});

test('she comes out, turns after the cab, goes in when it rains and leaves with her piece of the map; the chair stays out', () => {
  const things = new Set(), folk = new Set(), chunks = new Map([['a', { detail: 'on', d: { seats: SEATS, solid: [] } }]]), weather = { rain: 0 }, clock = { hour: 12 }, car = { x: -6900, z: 1207 }, city = { version: 1, chunks };
  const st = { month: 11, g: { city, car, weather, clock }, places: { clear: () => true, nav: { offRoad: () => true }, y: () => 0, spot() {} },
    things: { put: (name, x, y, z, h) => { const t = { name, x, z, h }; things.add(t); return t; }, drop: (t) => things.delete(t), set() {} }, folk: { add: (pose, x, y, z, h) => { const w = { x, z, h, look: look() }; folk.add(w); return w; }, drop: (w) => folk.delete(w) } };
  const g = new Grannies(st), names = () => [...things].map((t) => t.name).sort().join();
  g.update(0.1, 0);
  assert.equal(names(), 'plastic,plastic,skirt,skirt');
  const q = g.all[0];
  Object.assign(car, { x: q.x + 20, z: q.z + 6 });
  for (let k = 1; k < 60; k++) g.update(0.1, k);
  assert.ok(Math.abs(q.turn + 0.38) < 0.01 && q.who.h === q.skirt.h, `turned by ${q.turn}`);
  weather.rain = 0.6, g.update(0.1, 60);
  assert.deepEqual([names(), folk.size], ['plastic,plastic', 0]);
  weather.rain = 0, g.update(0.1, 90);
  assert.equal(folk.size, 2);
  chunks.clear(), city.version++, g.update(0.1, 91);
  assert.deepEqual([things.size, folk.size, g.of.size], [0, 0, 0]);
});
