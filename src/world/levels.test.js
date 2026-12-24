// The streets below others, driven through with the real cab, the real traffic and the real map.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Car } from '../cab/drive.js';
import { Flow, USUAL } from '../game/flow.js';
import { Nav } from '../game/nav.js';
import { makeHeight } from '../../tools/geo.mjs';
import { readHeights } from '../../tools/gentle.mjs';
import { apart, floor, laid, SLAB, stand, STEEP, walls, WAYS } from './levels.js';

const map = fileURLToPath(new URL('../../public/map/', import.meta.url)), read = (f) => JSON.parse(readFileSync(`${map}${f}.json`, 'utf8'));
const H = makeHeight(readHeights(`${map}height.bin`)), nav = new Nav().read(read('graph'), null).serve(read('stops')), W = walls(H);
// what stands in the way of a cab: only their walls
const city = { H, around: () => [], rocks: { query: (x0, z0, x1, z1) => W.filter((w) => Math.min(w[0], w[2]) <= x1 && Math.max(w[0], w[2]) >= x0 && Math.min(w[1], w[3]) <= z1 && Math.max(w[1], w[3]) >= z0) } };
const middle = (w) => (w.at[1] + w.at[2]) / 2, deepest = (w) => w.point(middle(w));

test('they run along whole streets of the map, and nobody else joins them below', () => {
  for (const w of WAYS) {
    const mine = nav.edges.filter((e) => e.deck === w);
    assert.ok(mine.length, w.site.name);
    for (const s of [w.at[1], middle(w), w.at[2]]) assert.ok(mine.some((e) => e.pts.slice(1).some(([x, z], i) => { const [px, pz] = w.point(s), [a, b] = e.pts[i], l = Math.hypot(x - a, z - b), t = ((px - a) * (x - a) + (pz - b) * (z - b)) / (l * l); return t > -0.01 && t < 1.01 && Math.abs((px - a) * (z - b) - (pz - b) * (x - a)) / l < 0.2; })), `${w.site.name}: no street at ${s}`);
    for (const e of mine) for (const n of [e.a, e.b]) {
      const { x, z } = nav.nodes[n];
      if (Math.abs(w.height(x, z)) > 0.3) assert.ok(nav.nodes[n].all.every((o) => o.deck === w), `${w.site.name}: a street joins it at ${x},${z}`);
    }
  }
});
test('no ramp is steeper than a street may be, and a lorry fits under the roof', () => {
  for (const w of WAYS) {
    const [a, b, c, d] = w.at;
    for (let s = a; s < d; s += 2) { const [x, z, dx, dz] = w.point(s), up = H(x + dx, z + dz) + w.dy(s + 1) - H(x - dx, z - dz) - w.dy(s - 1); assert.ok(Math.abs(up / 2) < 0.25, `${w.site.name} ${s}: ${up / 2}`); }
    assert.ok((Math.abs(w.deep) / Math.min(b - a, d - c)) * STEEP < 0.13, w.site.name);
    if (w.deep < 0) assert.ok(-w.deep - SLAB > 4.4);
  }
});
test('which floor one is on depends on where one came from', () => {
  for (const w of WAYS) {
    const [x, z] = deepest(w), [rx, rz] = w.point((w.at[0] + w.at[1]) / 2);
    assert.equal(floor(x, z), null), assert.equal(floor(x, z, w), w), assert.equal(floor(x, z, true), w);
    assert.equal(floor(rx, rz), w, 'where there is no roof there is only one floor');
    const over = { x, z }, below = { x, z, low: true };
    stand(over), stand(below);
    assert.ok(apart(over, below) && below.lev === w.deep && over.lev === 0);
  }
});
/** Drives a cab along these places, as somebody would who looks 7 metres ahead. */
function drive(car, at, len, each) {
  let hit = 0;
  car.onHit = () => hit++;
  for (let s = 0, k = 0; s < len - 8; k++) {
    assert.ok(k < 5000, `it stands at ${car.x.toFixed()},${car.z.toFixed()}`);
    let best = 1e9;
    for (let q = s; q < s + 6; q += 0.25) { const [x, z] = at(q), d = Math.hypot(x - car.x, z - car.z); if (d < best) (best = d), (s = q); }
    const [x, z] = at(Math.min(len, s + 7)), turn = Math.atan2(z - car.z, x - car.x) - car.h;
    car.update(0.03, { gas: car.v < 12 ? 1 : 0, brake: 0, steer: Math.max(-1, Math.min(1, Math.atan2(Math.sin(turn), Math.cos(turn)) * 3)) }, 0, []);
    each?.(car, s);
  }
  return hit;
}
test('a cab drives through below, and another over it', () => {
  for (const w of WAYS) {
    const car = new Car(city, null), [x, z, dx, dz] = w.point(2);
    let low = 0;
    car.place(x, z, Math.atan2(dz, dx));
    assert.equal(drive(car, (s) => w.point(s, (w.lanes?.[1] ?? 0)), w.len, (c, s) => { low = Math.min(low, c.y - H(c.x, c.z)); if (s > w.at[1] + 3 && s < w.at[2] - 3) assert.ok(c.roofed && c.deck === w); }), 0, `${w.site.name}: it runs into something`);
    assert.ok(low < w.deep + 0.5 && !car.deck, `it was ${low} below the ground`);
  }
  // what crosses above
  const all = over();
  assert.ok(all.length, 'nothing does');
  for (const e of all) {
    const car = new Car(city, null), [x, z, dx, dz] = nav.at(e, 1);
    car.place(x, z, Math.atan2(dz, dx));
    assert.equal(drive(car, (s) => nav.at(e, s), e.len, (c) => assert.ok(!c.deck && Math.abs(c.y - H(c.x, c.z)) < 0.6)), 0);
  }
});
/** The streets that cross above them. */
const over = () => nav.edges.filter((e) => e.main && e.cls < 6 && !e.deck && WAYS.some((w) => e.pts.some((q, i) => i && cross(e.pts[i - 1], q, w))));
/** Does the piece from a to b cross the covered part of w? */
function cross(a, b, w) {
  for (let s = w.at[1]; s < w.at[2]; s += 4) {
    const [px, pz] = w.point(s), [qx, qz] = w.point(Math.min(w.at[2], s + 4)), side = (ax, az, bx, bz, x, z) => Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
    if (side(...a, ...b, px, pz) !== side(...a, ...b, qx, qz) && side(px, pz, qx, qz, ...a) !== side(px, pz, qx, qz, ...b)) return true;
  }
  return false;
}
test('its parapets keep a cab from falling in, and its walls keep it in', () => {
  for (const w of WAYS) {
    const s = w.at[1] - 12, [x, z, dx, dz] = w.point(s, w.r + 5), car = new Car(city, null);
    car.place(x, z, Math.atan2(-dx, dz)); // to the left: right across it
    for (let t = 0; t < 4; t += 0.03) car.update(0.03, { gas: 1, brake: 0, steer: 0 }, 0, []);
    assert.equal(car.deck, null, 'it fell');
    const [bx, bz, ex, ez] = w.point(middle(w)), low = new Car(city, null);
    low.place(bx, bz, Math.atan2(ex, -ez)), (low.deck = w);
    for (let t = 0; t < 4; t += 0.03) low.update(0.03, { gas: 1, brake: 0, steer: 0 }, 0, []);
    assert.equal(low.deck, w, 'it went through the wall');
  }
});
test('the others drive below and above without minding each other', () => {
  let seed = 7;
  const real = Math.random;
  Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  try {
    const [x, z] = deepest(WAYS[0]), flow = new Flow(nav, USUAL), me = { x: x + 30, z: z + 30, h: 0, v: 0, fresh: true }, below = new Set(), through = new Set(), above = new Set();
    let both = 0, longest = 0;
    for (let k = 1; k <= 2400; k++) {
      (flow.time = 1000 + k / 10), flow.fill([me], 12), flow.step(0.1, [me], 0);
      const low = [];
      for (const c of flow.cars) {
        const w = WAYS.find((q) => c.route[c.i].deck === q);
        if (w?.double(w.near(c.x, c.z, [], true)[0])) low.push(c), below.add(c), assert.ok(Math.abs(c.lev - w.deep) < 0.1), (longest = Math.max(longest, c.stuck || 0));
        else if (below.has(c) && !c.lev) through.add(c);
        else if (!c.lev && WAYS.some((q) => { const p = q.near(c.x, c.z); return p && q.double(p[0]) && Math.abs(p[1]) < 3; })) above.add(c);
      }
      for (const a of low) for (const c of flow.cars) if (!c.lev && Math.hypot(a.x - c.x, a.z - c.z) < 2) both++;
    }
    assert.ok(through.size > 15 && above.size > 15, `${through.size} came out again, ${above.size} drove over them`);
    assert.ok(both > 0, 'never one above the other');
    assert.ok(longest < 60, `one stood below for ${longest} s`);
  } finally { Math.random = real; }
});
test('the lawn over them is no street, and the street over them is', () => {
  const [w] = WAYS, l = Object.values(w.site.lay).flat()[0], n = l.length / 2, x = l.reduce((a, v, i) => (i % 2 ? a : a + v), 0) / n / 10, z = l.reduce((a, v, i) => (i % 2 ? a + v : a), 0) / n / 10;
  assert.ok(laid(x, z) && nav.offRoad(x, z));
  const e = over()[0], [ox, oz] = nav.at(e, e.len / 2);
  assert.ok(!laid(ox, oz) && !nav.offRoad(ox, oz));
});
