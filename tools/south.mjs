// The southern suburbs, Piraeus to Glyfada: a second sheet of the map, in public/south/, that joins on to the centre in public/map/ without
// changing it. Built with `node tools/build-map.mjs --south`, from the raw data of both and the street network of the centre as it is.
// Whoever knows only the centre loses nothing: every street, junction, name and group of lights there keeps its number, and new ones follow.
import fs from 'node:fs';
import path from 'node:path';
import ClipperLib from 'clipper-lib';
import * as G from './geo.mjs';

/** What one build looks at. */
export const { WHOLE } = G;
// The centre was made from data that ends here (see fetch-osm.mjs): its last row of chunks in the south, and the first column in the west, are half empty.
const LAST = { x: G.toX(23.6855), z: G.toZ(37.9475) };
/** The chunks this sheet has: all that the centre lacks, and those it has only half of. */
export const ours = (i, j) => i >= G.SOUTH.i0 && i < G.SOUTH.i0 + G.SOUTH.ni && j >= G.SOUTH.j0 && j < G.SOUTH.j0 + G.SOUTH.nj && (i <= 0 || j >= G.NCZ - 1);
export const chunkOf = (x, z) => [Math.floor((x - G.X0) / G.CHUNK), Math.floor((z - G.Z0) / G.CHUNK)];
export const isOurs = (x, z) => ours(...chunkOf(x, z));
/** Whether there is any map at a place: the data reaches further out than the chunks. */
export function drawn(x, z) {
  const [i, j] = chunkOf(x, z);
  return (i >= 0 && i < G.CENTRE.ni && j >= 0 && j < G.CENTRE.nj) || ours(i, j);
}
/** Is that a place the centre's data knew about. */
export const known = (x, z) => x > LAST.x && z < LAST.z;

const dm = (v) => Math.round(v * 10);
const at = (p) => dm(p[0]) + ',' + dm(p[1]);

