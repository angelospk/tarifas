import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
globalThis.matchMedia ??= () => ({ matches: false });
globalThis.location ??= { search: '?q=light' };
globalThis.document ??= { body: { classList: { add() {} } }, createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} };
const { pack } = await import('./pack.js'), { lined, sheer, sown, stuff } = await import('./kit.js');

const facing = (g) => { // where each triangle looks, by the order of its corners
  const P = g.attributes.position, at = g.index.array, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), all = [];
  for (let i = 0; i < at.length; i += 3) a.fromBufferAttribute(P, at[i]), b.fromBufferAttribute(P, at[i + 1]), c.fromBufferAttribute(P, at[i + 2]), all.push(b.sub(a).cross(c.sub(a)).normalize().z);
  return all.map(Math.round);
};

test('a sheer part has a second side, and each looks where its light comes from', () => {
  const g = lined(new THREE.PlaneGeometry(1, 1)), N = g.attributes.normal;
  assert.deepEqual(facing(g), [1, 1, -1, -1]);
  for (const [i, z] of facing(g).entries()) for (const k of [0, 1, 2]) assert.equal(N.getZ(g.index.array[i * 3 + k]), z);
  assert.deepEqual(facing(lined(new THREE.PlaneGeometry(1, 1).toNonIndexed())), [1, 1, -1, -1]);
});

test('packing gives it to sheer parts alone', () => {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sheer({ roughness: 1 })), new THREE.Mesh(new THREE.PlaneGeometry(1, 1), stuff({ roughness: 1 })));
  pack([root]);
  assert.deepEqual(root.children.map((m) => m.geometry.index.count / 3), [4, 2]);
});

test('stitches lie where they were sown', () => {
  const g = sown(new THREE.PlaneGeometry(1, 1), [1, 5].map((x) => new THREE.Matrix4().makeTranslation(x, 0, 0)));
  g.computeBoundingBox();
  assert.deepEqual([g.boundingBox.min.x, g.boundingBox.max.x, g.index.count], [0.5, 5.5, 12]);
});
