import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';

// what the modules want of a browser before they load
const G = globalThis;
G.location ??= new URL('http://localhost/?q=light');
G.localStorage ??= { getItem: () => null, setItem() {} };
G.matchMedia ??= () => ({ matches: false, addEventListener() {} });
G.document ??= { createElement: () => ({ style: {}, getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ data: new Uint8ClampedArray(4 << 20), addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) }) }) };
let People, nav, seed = 5;
before(async () => {
  Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647; // the same people every time
  const { Nav } = await import('../game/nav.js'), read = (f) => JSON.parse(readFileSync(new URL(`../../public/map/${f}.json`, import.meta.url), 'utf8'));
  ({ People } = await import('./people.js'));
  nav = new Nav().read(read('graph'), null).serve(read('stops'));
});
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** People around a cab that stands by the road, with a tree every eight metres. each(person, before, dt): every one, in every picture. */
function crowd(x, z, { count = 60, secs = 40, dt = 1 / 30, rain = 0 }, each) {
  const at = nav.nearest(x, z, 300, (e) => e.main && e.cls < 4), me = { x: at.x, z: at.z, h: 0, v: 0, len: 4.4, hw: 0.9 }, solid = [], done = new Set();
  const P = new People({ add() {} }, { lit: (n, m) => m }, { H: () => 0, around: () => [{ solid }] }, nav, count), was = new Map();
  P.traffic = { time: 0, cars: [], cabs: [] };
  for (const { e } of nav.hash.query(at.x - 210, at.z - 210, at.x + 210, at.z + 210)) {
    if (e.cls > 4 || done.has(e)) continue;
    done.add(e);
    for (const s of [1, -1]) if (P.path(e, s)) for (let q = 4; q < e.len; q += 8) { const [tx, tz] = P.spot(e, s, q, 0.15 + 0.5 * Math.random()); solid.push(tx, tz, 0.25); }
  }
  for (let t = 0; t < secs; t += dt) {
    P.traffic.time += dt;
    P.update(dt, me, rain);
    for (const p of P.walkers) {
      const w = was.get(p), v = w ? Math.hypot(p.x - w.x, p.z - w.z) / dt : 0;
      if (w) each(p, w, v, dt, P);
      was.set(p, { x: p.x, z: p.z, h: p.h, v, mode: p.mode });
    }
  }
  return P;
}

for (const dt of [1 / 60, 1 / 20])
  test(`people walk where they are facing, at their own speed, and not on the road (${Math.round(1 / dt)} pictures a second)`, () => {
    const sum = { all: 0, aside: 0, jolt: 0, spin: 0, walk: 0, fast: 0, road: 0, close: 0, crossed: 0 };
    seed = 5;
    const P = crowd(-700, -600, { dt }, (p, w, v, _, { walkers, spot }) => {
      sum.all++;
      if (v > 0.3 && Math.abs(wrap(Math.atan2(p.z - w.z, p.x - w.x) - p.h)) > 0.5) sum.aside++;
      if (Math.abs(v - w.v) > 1) sum.jolt++;
      if (Math.abs(wrap(p.h - w.h)) / dt > 5.5) sum.spin++;
      if (p.mode === 'cross' && w.mode !== 'cross' && p.link.cross) sum.crossed++;
      if (walkers.some((o) => o !== p && Math.hypot(o.x - p.x, o.z - p.z) < 0.3)) sum.close++;
      if (p.mode !== 'walk') return;
      (sum.walk += 1), (sum.fast += v / p.v);
      const c = nav.at(p.e, p.s, 1), [, , ax, az] = spot.call({ nav, path: () => [0, p.e.len] }, p.e, p.sgn, p.s, 0);
      if (p.sgn * ((p.z - c[1]) * ax - (p.x - c[0]) * az) < p.e.hw - 0.15) sum.road++;
    });
    const part = (n, of = sum.all) => n / of, say = JSON.stringify(sum);
    assert.equal(P.walkers.length, 60);
    assert.ok(part(sum.aside) < 0.001, `sideways: ${say}`);
    assert.ok(part(sum.jolt) < 0.004 && part(sum.spin) < 0.001, `jolts: ${say}`);
    assert.ok(part(sum.fast, sum.walk) > 0.9 && part(sum.fast, sum.walk) < 1.1, `speed: ${say}`);
    assert.ok(part(sum.road, sum.walk) < 0.001, `on the road: ${say}`);
    assert.ok(part(sum.close) < 0.03, `inside one another: ${say}`);
    assert.ok(sum.crossed > 5, `some cross: ${say}`);
  });
test('who walks along the border goes on when the southern suburbs come, and when they go', async () => {
  const { atOnce } = await import('../breathe.js'), { join, part } = await import('../game/south.js'), read = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}.json`, import.meta.url), 'utf8'));
  const { Nav } = await import('../game/nav.js'), own = new Nav().read(read('map/graph'), null), g = read('south/graph'), places = read('south/places');
  seed = 5;
  for (const [i, t] of g.now.edges.filter((_, k) => k % 12 === 0)) {
    const [x, z] = own.at(own.edges[i], own.edges[i].len / 2), me = { x, z, h: 0, v: 0, len: 4.4, hw: 0.9 }, P = new People({ add() {} }, { lit: (n, m) => m }, { H: () => 0, around: () => [] }, own, 60);
    P.traffic = { time: 0, cars: [], cabs: [] };
    const walk = () => { for (let k = 0; k < 60; k++) (P.traffic.time += 0.05), P.update(0.05, me, 0); assert.ok(P.walkers.length > 30, `${P.walkers.length} at ${x}, ${z}`); };
    walk(), atOnce(join(own, g, places)), walk(), part(own), walk();
  }
});
