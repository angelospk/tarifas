// The southern suburbs, Piraeus to Glyfada, join the street network when somebody drives that way, and leave it again when they are far from there.
// What the centre has keeps its numbers (tools/south.mjs), so whoever is driving goes on as if nothing had happened: at the border some streets go on
// now that ended before, and a few of those were cut at a new junction. Everything that is changed is written down first, so that it can be put back.
import { SOUTHERN, placed } from './doors.js';
import { junction, span } from './nav.js';
import { Decks } from './decks.js';
import { calls } from './lines.js';
import { extend } from './tram.js';

const WEST = -4170, NORTH = 750, EDGE = 2930; // metres: from here on something is different when they are there (south.test.js)
/** Metres from a place to the southern suburbs, 0 inside them. */
export const away = ({ x, z }) => Math.min(Math.hypot(Math.max(0, x - WEST), Math.max(0, NORTH - z)), Math.max(0, EDGE - z));
/** How far a place is from the border, on either side of it. */
export const border = (p) => away(p) || Math.hypot(Math.max(0, WEST - p.x), Math.max(0, p.z - EDGE));

const FAR = 6; // streets: a car may wait for the lights that much before them (Nav.lights)

/** As it is now, with lists of its own. */
const copy = (o) => { const c = { ...o }; for (const k of ['out', 'all', 'buses']) if (c[k]) c[k] = [...c[k]]; if (c.stop) c.stop = { ...c.stop }; return c; };
const back = (o, was) => { for (const k in o) if (!(k in was)) delete o[k]; Object.assign(o, was); };

/** In steps. g: graph.json of the south, p: its places.json, halts: its stops.json, if anybody asks for buses. */
export function* join(nav, g, p, halts) {
  const { names, nodes, edges, hash } = nav, [N, J, E] = g.after, was = new Map(), keep = (o) => was.has(o) || was.set(o, copy(o));
  if (names.length !== N || nodes.length !== J || edges.length !== E) throw new Error('the south was made for another centre');
  nav.south = { names: N, nodes: J, edges: E, was, churches: nav.churches.length, places: {}, halts: null, now: g.now.edges.map(([i]) => i) };
  names.push(...g.names);
  for (const t of g.nodes) nodes.push(junction(t));
  const met = new Set(); // junctions of the centre where something is different
  const meet = (e) => [e.a, e.b].forEach((n) => n < J && (keep(nodes[n]), met.add(n)));
  for (const [i, [, , cl, axis]] of g.now.nodes) keep(nodes[i]), met.add(i), Object.assign(nodes[i], { cl: cl || 0, axis: axis || 0 });
  for (const [i, t] of g.now.edges) {
    const e = edges[i], next = nav.street(i, t);
    keep(e), meet(e), meet(next);
    unlink(nav, e);
    back(e, next);
    nav.link(e);
  }
  for (const [i] of g.now.edges) tidy(nav, edges[i]);
  yield;
  for (const [k, t] of g.edges.entries()) {
    if (k % 100 === 99) yield;
    const e = nav.street(E + k, t);
    meet(e);
    edges.push(nav.link(e));
  }
  yield;
  for (const n of met) settle(nodes[n]);
  yield;
  // the lights there, and those that somebody may wait for in a street that is different now
  const near = new Set(met);
  for (let k = 0, edge = [...met]; k < FAR; k++) edge = edge.flatMap((n) => (nodes[n].all || []).flatMap((e) => [e.a, e.b])).filter((n) => !near.has(n) && near.add(n));
  const lights = new Set([...near].map((n) => nodes[n].cl).filter(Boolean));
  for (let n = J; n < nodes.length; n++) if (nodes[n].cl) lights.add(nodes[n].cl);
  for (const s of nav.stops) if (lights.has(s.cl)) keep(s.e), keep(nodes[s.node]);
  for (let n = 0; n < J; n++) if (lights.has(nodes[n].cl)) near.add(n);
  yield;
  for (const n of near) if (n < J) keep(nodes[n]), nodes[n].all?.forEach((e) => e.i < E && keep(e));
  nav.south.stops = nav.stops;
  yield;
  nav.lights(lights);
  yield;
  nav.churches.push(...(p?.churches || []));
  if (p && nav.places) {
    const more = { addresses: p.addresses, landmarks: p.landmarks, famous: placed(nav, SOUTHERN) };
    for (const k in more) (nav.south.places[k] = nav.places[k].length), more[k].forEach((v) => nav.places[k].push(v));
  }
  if (p) nav.towns = p.towns;
  yield;
  for (const [i, up] of g.lifts || []) edges[i].up = up.map((v) => v / 100);
  if (g.lifts) nav.decks = new Decks(nav);
  yield;
  if (halts) nav.lines = calls(halts);
  if (halts && nav.halts) serve(nav, halts);
  if (g.tram && nav.trams) {
    yield;
    // where it runs over a street of the centre there may be a light now
    for (const [i] of g.tram.over) for (const n of [edges[i].a, edges[i].b]) (n < J && keep(nodes[n])), nodes[n].all.forEach((e) => e.i < E && keep(e));
    nav.south.over = new Set(g.tram.over.map(([i]) => edges[i]).filter((e) => e.i < E));
    yield* extend(g.tram, nav);
  }
  return nav;
}

