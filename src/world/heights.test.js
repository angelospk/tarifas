import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { atOnce } from '../breathe.js';
import { metres, normals } from './heights.js';

test('heights come out of the file in metres', () => {
  assert.deepEqual([...atOnce(metres(Int16Array.of(0, 15, -20)))], [0, 1.5, -2]);
});

test('normals made in steps are those that three.js makes in one go', () => {
  const n = 9, at = new Float32Array(n * n * 3), lists = [[], []];
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) at.set([i * 25, 40 * Math.sin(i * 1.3) * Math.cos(j * 0.7), j * 25], k * 3);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 2; i++) { const a = j * n + i; lists[j % 2].push(a, a + n, a + 1, a + 1, a + n, a + n + 1); } // the last points belong to no triangle
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setIndex(lists.flat());
  g.computeVertexNormals();
  const three = g.attributes.normal.array;
  atOnce(normals(at, lists)).forEach((v, k) => assert.ok(Math.abs(v - three[k]) < 1e-6, `${k}: ${v}, ${three[k]}`));
});
