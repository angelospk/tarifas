import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { flock, through, watchScene } from './sight.js';

const box = (x, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)); m.position.set(x, 0, z); return m; };
const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.35, 4000), frustum = () => new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
/** What three.js would draw. */
const drawn = (scene, f) => { const all = []; scene.traverseVisible((o) => o.isMesh && (!o.frustumCulled || f.intersectsObject(o)) && all.push(o)); return all; };

test('nothing that is in the picture goes missing, wherever one looks, and most groups are left out', () => {
  const scene = new THREE.Scene(), plain = new THREE.Scene(), groups = [];
  let n = 7;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) {
    const at = [box(rnd() * 250, rnd() * 250), box(rnd() * 250, rnd() * 250), box(rnd() * 250, rnd() * 250)], g = new THREE.Group(), p = new THREE.Group();
    for (const o of [g, p]) o.position.set(i * 250, 0, j * 250);
    for (const m of at) g.add(m), p.add(m.clone());
    scene.add(g), plain.add(p), flock(g)(), groups.push(g);
  }
  watchScene(scene), plain.updateMatrixWorld();
  let out = 0;
  for (let k = 0; k < 60; k++) {
    camera.rotation.y = k / 9, camera.position.set(rnd() * 600 - 300, 2, rnd() * 600 - 300), camera.updateMatrixWorld();
    scene.updateMatrixWorld(), scene.onBeforeRender(null, scene, camera);
    assert.equal(drawn(scene, frustum()).length, drawn(plain, frustum()).length);
    out += groups.filter((g) => !g.visible).length;
    scene.onAfterRender();
    assert.ok(groups.every((g) => g.visible), 'whoever walks through the scene between two pictures finds everything');
  }
  assert.ok(out > 60 * 36 * 0.5);
});
test('what is put in later is seen, and stands where it should', () => {
  const g = new THREE.Group(), near = box(0, -10), late = box(0, -900);
  g.position.set(5, 0, 0), g.add(near), camera.position.set(5, 0, -500), camera.rotation.set(0, 0, 0), camera.updateMatrixWorld();
  const more = flock(g);
  g.updateMatrixWorld(), through(frustum());
  assert.equal(g.visible, false);
  through(null), late.matrixAutoUpdate = false, late.updateMatrix(), g.add(late), more(), g.updateMatrixWorld(), through(frustum());
  assert.equal(g.visible, true);
  assert.deepEqual(late.getWorldPosition(new THREE.Vector3()).toArray(), [5, 0, -900]);
  through(null);
});
test('hidden stays hidden, and what is always drawn keeps its group in the picture', () => {
  const g = new THREE.Group(), always = box(0, 500);
  always.frustumCulled = false, g.add(always), flock(g), g.updateMatrixWorld();
  camera.position.set(0, 0, 0), camera.updateMatrixWorld(), through(frustum());
  assert.equal(g.visible, true);
  g.visible = false;
  assert.equal(g.visible, false);
  through(null);
  assert.equal(g.visible, false);
});
