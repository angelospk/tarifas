import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bayOf, lift, lookOf, trade } from './signs.js';

test('the boards hang over the shops that the wall shader draws', () => {
  const glsl = fs.readFileSync(new URL('./materials.js', import.meta.url), 'utf8'), sum = (name) => glsl.match(new RegExp(`\\n\\s+${name} = (mod\\(.*100\\.);`))[1].replaceAll('c.x', 'k');
  const run = (name) => new Function('k', 'seed', 'mod', `return ${sum(name)}`), cell = run('cell'), bld = run('bld'), mod = (a, b) => a - b * Math.floor(a / b);
  const seen = new Set();
  for (let seed = 0; seed < 256; seed++) for (let k = 0; k < 9; k++) {
    // as in pickLayer, for a block of flats without a front door on this side
    const h = cell(k, seed, mod), want = bld(k, seed, mod) >= 0.76 ? '' : h < 0.34 ? 'w' : h < 0.54 ? 't' : h < 0.88 ? 's' : 'b';
    assert.equal(bayOf({ seed, style: 0, levels: 5 }, { n: 9, door: 0 }, k, true), want);
    seen.add(want);
  }
  assert.equal(seen.size, 5);
});

test('there is a trade for every sort of front, and never the same as next door', () => {
  for (const on of 'wtsb') for (let s = 0; s < 200; s++) {
    const r = (k) => ((s * 37 + k * 61) % 101) / 101, a = trade(on, r, []), b = trade(on, r, [a.t]);
    assert.ok(a.word && a.col && lookOf(a, r) >= 0);
    assert.notEqual(a.t, b.t);
  }
});

test('names hang higher only where the plate of a traffic sign stands before them', () => {
  // the corner at 0, 0 with one street along x and the other along z; who comes along z reads the name that points along x
  const corner = [0, 0, 0, 'ΕΔΩ', 'Edo', 1571, 'ΕΚΕΙ', 'Ekei'], stop = (x, z, a) => [[x * 50, z * 50, a, [[1]]]];
  assert.ok(lift(corner, stop(0.8, 1, 1571)) > 1);
  assert.ok(lift(corner, stop(0.8, -1, -1571)) > 1); // from the other side
  assert.equal(lift(corner, stop(-0.8, 1, 1571)), 0); // beside it
  assert.equal(lift(corner, stop(0.8, 6, 1571)), 0); // far before it
  assert.equal(lift(corner, stop(0.8, -1, 0)), 0); // seen from its edge
  assert.ok(lift(corner, stop(0.8, 1, 0)) > 1); // it hides the other name
  assert.equal(lift(corner, undefined), 0);
  // Γενναίου Κολοκοτρώνη and Ανδρούτσου, which meet at 45 degrees: the plate faces the one street and hides the name from the other
  assert.ok(lift([0, 0, -2349, 'ΓΕΝΝΑΙΟΥ ΚΟΛΟΚΟΤΡΩΝΗ', '', 3, 'ΑΝΔΡΟΥΤΣΟΥ Γ.', ''], [[61, 12, -3138, [[1]]]]) > 1);
});
