import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atOnce } from '../breathe.js';
import { momentOf } from './clock.js';
import { Flow } from './flow.js';
import { Nav } from './nav.js';
import { Shut, MARCHES, MARKETS } from './shut.js';
import { join, other, part } from './south.js';
import { Way } from './way.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}.json`, import.meta.url), 'utf8'));
const G = read('map/graph'), S = read('south/graph'), P = () => read('map/places'), stops = read('map/stops'), centre = () => new Nav().read({ ...G, names: [...G.names] }, P()).serve(stops);
const joined = () => atOnce(join(centre(), S, read('south/places'), read('south/stops')));

/** Everything a network knows, without the objects that point at each other. */
function facts(nav) {
  const stop = (s) => s && `${s.e.i} ${s.dir} ${s.s.toFixed(3)} ${s.node} ${s.cl} ${s.ph} ${s.m.toFixed(2)} ${s.zebra} ${s.way.map(([e, d]) => e.i * d).join()}`, o = (l) => l?.map((q) => `${q.e.i} ${q.dir} ${q.to}`).join();
  return {
    names: nav.names,
    nodes: nav.nodes.map((n) => [n.x, n.z, n.cl, n.axis, n.hw, n.deg, n.cross, n.split, o(n.out), n.all?.map((e) => e.i).join(), o(n.buses)].join('|')),
    edges: nav.edges.map((e) => JSON.stringify({ ...e, ways: undefined, stop: [stop(e.stop?.[1]), stop(e.stop?.[-1])] })),
    stops: nav.stops.map(stop).sort(),
    cells: [...nav.hash.m].map(([k, l]) => `${k}: ${l.map((v) => `${v.e.i}.${v.k}`).join(' ')}`).sort(),
    halts: [...nav.halts].map(([k, l]) => k + JSON.stringify(l)).sort(),
    places: Object.entries(nav.places).map(([k, l]) => k + l.length), churches: nav.churches,
  };
}
const same = (a, b) => { for (const k in a) { assert.equal(a[k].length, b[k].length, k); const i = a[k].findIndex((v, i) => JSON.stringify(v) !== JSON.stringify(b[k][i])); assert.equal(i, -1, `${k} ${i}: ${a[k][i]} / ${b[k][i]}`); } };

test('the south was made for the centre that is here', () => {
  assert.deepEqual(S.after, [G.names.length, G.nodes.length, G.edges.length]);
});

test('what joins a network in use is the network that a map of both would give', () => {
  const g = { ...G, names: [...G.names, ...S.names], nodes: [...G.nodes, ...S.nodes], edges: [...G.edges, ...S.edges] };
  for (const [i, t] of S.now.nodes) g.nodes[i] = t;
  for (const [i, t] of S.now.edges) g.edges[i] = t;
  const a = facts(new Nav().read(g, P()).serve([])), b = facts(joined());
  for (const f of [a, b]) delete f.halts, delete f.places, delete f.churches;
  same(a, b);
});

test('and when it leaves nothing is left of it', () => {
  const nav = centre(), was = facts(nav);
  atOnce(join(nav, S, read('south/places'), read('south/stops')));
  part(nav);
  same(was, facts(nav));
  atOnce(join(nav, S, read('south/places'), read('south/stops'))); // and it can come again
  same(facts(joined()), facts(nav));
});

test('away from the border the centre is what it was: lights, lanes, corners, closed streets', () => {
  const a = centre(), b = joined(), is = other(b.south, b.nodes), A = facts(a), B = facts(b);
  let seen = 0;
  for (const e of b.edges.slice(0, a.edges.length)) {
    const [x, z] = e.pts[0];
    if (is(e)) { assert.ok(x < -4000 || z > 2800, `${e.i} at ${x}, ${z}`); continue; }
    assert.equal(A.edges[e.i], B.edges[e.i]), seen++;
  }
  assert.ok(seen > a.edges.length - 700, `${seen} of ${a.edges.length}`);
  const closed = (nav) => { const all = []; for (let day = 9000; day < 9060; day++) { const s = new Shut(nav); s.set(momentOf(day, 6)); all.push(...s.today.map((o) => o.where + [...o.edges].map((e) => e.i))); } return [...new Set(all)].sort(); };
  assert.deepEqual(closed(a), closed(b));
  assert.ok(closed(a).length === MARKETS.length + MARCHES.length);
});

test('there is a way from Syntagma to Piraeus and to Glyfada, and back', () => {
  const nav = joined(), ways = new Way(nav, []), at = ([x, z]) => nav.nearest(x, z, 200, (e) => e.main && e.cls < 5), S = [60, 20];
  for (const [there, km] of [[[-8020, 2950], 11], [[1050, 12300], 15]]) for (const [from, to] of [[S, there], [there, S]]) {
    const a = at(from), b = at(to), legs = ways.route(a, 0, { ...b, x: b.x, z: b.z }), long = legs.reduce((s, l) => s + l.e.len, 0) / 1000;
    assert.ok(Math.abs(long - km) < 3, `${long} km`);
  }
});

test('the traffic finds its way over the border, and forgets it again', () => {
  const nav = centre(), flow = new Flow(nav, 40), count = () => [flow.open.size, flow.far[0].size, flow.far[1].size];
  flow.leads(nav.edges[0], 1), flow.reach(nav.edges[0], 1, false);
  const was = count(), me = { x: -3500, z: 3300, h: 0, v: 0, fresh: true };
  atOnce(join(nav, S, read('south/places'), read('south/stops')));
  atOnce(flow.renew(other(nav.south, nav.nodes)));
  assert.ok(flow.open.size > was[0] * 1.3);
  let crossed = 0;
  for (let k = 0; k < 900; k++) (flow.time += 0.1), flow.fill([me], 13), flow.step(0.1, [me], 0), (me.fresh = false), (crossed += flow.cars.some((c) => c.route[c.i].e?.i >= nav.south.edges));
  assert.ok(flow.cars.length > 15 && crossed > 100, `${flow.cars.length} cars, ${crossed}`);
  const is = other(nav.south, nav.nodes);
  flow.clear();
  part(nav), atOnce(flow.renew(is));
  assert.deepEqual(count(), was);
});