/** Streets of the whole area, renumbered so that the centre's are the ones in its graph.json. `edges` and `nodes` as in build-map.mjs. */
export function join({ base, names, nodes, edges, log }) {
  const count = { same: 0, cut: 0, kept: 0, older: 0, added: 0 };
  const line = (e) => e.pts.map(at).join(' ');
  const free = new Map();
  for (const e of edges) { const k = line(e); free.has(k) ? free.get(k).push(e) : free.set(k, [e]); }
  const old = base.edges.map(([a, b, cls, name, one, hw, speed, main, lanes, flat, walk, park, sides, own = 0], i) => {
    const pts = [];
    for (let k = 0; k < flat.length; k += 2) pts.push([flat[k] / 10, flat[k + 1] / 10]);
    return { i, a, b, pts, cls, name, one, hw: hw / 10, speed, main, lanes, walk: walk / 10, park: park / 10, sides, bus: own & 3, wire: own >> 2, priv: !main, tags: {}, gap: (hw + walk) / 10, len: pts.reduce((l, p, k) => (k ? l + Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0), 0) };
  });
  const place = new Map(), result = old.map((o) => { // which junction of ours is which of the centre's
    const e = free.get(line(o))?.shift();
    if (!e) return null;
    count.same++;
    place.set(e.a, o.a), place.set(e.b, o.b);
    return e;
  });
  const left = new Set([...free.values()].flat()), begins = new Map();
  for (const e of left) { const k = at(e.pts[0]); begins.has(k) ? begins.get(k).push(e) : begins.set(k, [e]); }
  // a street that ran on past the data without a junction, because the side streets out there were not in it: it keeps its number for the end that was known
  const onto = (p, o) => o.pts.some((q, k) => {
    if (!k) return false;
    const r = o.pts[k - 1], dx = q[0] - r[0], dz = q[1] - r[1], t = Math.min(1, Math.max(0, ((p[0] - r[0]) * dx + (p[1] - r[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(r[0] + dx * t - p[0], r[1] + dz * t - p[1]) < 0.2;
  });
  for (const o of old) {
    if (result[o.i] || o.pts.every((p) => known(...p))) continue;
    const chain = [], end = at(o.pts.at(-1));
    for (let p = at(o.pts[0]); chain.length < 40; ) {
      const e = (begins.get(p) || []).find((e) => left.has(e) && !chain.includes(e) && e.pts.every((q) => onto(q, o)));
      if (!e) break;
      chain.push(e), (p = at(e.pts.at(-1)));
      if (p === end) break;
    }
    if (!chain.length || at(chain.at(-1).pts.at(-1)) !== end) continue;
    const first = known(...o.pts[0]), keep = first || !known(...o.pts.at(-1)) ? chain[0] : chain.at(-1);
    result[o.i] = keep;
    left.delete(keep);
    count.cut++;
    // where people and parked cars fit was measured on the whole street: what is left of it has the same width
    Object.assign(keep, { cutFrom: o });
    if (keep === chain[0]) place.set(keep.a, o.a);
    if (keep === chain.at(-1)) place.set(keep.b, o.b);
  }
  // junctions: those of the centre first
  const spots = new Map(base.nodes.map(([x, z], i) => [x + ',' + z, i])), all = base.nodes.map(([x, z, cl, axis]) => ({ x: x / 10, z: z / 10, e: [], ...(cl && { sig: 1, cl, axis }) }));
  const extra = new Map(), group = new Map(); // of lights
  nodes.forEach((n, i) => { const o = all[place.get(i) ?? spots.get(at([n.x, n.z]))]; if (n.sig && o?.sig && !group.has(n.cl)) group.set(n.cl, o.cl); });
  let last = Math.max(...base.nodes.map((n) => n[2] || 0));
  const light = (n, from) => { if (!group.has(from.cl)) group.set(from.cl, ++last); Object.assign(n, { sig: 1, cl: group.get(from.cl), axis: from.axis }); };
  const node = (i) => {
    const n = nodes[i];
    let id = place.get(i) ?? extra.get(i) ?? spots.get(at([n.x, n.z]));
    if (id === undefined) (id = all.length), all.push({ x: n.x, z: n.z, e: [] });
    extra.set(i, id);
    const o = all[id];
    if (n.sig && !o.sig && (id >= base.nodes.length || isOurs(n.x, n.z))) light(o, n);
    return id;
  };
  const words = base.names.map((n) => n.slice()), index = new Map(words.map((n, i) => [n[0], i]));
  const called = (i) => { const n = names[i]; if (!index.has(n[0])) index.set(n[0], words.length), words.push(n); return index.get(n[0]); };
  const mine = (e) => e.pts.every((p) => isOurs(...p));
  const out = old.map((o) => {
    const e = result[o.i];
    if (!e) { count.kept++; return Object.assign(o, { keeps: o.sides, wasMain: o.main }); } // the centre's data was a little older or newer
    const whole = !e.cutFrom && !mine(e);
    // a street that chunks of the centre have drawn stays as wide as they drew it
    Object.assign(e, { i: o.i, name: o.name, a: node(e.a), b: node(e.b) }, !mine(e) && { hw: o.hw, walk: o.walk, park: o.park, gap: o.gap }, whole && { cls: o.cls, one: o.one, speed: o.speed, lanes: o.lanes, bus: o.bus, wire: o.wire });
    e.keeps = whole ? o.sides : undefined;
    e.wasMain = o.main;
    return e;
  });
  for (const e of edges) {
    if (!left.has(e)) continue;
    if (e.pts.every((p) => known(...p))) { count.older++; continue; }
    Object.assign(e, { i: out.length, name: called(e.name), a: node(e.a), b: node(e.b) });
    out.push(e);
    count.added++;
  }
  for (const e of out) all[e.a].e.push(e), all[e.b].e.push(e);
  for (const n of all) n.deg = n.e.filter((e) => e.cls < 6).length;
  log(`joined to the centre: ${count.same} of its ${old.length} streets as they are, ${count.cut} cut at a new junction, ${count.kept} kept without a match, ${count.older} left out for being only in the newer data, ${count.added} added; junctions ${base.nodes.length} + ${all.length - base.nodes.length}, names ${base.names.length} + ${words.length - base.names.length}`);
  return { names: words, nodes: all, edges: out };
}

/** What graph.json of this sheet says: what comes after the centre's own, and what is different there now that streets go on. */
export function sheetOf(full, base) {
  const differ = (list, was) => list.slice(0, was.length).flatMap((v, i) => (JSON.stringify(v) === JSON.stringify(was[i]) ? [] : [[i, v]]));
  return {
    after: [base.names.length, base.nodes.length, base.edges.length],
    names: full.names.slice(base.names.length), nodes: full.nodes.slice(base.nodes.length), edges: full.edges.slice(base.edges.length),
    now: { nodes: differ(full.nodes, base.nodes), edges: differ(full.edges, base.edges) },
    ...(full.tram && { tram: full.tram }),
  };
}

/** Those of the stops that the centre does not have already. Its streets that are different now have their own here. */
export function newStops(all, base, { now }) {
  const at = ([e, side, d]) => [e, side, d].join(), had = new Set(base.map(at)), fresh = new Set(now.edges.map(([i]) => i));
  return all.filter((s) => fresh.has(s[0]) || !had.has(at(s)));
}

/** The sea, as one ring round all of it and the islands in it. The coast is one long line from Keratsini to Voula; it is closed far away. */
export function sea(raw, P) {
  const elements = JSON.parse(fs.readFileSync(path.join(raw, 'coast.json'), 'utf8')).elements, lines = elements.filter((e) => e.tags?.natural === 'coastline').map((e) => e.geometry.map(P));
  const key = (p) => p.map((v) => v.toFixed(3)).join(), chains = [];
  while (lines.length) {
    let c = lines.shift();
    for (let grew = true; grew; ) {
      grew = false;
      for (let i = 0; i < lines.length && !grew; i++) {
        if (key(lines[i][0]) === key(c.at(-1))) (c = c.concat(lines[i].slice(1))), (grew = true);
        else if (key(lines[i].at(-1)) === key(c[0])) (c = lines[i].concat(c.slice(1))), (grew = true);
        if (grew) lines.splice(i, 1);
      }
    }
    chains.push(c);
  }
  const closed = (c) => key(c[0]) === key(c.at(-1)), main = chains.filter((c) => !closed(c)).sort((a, b) => b.length - a.length)[0], FAR = 60000;
  const ways = (test) => elements.filter((e) => e.type === 'way' && e.geometry && test(e.tags || {})).map((e) => ({ pts: e.geometry.map(P), area: e.nodes[0] === e.nodes.at(-1) && e.geometry.length > 3 }));
  return {
    ring: [...main, [main.at(-1)[0], FAR], [-FAR, FAR], [-FAR, main[0][1]]],
    islands: chains.filter(closed).map((c) => c.slice(0, -1)),
    piers: ways((t) => /^(pier|breakwater|groyne|quay)$/.test(t.man_made)),
    marinas: ways((t) => t.leisure === 'marina').filter((w) => w.area).map((w) => w.pts.slice(0, -1)),
    beaches: ways((t) => /^(beach|sand)$/.test(t.natural)).filter((w) => w.area).map((w) => w.pts.slice(0, -1)),
  };
}

const SC = 100, { ptSubject, ptClip } = ClipperLib.PolyType, { ctIntersection, ctDifference } = ClipperLib.ClipType, NZ = ClipperLib.PolyFillType.pftNonZero;
const toC = (r) => { const c = r.map((p) => ({ X: Math.round(p[0] * SC), Y: Math.round(p[1] * SC) })); return ClipperLib.Clipper.Area(c) > 0 ? c : c.reverse(); };
/** The water within a box, as rings in metres that a chunk can take for one of its surfaces: outlines one way round, islands the other. */
export function water({ ring, islands }) {
  const run = (type, subj, clip) => { const c = new ClipperLib.Clipper(), out = new ClipperLib.Paths(); c.AddPaths(subj, ptSubject, true); c.AddPaths(clip, ptClip, true); c.Execute(type, out, NZ, NZ); return out; };
  const all = toC(ring), isles = islands.map(toC);
  return (x0, z0, x1, z1) => {
    const got = run(ctIntersection, [all], [toC([[x0, z0], [x1, z0], [x1, z1], [x0, z1]])]);
    return (got.length && isles.length ? run(ctDifference, got, isles) : got).map((r) => r.map((p) => [p.X / SC, p.Y / SC]));
  };
}

/** Which points of a grid lie in the water. */
export function soak({ ring, islands }, { x0, z0, nx, nz }) {
  const wet = new Uint8Array(nx * nz);
  const fill = (r, v) => {
    for (let j = 0; j < nz; j++) {
      const z = z0 + j * G.CELL, xs = [];
      for (let a = r.length - 1, b = 0; b < r.length; a = b++) if (r[a][1] > z !== r[b][1] > z) xs.push(r[a][0] + ((r[b][0] - r[a][0]) * (z - r[a][1])) / (r[b][1] - r[a][1]));
      xs.sort((a, b) => a - b);
      for (let k = 0; k < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k] - x0) / G.CELL)); i < nx && x0 + i * G.CELL <= xs[k + 1]; i++) wet[j * nx + i] = v;
    }
  };
  fill(ring, 1);
  for (const r of islands) fill(r, 0);
  return wet;
}
const QUAY = 1.4; // metres above the sea: no land is lower, but for the edge of a beach
// The source has seen the roofs, and round a small harbour it takes the land for ten metres higher than it is. So many metres from the water it is no higher than this:
const RISE = (d) => 1.8 + d * 0.05 + (d / 45) ** 2, INLAND = 500;
const segment = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};
/** How far the points of a grid are from the coast, in metres, up to INLAND. */
function fromCoast({ ring, islands }, { x0, z0, nx, nz }) {
  const out = new Float32Array(nx * nz).fill(INLAND), C = G.CELL;
  for (const r of [ring.slice(0, -3), ...islands.map((r) => [...r, r[0]])])
    for (let n = 1; n < r.length; n++) {
      const [ax, az] = r[n - 1], [bx, bz] = r[n], dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1;
      for (let j = Math.max(0, Math.ceil((Math.min(az, bz) - INLAND - z0) / C)); j < nz && z0 + j * C < Math.max(az, bz) + INLAND; j++)
        for (let i = Math.max(0, Math.ceil((Math.min(ax, bx) - INLAND - x0) / C)); i < nx && x0 + i * C < Math.max(ax, bx) + INLAND; i++) {
          const x = x0 + i * C - ax, z = z0 + j * C - az, t = Math.min(1, Math.max(0, (x * dx + z * dz) / ll)), k = j * nx + i;
          out[k] = Math.min(out[k], Math.hypot(x - t * dx, z - t * dz));
        }
    }
  return out;
}

