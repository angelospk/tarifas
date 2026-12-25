import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Squares } from './squares.js';

const some = (n, wide) => [...Array(n)].map((_, i) => ({ x: ((i * 7919) % wide) - wide / 2, z: ((i * 104729) % wide) - wide / 2 }));

test('nobody who is nearer than a square is missed, and nobody from before is still there', () => {
  const s = new Squares(90);
  for (const all of [some(60, 900), some(45, 2000), some(3, 500), some(80, 700)]) {
    s.spread(all);
    for (const p of some(200, 1500)) {
      const near = s.near(p.x, p.z);
      for (const o of all) if (Math.hypot(o.x - p.x, o.z - p.z) < 90) assert.equal(near.filter((q) => q === o).length, 1);
      assert.ok(near.every((o) => all.includes(o)));
    }
  }
});

test('the lists stay, and are empty again', () => {
  const s = new Squares(10), o = { x: 25, z: -5 };
  s.put(o);
  const l = s.get(2, -1);
  assert.deepEqual(l, Object.assign([o], { time: 0 }));
  s.clear();
  assert.equal(s.get(2, -1), undefined);
  s.put(o);
  assert.equal(s.get(2, -1), l, 'not a new one');
  assert.equal(l.length, 1);
});

test('squares that everybody has left are forgotten at some time', () => {
  const s = new Squares(1);
  for (let k = 0; k < 200; k++, s.clear()) for (let n = 0; n < 100; n++) s.put({ x: k, z: n });
  assert.ok(s.at.size < 11_000, String(s.at.size));
  s.put({ x: 3, z: 4 });
  assert.equal(s.get(3, 4).length, 1);
});
