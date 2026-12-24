import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pack, ready, thinner, weld } from './thin.js';

await ready;
const parts = (g) => Object.fromEntries(Object.entries(g.attributes).map(([k, { array, itemSize, normalized }]) => [k, { array, itemSize, normalized }]));
const paint = (g, ...rgb) => g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.attributes.position.count }, () => rgb).flat()), 3));

test('Corners that look the same become one, and the edges of a box stay sharp', () => {
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), first = weld(parts(box));
  assert.equal(first.length, 36);
  assert.equal(new Set(first).size, 24); // four for each side: at an edge the light falls differently
});

test('Fewer triangles with every step, and nothing moves by more than was allowed', () => {
  const ball = new THREE.SphereGeometry(1, 64, 48), errors = [0.004, 0.02, 0.08], P = ball.attributes.position.array;
  const out = thinner(parts(ball), ball.index.array, errors, { normal: 4, uv: 1 });
  let last = ball.index.count;
  out.forEach((index, k) => {
    assert.ok(index.length && index.length < last * 0.8 && index.length % 3 === 0, `${index.length} of ${last}`);
    last = index.length;
    for (let i = 0; i < index.length; i += 3) {
      const mid = [0, 1, 2].map((c) => (P[index[i] * 3 + c] + P[index[i + 1] * 3 + c] + P[index[i + 2] * 3 + c]) / 3);
      assert.ok(1 - Math.hypot(...mid) < errors[k] * 2.5, `${1 - Math.hypot(...mid)} deep at ${errors[k]}`);
    }
  });
});

test('Two colours that meet do not run into each other', () => {
  const flat = (x, ...rgb) => paint(new THREE.PlaneGeometry(1, 1, 12, 12).translate(x, 0, 0), ...rgb);
  const g = mergeGeometries([flat(-0.5, 1, 0, 0), flat(0.5, 0, 0, 1)]), [index] = thinner(parts(g), g.index.array, [0.01]);
  assert.ok(index.length <= g.index.count / 8, `${index.length} of ${g.index.count}`);
  const { position, color } = g.attributes;
  let red = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.subarray(i, i + 3), hues = new Set([a, b, c].map((k) => color.getX(k)));
    assert.equal(hues.size, 1);
    const area = Math.abs((position.getX(b) - position.getX(a)) * (position.getY(c) - position.getY(a)) - (position.getX(c) - position.getX(a)) * (position.getY(b) - position.getY(a))) / 2;
    if (hues.has(1)) red += area;
  }
  assert.ok(Math.abs(red - 1) < 1e-3, `${red}`);
});

test('Corners that no triangle needs are left out, and every triangle stays where it was', () => {
  const box = paint(new THREE.BoxGeometry(2, 3, 4, 6, 6, 6).toNonIndexed(), 0.5, 0.5, 0.5), all = parts(box), lists = thinner(all, null, [0.001, 0.01]), before = lists.map((l) => l.slice());
  const left = pack(all, lists), P = all.position.array, Q = left.position.array;
  assert.ok(Q.length <= P.length / 20, `${Q.length} of ${P.length}`);
  lists.forEach((l, k) => l.forEach((q, i) => [0, 1, 2].forEach((c) => assert.equal(Q[q * 3 + c], P[before[k][i] * 3 + c]))));
  assert.equal(left.color.array.length, Q.length);
});
