// Directions are put together from recorded pieces. Everybody hears them, also those who have no pass, so nothing but the name of a street may be missing.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Sound } from './audio.js';
import { key } from './cast.js';
import { unrecorded } from './doors.js';
import { Nav } from './nav.js';
import { PIECES, Way, bare, bareEn } from './way.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../../public/${f}.json`, import.meta.url), 'utf8')), BOOK = read('voices/voices');
const nav = new Nav().read(read('map/graph'), read('map/places')), ways = new Way(nav, nav.places.famous.filter((f) => !unrecorded(f[1])).map((f) => [f[0].split(',')[0], f[1], f[2] / 10, f[3] / 10]));
const s = new Sound(), all = { anna: 0, sloane: 1 };
for (const [who, i] of Object.entries(all)) {
  for (const [set, secs] of Object.entries(BOOK.secs[who])) secs.forEach((t, k) => t && s.learn(who, BOOK.lines[set][k], { url: BOOK.lines[set][k], secs: t }));
  for (const p of PIECES) s.learn(who, p[i], { url: p[i], secs: 1 });
}
/** What is heard of a line, in letters and nothing else. */
const heard = (text, who) => s.clips(text, who).map((c) => key(c.url)).join(' ').replace(/[,.;!]/g, '');

test('what a street is called is left out, and the rest of the sentence is heard', () => {
  assert.equal(heard('Εδώ δεξιά στη Σταδίου, και αμέσως αριστερά.', 'anna'), 'εδώ δεξιά και αμέσως αριστερά');
  assert.equal(heard('Στο δεύτερο φανάρι, σε διακόσια μέτρα, δεξιά στην Πανεπιστημίου.', 'anna'), 'στο δεύτερο φανάρι σε διακόσια μέτρα δεξιά');
  assert.equal(heard('Όλο ευθεία στην Κηφισίας, γύρω στα χίλια πεντακόσια μέτρα.', 'anna'), 'όλο ευθεία γύρω στα χίλια πεντακόσια μέτρα');
  assert.equal(heard('Straight on along Kifisias, about 2 kilometres.', 'sloane'), 'straight on about 2 kilometres');
  assert.deepEqual(s.clips('Κάτι που δεν το έχει πει κανείς.', 'anna'), []);
});

test('from anywhere to anywhere, all that a passenger says about the way is recorded', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, roads = nav.edges.filter((e) => e.main && e.cls < 5 && e.len > 20), kinds = new Set();
  /** A line without the streets in it, and in English without the place next to it, which has only ever been recorded as «Right next to». */
  const cut = (l, w) => [...w.turns.flatMap((t) => [...(t.street ?? []), ...(t.stay ?? [])]), ...(w.on ? [bare(w.on[0]), bareEn(w.on[1] || w.on[0])] : [])].reduce((t, name) => t.replace(new RegExp(`,? (στην?|συνεχίζει η|along|onto|staying on) ${name}(?=[,.])`), ''), l).replace(/, next to .+/, '');
  for (let n = 0; n < 700; n++) {
    const [a, b] = [0, 0].map(() => roads[Math.floor(random() * roads.length)]), [x, z, dx, dz] = nav.at(a, a.len / 2, 1), [px, pz] = nav.at(b, b.len / 2, 1);
    const w = ways.plan({ x, z, h: Math.atan2(dz, dx) + (n % 5 ? 0 : Math.PI) }, { x: px, z: pz, px: px + 9, pz, e: b, s: b.len / 2, en: '' });
    if (!w) continue;
    w.turns.forEach((t) => kinds.add(t.kind));
    for (const l of [...ways.now(w), ...(w.turns.length ? [ways.remind(w)] : [])]) for (const [who, i] of Object.entries(all)) assert.equal(heard(l[i], who), key(cut(l[i], w)).replace(/[,.;!]/g, ''), l[i]);
  }
  assert.equal(kinds.size, 6);
});
