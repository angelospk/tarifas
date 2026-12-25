import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BAYS, COLD, known, ROOM, roomOf } from './rooms.js';
import { LAYERS, paintShops } from './shop-pictures.js';
import { trade } from './signs.js';

const glsl = fs.readFileSync(new URL('./materials.js', import.meta.url), 'utf8');

test('behind the window is what the board over it says', () => {
  for (const [words, room] of [
    ['ΣΟΥΒΛΑΚΙΑ', 'grill'], ['ΦΑΡΜΑΚΕΙΟ', 'pharmacy'], ['ΑΡΤΟΖΑΧΑΡΟΠΛΑΣΤΕΙΟ', 'bakery'], ['ΚΑΦΕΝΕΙΟ', 'taverna'], ['Καφέ', 'cafe'], ['ΙΧΘΥΟΠΩΛΕΙΟ', 'butcher'], ['ΦΡΟΥΤΑ – ΛΑΧΑΝΙΚΑ', 'fruit'], ['ΝΥΦΙΚΑ', 'clothes'],
    ['ΠΑΛΙΑ ΒΙΒΛΙΑ', 'books'], ['ΚΟΥΡΕΙΟ', 'hair'], ['ΟΠΤΙΚΑ', 'small'], ['ΚΛΕΙΔΙΑ – ΚΛΕΙΔΟΘΗΚΕΣ', 'tools'], ['ΑΝΘΗ', 'flowers'], ['ΨΙΛΙΚΑ', 'market'], ['ΑΚΙΝΗΤΑ', 'office'], ['SELF SERVICE LAUNDRY', 'clothes'],
  ]) assert.equal(roomOf(words), ROOM[room], words);
  assert.equal(roomOf('Σταμπολίδης'), undefined);
  // names of people are no goods
  for (const name of ['Ιωάννης Αργυρόπουλος', 'Μαριάνθη', 'Ασημίνα']) assert.equal(known(name, 1, 0.5), ROOM.pharmacy);
  assert.equal(known('Athens Boutique Hotel', 5, 0.5), ROOM.office);
  assert.equal(roomOf('Μαριάνθη'), undefined);
  for (let kind = 0; kind < 7; kind++) for (const q of [0, 0.3, 0.75, 0.999, 1]) assert.ok(known('Σταμπολίδης', kind, q) > 0);
});

test('no shop with a window of its own is without goods', () => {
  // the big panes of furniture shops keep the hall they had
  for (let part = 0; part < 11; part++) for (const on of 'wt') for (let s = 0; s < 400; s++) {
    const t = trade(on, (k) => ((s * 37 + k * 61) % 401) / 401, [], part);
    assert.ok(t.room > 0, `${t.word} in ${part}`);
  }
});

test('every room is painted, once at the back and once in the window, and fits in four bits', () => {
  const all = Object.values(ROOM);
  assert.deepEqual([...all].sort((a, b) => a - b), Array.from({ length: 16 }, (_, k) => k));
  assert.ok(LAYERS * 4 === all.length * 2 && COLD < 1 << 16);
  let drawn = 0;
  const g = new Proxy({}, { get: (t, k) => t[k] ?? (`${String(k)}`.startsWith('create') ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 9 }) : () => void (/fill|stroke/i.test(k) && drawn++)), set: (t, k, v) => ((t[k] = v), true) });
  for (let l = 0; l < LAYERS; l++) {
    const before = drawn;
    let n = l + 1;
    paintShops(g, l, 512, () => () => (n = (n * 16807) % 2147483647) / 2147483647);
    assert.ok(drawn > before + 100, `layer ${l}`);
  }
});

test('the shader reads two bays from each of the four numbers', () => {
  assert.equal(BAYS, 8);
  assert.match(glsl, /int k = int\(x \+ \.5\) & 7, two = int\(\(k < 2 \? vWare\.x : k < 4 \? vWare\.y : k < 6 \? vWare\.z : vWare\.w\) \+ \.5\);\s+return \(k & 1\) == 0 \? two & 15 : two >> 4;/);
});
