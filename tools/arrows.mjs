// MOCK-UP: arrows on the lanes before the lights, and boards over the lanes of the avenues. Writes src/world/arrows-map.js.   usage: node tools/arrows.mjs
import fs from 'node:fs';
Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false }), location: new URL('http://localhost/?q=light') });
const { Nav } = await import('../src/game/nav.js'), read = (f) => JSON.parse(fs.readFileSync(new URL(`../public/map/${f}.json`, import.meta.url)));
const nav = new Nav().read(read('graph'), read('places'));
const head = (e, dir, far) => { const s = far ? Math.min(e.len, 22) : 0.1, [x, z, dx, dz] = nav.at(e, s, dir); return [dx, dz]; };
/** The ways out of a junction made of several nodes: bits shorter than 26 m belong to it. */
function exits(node, from, seen = new Set(), depth = 0) {
  const out = [];
  if (seen.has(node) || depth > 3) return out;
  seen.add(node);
  for (const { e, dir, to } of nav.nodes[node].out) {
    if (e === from || e.cls > 5) continue;
    if (e.len < 26 && nav.nodes[to].deg > 2) out.push(...exits(to, e, seen, depth + 1));
    else { const [x, z, dx, dz] = nav.at(e, Math.min(e.len / 2, 12), dir); out.push([dx, dz, e]); }
  }
  return out;
}
const arrows = [], kinds = {};
for (const s of nav.stops) {
  const e = s.e, lanes = (s.dir > 0 ? e.fwd : e.back) || [];
  if (e.cls > 2 || lanes.length < 2 || s.s < 14 || nav.nodes[s.node].deg < 3) continue;
  const [, , dx, dz] = nav.at(e, s.s, s.dir), last = s.way.at(-1)?.[0] || e;
  let L = false, S = false, R = false;
  for (const [ex, ez] of exits(s.node, last)) { const a = Math.atan2(dx * ez - dz * ex, dx * ex + dz * ez) * 180 / Math.PI; if (a > 45 && a < 150) R = true; else if (a < -45 && a > -150) L = true; else if (Math.abs(a) <= 45) S = true; }
  if (!L && !R) continue; // everybody goes straight on: nobody paints that
  const n = lanes.length;
  lanes.forEach((off, k) => {
    let kind = S ? 2 : 0;
    if (L && k === 0) kind |= 1; if (R && k === n - 1) kind |= 4;
    if (!S) kind = k < n / 2 && L ? 1 : R ? 4 : 1;
    for (const back of [3.5, 27]) {
      const d = s.s + 3 - back; if (d < 8) continue; // the front of the first car is 3 m before the tip
      const [x, z, u, v] = nav.at(e, d, s.dir); kinds[kind] = (kinds[kind] || 0) + 1;
      arrows.push([Math.round((x - v * off) * 10), Math.round((z + u * off) * 10), Math.round(Math.atan2(v, u) * 1000), kind]);
    }
  });
}
// which of the boards at the kerb stand by three lanes and more
const wide = [];
for (const e of nav.edges) if (e && e.cls <= 1 && (e.fwd?.length || 0) >= 3) wide.push([e.i, e.hw]);
fs.writeFileSync(new URL('../src/world/arrows-map.js', import.meta.url), `// Written by tools/arrows.mjs: [x, z in dm, way in thousandths, 1 left + 2 straight on + 4 right].\nexport const ARROWS = ${JSON.stringify(arrows)};\n`);
console.log('arrows', arrows.length, kinds, 'near', arrows.filter(([x, z]) => Math.hypot(x / 10 - 2828, z / 10 + 1964) < 330).length, 'wide edges', wide.length);
// boards at the kerb of a street of three lanes and more: how far the middle of the road is from their post
const over = {}, Q = 1 / 50; let boards = 0;
const { X0, Z0, CHUNK } = await import('./geo.mjs');
for (const f of fs.readdirSync(new URL('../public/map/c', import.meta.url))) {
  const b = fs.readFileSync(new URL(`../public/map/c/${f}`, import.meta.url)), h = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))), [i, j] = f.split('.')[0].split('_').map(Number);
  for (const [k, [sx, sz, a, on]] of (h.traffic || []).entries()) {
    if (on[0][0] !== 10) continue;
    boards++;
    const x = X0 + i * CHUNK + sx * Q, z = Z0 + j * CHUNK + sz * Q, n = nav.nearest(x, z, 14, (e) => e.cls <= 2 && (e.fwd?.length || 0) >= 3);
    if (!n) continue;
    const [px, pz, dx, dz] = nav.at(n.e, n.s, 1), d = Math.hypot(px - x, pz - z);
    if (Math.abs(dx * Math.cos(a / 1000) + dz * Math.sin(a / 1000)) < 0.9) continue;
    over[`${i}_${j}_${k}`] = [Math.round(d * 10) / 10, n.e.hw];
    if (Math.hypot(x - 2828, z + 1964) < 1500) console.log('board', x | 0, z | 0, a, d.toFixed(1), n.e.hw, JSON.stringify(on[0][1]), nav.names[n.e.name]?.[0]);
  }
}
fs.appendFileSync(new URL('../src/world/arrows-map.js', import.meta.url), `/** Boards that hang over the lanes: piece and number, metres from the post to the middle of the road, half its width. */\nexport const OVER = ${JSON.stringify(over)};\n`);
console.log('boards', boards, 'over the lanes', Object.keys(over).length);
const cinemas = read('places').landmarks.filter((l) => l[2] === 'cinema').map((l) => [l[4] / 10, l[5] / 10, l[0]]);
fs.appendFileSync(new URL('../src/world/arrows-map.js', import.meta.url), `/** Cinemas: x, z, name. */\nexport const CINEMAS = ${JSON.stringify(cinemas)};\n`);
