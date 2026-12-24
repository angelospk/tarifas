// Joins still parts that share a material, so the cab is drawn in tens of calls instead of hundreds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { atOnce } from '../breathe.js';
import { lined } from './kit.js';

/** roots: groups that move on their own; parts are joined inside each of them, never across. */
export const pack = (roots) => atOnce(packing(roots));
export function* packing(roots) {
  const stop = new Set(roots), rel = new THREE.Matrix4(), box = new THREE.Box3();
  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    const inv = root.matrixWorld.clone().invert(), lots = new Map();
    function* walk(o) {
      for (const c of o.children) if (!stop.has(c)) yield* walk(c), take(c), yield;
    }
    const take = (c) => {
      if (!c.isMesh || c.isInstancedMesh || c.userData.loose || c.children.length) return;
      const g = c.geometry.clone().applyMatrix4(rel.multiplyMatrices(inv, c.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!/^(position|normal|uv)$/.test(k)) return;
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
      // front and back of the car stay apart: only one of them is in view
      const back = root.isScene && box.setFromBufferAttribute(g.attributes.position).getCenter(new THREE.Vector3()).x < -0.4;
      const key = [c.material.uuid, c.castShadow, c.receiveShadow, c.renderOrder, back, c.geometry.userData.whole].join();
      lots.has(key) ? lots.get(key).push([c, g]) : lots.set(key, [[c, g]]);
    };
    yield* walk(root);
    for (const lot of lots.values()) {
      const [first] = lot[0], joined = mergeGeometries(lot.map((q) => q[1])), m = new THREE.Mesh(first.material.userData.sheer ? lined(joined) : joined, first.material);
      if (first.geometry.userData.whole) m.geometry.userData.whole = true;
      for (const k of ['castShadow', 'receiveShadow', 'renderOrder']) m[k] = first[k];
      m.onBeforeRender = first.onBeforeRender;
      for (const [c] of lot) c.removeFromParent();
      root.add(m);
      yield;
    }
  }
}
