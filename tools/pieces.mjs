// Cuts the map of public/map into the pieces that a page loads while somebody drives: src/game/pieces.js says which there are. Before the site is built, and before `npm run dev`.
// The whole map stays where it is: this, the city server, the tests and the big map in /admin read it from there, and whoever makes it need not know of any pieces.
//   usage: node tools/pieces.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../public/map/${f}.json`, import.meta.url), 'utf8'));
Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false }), location: new URL('http://localhost/?q=light') }); // some of what is read here thinks it is in a page
const { Flow } = await import('../src/game/flow.js'), { LONG, square, toSteps } = await import('../src/game/pieces.js'), { Nav } = await import('../src/game/nav.js');
const { dressed } = await import('../src/street/xmas.js'), { closing } = await import('../src/game/shut.js'), { SPOTS } = await import('../src/game/check.js');

const dm = (v) => Math.round(v * 10), mm = (v) => Math.round(v * 1000) / 1000;
/** A list by whatever `key` says about each. */
function by(list, key) {
  const out = new Map();
  for (const v of list) { const k = key(v); out.has(k) ? out.get(k).push(v) : out.set(k, [v]); }
  return out;
}

/** The files, by name. nav: all of the map, as Nav reads it. g, p, halts: graph.json, places.json and stops.json. */
export function cut(g, p, halts) {
  const nav = new Nav().read(g, p).serve(halts), flow = new Flow(nav, 0), files = new Map(), of = (n) => nav.names[n]?.[0];
  flow.leads(nav.edges[0], 1), flow.reach(nav.edges[0], 1); // works them out for all
  const numbers = (l) => [...new Set(l)].sort((a, b) => a - b), named = (l) => { const all = numbers(l); return [toSteps(all), all.map((n) => nav.names[n][0]), all.map((n) => nav.names[n][1])]; };
  const bits = (e, has) => (has(e.i) ? 1 : 0) + (has(-1 - e.i) ? 2 : 0);

  /** Some of the streets, in columns. */
  const pack = (list) => {
    const nodes = numbers(list.flatMap((e) => [e.a, e.b])), at = new Map(nodes.map((n, k) => [n, k])), N = nodes.map((n) => nav.nodes[n]);
    const names = numbers(list.map((e) => e.name)), raw = list.map((e) => g.edges[e.i]), sides = list.map((e, k) => e.sides.map((P, m) => P && raw[k][12].slice(m * 4, m * 4 + 4)));
    const col = (f) => list.map((e, k) => f(e, raw[k]));
    return {
      names: named(names),
      n: toSteps(nodes), x: toSteps(N.map((n) => dm(n.x))), z: toSteps(N.map((n) => dm(n.z))), w: N.map((n) => dm(n.hw)), deg: N.map((n) => n.deg || 0),
      lights: N.flatMap((n, k) => (n.cl ? [[k, n.cl, n.axis, n.cross ? 1 : 0, ...(n.split ? [n.split] : [])]] : [])),
      i: toSteps(list.map((e) => e.i)), a: col((e) => at.get(e.a)), b: col((e) => at.get(e.b) - at.get(e.a)), cls: col((e) => e.cls), name: col((e) => names.indexOf(e.name)), one: col((e) => e.one), hw: col((e, r) => r[5]),
      speed: col((e) => e.speed), main: col((e) => e.main), lanes: col((e) => e.lanes), walk: col((e, r) => r[10] ?? 15), park: col((e, r) => r[11] || 0), own: col((e, r) => r[13] || 0),
      bends: col((e, r) => r[9].length / 2 - 2), p: raw.flatMap((r) => r[9].slice(2, -2).map((v, k) => v - r[9][k])),
      has: sides.map(([a, b]) => (a ? 1 : 0) + (b ? 2 : 0)), sides: sides.flat(2).filter((v) => v !== null),
      stops: list.flatMap((e, k) => Object.entries(e.stop || {}).map(([dir, o]) => [k, +dir, mm(o.s), o.cl, o.ph])),
      open: col((e) => bits(e, (k) => flow.open.has(k))),
      far: flow.far.map((far) => { const all = list.flatMap((e, k) => [e.i, -1 - e.i].flatMap((key, back) => (far.get(key) ? [[k, back, Math.ceil(far.get(key))]] : []))); return [toSteps(all.map((r) => r[0])), all.map((r) => r[1]), all.map((r) => r[2])]; }),
      halts: list.flatMap((e, k) => [e.i, -1 - e.i].flatMap((key, back) => (nav.halts.get(key) || []).map((h) => [k, back, dm(back ? e.len - h.s : h.s), dm(h.x), dm(h.z), (h.bus ? 1 : 0) + (h.wired ? 2 : 0)]))),
    };
  };

  // what is known by its number or its name, wherever the cab is
  const first = new Set([...closing(nav), ...dressed(nav), ...SPOTS.map((_, n) => nav.checks.place(0, n, 0, 0)?.e).filter(Boolean)]), at = [];
  for (const { rail } of nav.trams?.lines || []) for (let s = 0; s < rail.len; s += 2) { // its poles stand clear of these (src/world/tram.js), all along the line
    const [x, z] = rail.at(s, at);
    for (const { e } of nav.hash.query(x - 24, z - 24, x + 24, z + 24)) if (e.cls < 5 && !first.has(e) && nav.nearest(x, z, e.hw + 12, (q) => q === e)) first.add(e);
  }
  const mid = (e) => nav.at(e, e.len / 2), wide = (e) => e.cls < 4 || e.len > LONG, rest = nav.edges.filter((e) => !first.has(e)), index = {};
  for (const [kind, list] of [['wide', rest.filter(wide)], ['side', rest.filter((e) => !wide(e))]]) {
    const all = by(list, (e) => square(kind, ...mid(e)));
    index[kind] = [...all.keys()];
    for (const [k, l] of all) files.set(`${kind}/${k}`, pack(l));
  }
  // [name, number, x, z, street, x and z of the door], those in through streets first: beginners are not sent into the side streets
  const doors = by(p.addresses, (a) => square('doors', a[2] / 10, a[3] / 10));
  index.doors = [...doors].map(([k, l]) => {
    const [big, small] = [true, false].map((v) => l.filter((a) => nav.edges[a[4]].cls < 4 === v)), all = [...big, ...small], names = numbers(all.map((a) => a[0]));
    files.set(`doors/${k}`, { names: named(names), big: big.length, name: all.map((a) => names.indexOf(a[0])), no: all.map((a) => a[1]), x: toSteps(all.map((a) => a[2])), z: toSteps(all.map((a) => a[3])), e: toSteps(all.map((a) => a[4])), px: all.map((a) => a[5] - a[2]), pz: all.map((a) => a[6] - a[3]) });
    return [k, big.length, all.length];
  });
  files.set('sights', { names: named(p.landmarks.map((l) => l[3])), landmarks: p.landmarks, churches: p.churches });
  files.set('first', {
    edges: nav.edges.length, nodes: nav.nodes.length, named: new Set(nav.edges.filter((e) => e.main && e.name > 0 && e.cls < 5).map((e) => e.name)).size,
    index, boundary: g.boundary, tram: g.tram && { ...g.tram, gates: nav.gates, over: [] }, famous: nav.places.famous, streets: pack([...first].sort((a, b) => a.i - b.i)),
  });
  return files;
}

if (process.argv[1] === import.meta.filename) {
  const began = performance.now(), to = new URL('../public/pieces/', import.meta.url), files = cut(read('graph'), read('places'), read('stops'));
  rmSync(to, { recursive: true, force: true });
  for (const d of ['wide/', 'side/', 'doors/']) mkdirSync(new URL(d, to), { recursive: true });
  let sum = 0;
  for (const [name, v] of files) { const text = JSON.stringify(v); writeFileSync(new URL(name + '.json', to), text), (sum += text.length); }
  console.log(`${files.size} pieces, ${Math.round(sum / 1024)} KB, in ${((performance.now() - began) / 1000).toFixed(1)} s`);
}