/** Land that is higher than its surroundings, which the source has not seen: [line, metres, how far to either side it is flat, and how far until nothing is left of it]. */
const MOUNDS = [
  [[[-4780, 3622], [-4925, 3585], [-5110, 3552]], 5.9, 40, 120], // the esplanade of Faliro, which Poseidonos runs under. Without it the road there would be lower than the sea
];
/** Which points of a grid the centre says the height of. */
export function ofCentre({ x0, z0, nx }) {
  const C = G.CENTRE, a = (C.x0 - x0) / G.CELL, b = (C.z0 - z0) / G.CELL;
  return (k) => { const i = k % nx - a, j = Math.floor(k / nx) - b; return i >= 0 && j >= 0 && i < C.nx && j < C.nz; };
}

/** The ground by the sea, and where the two sheets meet: the centre's heights are what they are, and the south's run into them. Changes `h`. */
export function shore(h, { grid, wet, coast, centre }) {
  const { x0, z0, nx, nz } = grid, C = G.CENTRE, o = [(C.x0 - x0) / G.CELL, (C.z0 - z0) / G.CELL], on = ofCentre(grid);
  const d = fromCoast(coast, grid);
  for (let k = 0; k < h.length; k++) if (h[k] || !wet[k]) h[k] = Math.max(Math.min(h[k], RISE(wet[k] ? 0 : d[k])), QUAY);
  for (const [line, y, flat, reach] of MOUNDS)
    for (let k = 0; k < h.length; k++) {
      const x = x0 + (k % nx) * G.CELL, z = z0 + Math.floor(k / nx) * G.CELL;
      if (wet[k] || Math.abs(x - line[0][0]) > 600 || Math.abs(z - line[0][1]) > 600) continue;
      const far = Math.min(...line.slice(1).map((b, i) => segment(x, z, line[i], b))), t = Math.min(1, Math.max(0, (reach - far) / (reach - flat)));
      h[k] = Math.max(h[k], h[k] + (y - h[k]) * t * t * (3 - 2 * t));
    }
  const old = (i, j) => centre[(j - o[1]) * C.nx + i - o[0]] / 10, was = h.slice(), REACH = 14; // cells
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (on(k)) { h[k] = old(i, j); continue; }
      const a = Math.min(Math.max(i, o[0]), o[0] + C.nx - 1), b = Math.min(Math.max(j, o[1]), o[1] + C.nz - 1), t = 1 - Math.hypot(a - i, b - j) / REACH;
      if (t > 0) h[k] += (old(a, b) - was[b * nx + a]) * t * t * (3 - 2 * t);
      h[k] = Math.round(h[k] * 10) / 10;
    }
  // sand goes down into the water
  for (const r of coast.beaches) {
    const [ax, az, bx, bz] = r.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [1e9, 1e9, -1e9, -1e9]).map((v, i) => Math.round((v - (i % 2 ? z0 : x0)) / G.CELL));
    for (let j = Math.max(0, az - 1); j <= Math.min(nz - 1, bz + 1); j++)
      for (let i = Math.max(0, ax - 1); i <= Math.min(nx - 1, bx + 1); i++) {
        const x = x0 + i * G.CELL, z = z0 + j * G.CELL;
        if (wet[j * nx + i] && r.some((p) => Math.hypot(p[0] - x, p[1] - z) < 45)) h[j * nx + i] = -1;
      }
  }
}
/** What the southern sheet covers, out of a grid over both. */
export function part(v, { i0, j0, nx }) {
  const { nx: w, nz: d } = G.SOUTH, a = ((G.SOUTH.i0 - i0) * G.CHUNK) / G.CELL, b = ((G.SOUTH.j0 - j0) * G.CHUNK) / G.CELL, out = new v.constructor(w * d);
  for (let j = 0; j < d; j++) out.set(v.subarray((b + j) * nx + a, (b + j) * nx + a + w), j * w);
  return out;
}