/** And everything is as it was. */
export function part(nav) {
  const { names, nodes, edges, was, churches, places, stops, halts } = nav.south;
  for (const e of nav.edges.slice(edges)) loosen(nav, e);
  for (const [e] of was) if (e.pts) loosen(nav, e);
  for (const [o, w] of was) back(o, w);
  for (const [e] of was) if (e.pts) for (let k = 1; k < e.pts.length; k++) nav.hash.insert(...span(e.pts[k - 1], e.pts[k]), { e, k });
  for (const [e] of was) if (e.pts) tidy(nav, e);
  nav.edges.length = edges, nav.nodes.length = nodes, nav.names.length = names, nav.churches.length = churches;
  for (const k in places) nav.places[k].length = places[k];
  for (const [k, l] of halts || []) l ? nav.halts.set(k, l) : nav.halts.delete(k);
  nav.stops = stops;
  nav.trams?.cut();
  nav.south = nav.towns = nav.lines = nav.decks = null;
  return nav;
}

/** Tells of a street if it is not in the centre, or not the same there: no car may be in it while the south comes or goes. */
export function other({ edges, was, over }, nodes) {
  const stop = (a, b) => a === b || (!!a && !!b && ['s', 'cl', 'ph', 'node'].every((k) => a[k] === b[k]));
  const street = (e, w) => e.pts === w.pts && [1, -1].every((dir) => stop(e.stop?.[dir], w.stop?.[dir]));
  const corner = (n, w) => ['cl', 'axis', 'deg', 'hw', 'cross', 'split'].every((k) => n[k] === w[k]) && n.all?.length === w.all?.length && !!n.all?.every((e, i) => e === w.all[i]);
  const not = new Set([...was].filter(([o, w]) => !(o.pts ? street : corner)(o, w)).map(([o]) => o));
  over?.forEach((e) => not.add(e));
  return (e) => e.i >= edges || not.has(e) || not.has(nodes[e.a]) || not.has(nodes[e.b]);
}

// ---- one street
function cells({ hash }, e, f) {
  const { s, m } = hash;
  for (let k = 1; k < e.pts.length; k++) {
    const [x0, z0, x1, z1] = span(e.pts[k - 1], e.pts[k]);
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++) for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++) f(m, i * 100003 + j);
  }
}
const loosen = (nav, e) => cells(nav, e, (m, k) => { const l = m.get(k)?.filter((v) => v.e !== e); if (l) l.length ? m.set(k, l) : m.delete(k); });
/** Streets lie in the order of their numbers wherever they are listed. */
const tidy = (nav, e) => cells(nav, e, (m, k) => m.get(k).sort((a, b) => a.e.i - b.e.i || a.k - b.k));
function unlink(nav, e) {
  loosen(nav, e);
  for (const n of [e.a, e.b]) for (const k of ['out', 'all', 'buses']) if (nav.nodes[n][k]) nav.nodes[n][k] = nav.nodes[n][k].filter((o) => (o.e || o) !== e);
}
/** A junction whose streets have come and gone. */
function settle(n) {
  const by = (a, b) => a.e.i - b.e.i || b.dir - a.dir;
  n.out.sort(by), n.buses?.sort(by), n.all.sort((a, b) => a.i - b.i);
  const on = n.all.filter((e) => e.cls < 6);
  if (on.length) (n.deg = on.reduce((s, e) => s + (e.a === e.b ? 2 : 1), 0)), (n.hw = Math.max(...on.map((e) => e.hw)));
  else delete n.deg, (n.hw = 0);
}
/** Stops of the buses, as in Nav.serve. Streets that are different now have a new list. */
export function serve(nav, list) {
  const { halts } = nav, now = new Set(nav.south.now), was = (nav.south.halts = new Map()), clear = (k) => was.has(k) || (was.set(k, halts.get(k)), halts.has(k) && halts.set(k, now.has(k < 0 ? -1 - k : k) ? [] : [...halts.get(k)]));
  for (const i of now) clear(i), clear(-1 - i);
  for (const [i, side] of list) clear(side > 0 ? i : -1 - i);
  nav.serve(list, halts);
  for (const k of was.keys()) if (halts.get(k)?.length === 0) halts.delete(k);
}
