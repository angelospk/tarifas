import assert from 'node:assert/strict';
import test from 'node:test';
import { Color } from 'three';
import { aside, AVENUE, clothes, groups, HOURS, LANE, lampOver, late, nightAt, ROOM } from './late.js';
import { momentOf } from '../game/clock.js';

const NIGHTS = Array.from({ length: 200 }, (_, k) => 12000 + k);
/** How far a place is from a line, and on which side of it: positive is on the right of whoever drives along. */
const beside = (line, x, z) => {
  let best = [Infinity, 0];
  for (let k = 1; k < line.length; k++) {
    const [ax, az] = line[k - 1], dx = line[k][0] - ax, dz = line[k][1] - az, l = Math.hypot(dx, dz), t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (l * l))), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d < best[0]) best = [d, Math.sign((z - az) * dx - (x - ax) * dz)];
  }
  return best;
};

test('they are there late at night and at no other time, and a night goes on past midnight', () => {
  for (const h of [22.5, 23.9, 0, 3, 4.9]) assert.ok(late(h), `${h}`);
  for (const h of [5.1, 9, 13, 18, 21.9]) assert.ok(!late(h), `${h}`);
  assert.equal(nightAt(momentOf(40, 23)), nightAt(momentOf(41, 3)));
  assert.notEqual(nightAt(momentOf(41, 3)), nightAt(momentOf(41, 23)));
  assert.ok(HOURS[0] > 20 && HOURS[1] < 7);
});

test('few of them, on the right of the carriageway to the sea, and somewhere else the next night', () => {
  let women = 0, same = 0;
  for (const night of NIGHTS) {
    const all = groups(night), next = groups(night + 1);
    assert.deepEqual(all, groups(night)); // everybody sees the same
    assert.ok(all.length <= 8);
    for (const [k, q] of all.entries()) {
      const [d, side] = beside(AVENUE, q.x, q.z);
      assert.ok(side > 0 && d > 10 && d < 18, `${d} ${side}`);
      assert.ok(Math.abs(Math.hypot(q.dx, q.dz) - 1) < 1e-6);
      assert.ok(q.many === 1 || (q.many === 2 && !q.phone && !q.walks));
      assert.ok(!(q.phone && q.walks));
      if (k) assert.ok(Math.hypot(q.x - all[k - 1].x, q.z - all[k - 1].z) > 2 * ROOM);
      if (Math.hypot(q.x - next[k].x, q.z - next[k].z) < 15) same++;
      women += q.many;
    }
  }
  assert.ok(women / NIGHTS.length > 8 && women / NIGHTS.length < 14, `${women / NIGHTS.length}`);
  assert.ok(same / (NIGHTS.length * 8) < 0.15, `${same}`);
});

test('grown women in ordinary clothes', () => {
  for (let n = 0; n < 400; n++) {
    const who = clothes({ top: new Color(), legs: new Color(), hair: new Color(), size: 0.6, kind: [1, 0, 0, 5] }, n);
    assert.ok(who.size >= 0.97 && who.size <= 1.02); // 1.7 metres and more
    assert.ok(who.kind[0] < 0.92 && who.kind[1] === 1 && [0, 1, 2].includes(who.kind[2]) && [0, 2].includes(who.kind[3])); // skirt, coat or trousers, and a handbag
  }
});

test('lamps hang on Φυλής and close to it, most of them red, and over other doors the next night', () => {
  assert.equal(aside(0, 0), null); // Syntagma
  assert.ok(aside(-507, -2464) < 1);
  const doors = []; // one every nine metres on either side, and some round the corner
  for (let k = 1; k < LANE.length; k++) {
    const [ax, az] = LANE[k - 1], dx = LANE[k][0] - ax, dz = LANE[k][1] - az, l = Math.hypot(dx, dz);
    for (let s = 4; s < l; s += 9) for (const o of [-6, 6, 40, 90]) doors.push([ax + (dx * s - dz * o) / l, az + (dz * s + dx * o) / l, o]);
  }
  let red = 0, all = 0, again = 0;
  for (const night of NIGHTS) for (const [x, z, o] of doors) for (const old of [0, 1]) {
    const l = lampOver(x, z, old, night);
    if (!l) continue;
    assert.ok(Math.abs(o) < 60);
    assert.ok(l.on > 20 && l.on < 23 && l.off > 4 && l.off < 7);
    all++, (red += l.red), (again += !!lampOver(x, z, old, night + 1));
  }
  assert.ok(red / all > 0.8 && red / all < 0.9, `${red / all}`);
  assert.ok(again / all < 0.35, `${again / all}`);
  const lit = doors.filter(([x, z, o]) => Math.abs(o) < 9 && lampOver(x, z, 1, NIGHTS[0])).length, front = doors.filter(([, , o]) => Math.abs(o) < 9).length;
  assert.ok(lit / front > 0.15 && lit / front < 0.45, `${lit} of ${front}`);
});