const ATHENS = 1370736;
/** The municipalities, without Athens: its addresses are in the centre's sheet. */
export const towns = (raw, stitch) => JSON.parse(fs.readFileSync(path.join(raw, 'boundary.json'), 'utf8')).elements.filter((e) => e.type === 'relation' && e.id !== ATHENS)
  .map((e) => ({ name: (e.tags.name || '').replace(/^Δήμος /, ''), en: (e.tags['name:en'] || '').replace(/^Municipality of /, ''), rings: stitch(e.members.filter((m) => m.type === 'way' && m.role === 'outer' && m.geometry).map((m) => m.geometry)) }));

/** The houses the centre was made with. */
export const idsOf = (raw) => fs.readdirSync(raw).filter((f) => /^tile_\d_\d\.json$/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(path.join(raw, f), 'utf8')).elements.filter((e) => e.tags?.building).map((e) => e.type[0] + e.id));

/** Leaves only the landmarks that the centre does not have. */
export function others(file, base, log) {
  const all = JSON.parse(fs.readFileSync(file, 'utf8')), list = all.filter((m) => !base.some((b) => Math.hypot(b.x - m.x, b.z - m.z) < 5));
  fs.writeFileSync(file, JSON.stringify(list));
  log('landmarks of this sheet', list.length, 'of', all.length);
}
/** And only the stations and tracks. centre: how many of the tracks lie on its sheet. */
export function newRails(all, base, centre) {
  const fresh = (o, list) => !list.some((b) => (o.mid ? Math.hypot(b.mid[0] - o.mid[0], b.mid[1] - o.mid[1]) < 250 : Math.hypot(b.x - o.x, b.z - o.z) < 60));
  all.stations = all.stations.filter((o) => isOurs(o.x, o.z) && fresh(o, base.stations));
  all.open = all.open.filter((o) => fresh(o, base.open));
  all.tracks = all.tracks.slice(centre);
}
export const SHELTERS = 4000;

// Places everybody knows, as in build-map.mjs: name on the map, what it is there, where to, in English, and where when the name is not enough.
export const FAMOUS = [];
