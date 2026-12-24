// A wheel that nobody holds, on the real streets.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Nav } from '../game/nav.js';
import { Car } from './drive.js';
import { along, straighten } from './help.js';

const nav = new Nav().read(JSON.parse(readFileSync(new URL('../../public/map/graph.json', import.meta.url), 'utf8')), null), flat = { H: () => 0, around: () => [] };
const roads = nav.edges.filter((e) => e.main && e.cls < 5 && e.len > 50);
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Puts a cab into the lane of some street, off its line by so many degrees as after a turn, and lets go of the wheel. How many are still on the road, so many metres on? */
function release({ off, v = 9.7, metres = 40, help, n = 400 }) {
  const rnd = dice(5);
  let on = 0, straight = 0;
  for (let i = 0; i < n; i++) {
    const e = roads[Math.floor(rnd() * roads.length)], s = 5 + rnd() * 5, side = e.fwd[Math.floor(rnd() * e.fwd.length)], [x, z, dx, dz] = nav.at(e, s, 1), car = new Car(flat, nav);
    car.place(x - dz * side, z + dx * side, Math.atan2(dz, dx) + (rnd() < 0.5 ? -1 : 1) * (off * Math.PI) / 180);
    car.v = v;
    let worst = -99;
    while (car.travel < Math.min(metres, e.len - s - 5)) {
      car.update(0.033, { gas: car.v < v ? 0.5 : 0, brake: 0, steer: help ? straighten(nav, car) : 0 }, 0, []);
      const q = nav.nearest(car.x, car.z, 40, (o) => o === e);
      worst = Math.max(worst, q ? q.d - e.hw : 99);
    }
    if (worst < -0.9) on++;
    const a = along(nav, car);
    if (a && Math.abs(Math.sin(car.h - Math.atan2(...nav.at(a.e, a.s, 1).slice(2).reverse()))) < 0.12) straight++;
  }
  return { on: on / n, straight: straight / n };
}


const free = [5, 12, 20, 30].map((off) => release({ off })), helped = [5, 12, 20, 30].map((off) => release({ off, help: true }));
test('a cab that comes out of a turn a bit crooked stays on the road, and by itself it does not', () => {
  assert.ok(free[1].on < 0.1 && free[2].on < 0.05, JSON.stringify(free));
  assert.ok(helped[0].on > 0.9 && helped[1].on > 0.85 && helped[2].on > 0.75, JSON.stringify(helped));
  assert.ok(helped.every((r) => r.straight > 0.95), JSON.stringify(helped));
});
test('at 58 km/h as well, without swinging to and fro', () => {
  const r = release({ off: 8, v: 16, metres: 80, help: true });
  assert.ok(r.on > 0.85 && r.straight > 0.95, JSON.stringify(r));
});
test('it leaves the wheel alone where they turn into another street, on a square, while they stand and backwards', () => {
  const e = roads.find((o) => o.len > 80 && o.pts.length === 2), [x, z, dx, dz] = nav.at(e, 40, 1), h = Math.atan2(dz, dx), at = (o) => straighten({ hash: { query: () => [{ e, k: 1 }] }, at: nav.at }, { x, z, h: h + 0.3, v: 8, ...o });
  assert.ok(at({}) < -0.1);
  for (const o of [{ h: h + 0.8 }, { v: 1 }, { v: -4 }, { x: x - dz * (e.hw + 3), z: z + dx * (e.hw + 3) }]) assert.equal(at(o), 0, JSON.stringify(o));
});
test('without gas it slows down like a cab with an engine, and rolls on as before where nobody asked for help', () => {
  const roll = (ease) => {
    const car = new Car(flat, nav);
    car.place(0, 0, 0), (car.v = 13.9);
    for (let t = 0; t < 4; t += 0.033) car.update(0.033, { gas: 0, brake: 0, steer: 0, ease }, 0, []);
    return car.v * 3.6;
  };
  assert.ok(roll(true) < 22 && roll(true) > 15, `${roll(true)}`);
  assert.ok(roll(false) > 44, `${roll(false)}`);
});
