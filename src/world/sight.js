// A piece of the city is some fifty things, and there are twenty pieces and more round the cab. three.js asks each of them whether it is in the picture, and again for each ring of
// shadow and for the mirror. So first we ask for the whole piece: most of them are behind the driver, and then nobody has to look at what stands there.
import * as THREE from 'three';

const eyes = new THREE.Frustum(), to = new THREE.Matrix4(), ball = new THREE.Sphere(), one = new THREE.Sphere();
let sight = null; // what is being drawn just now, or nothing: whoever else walks through the scene finds everything there

/** Has to hear of every picture of the scene. The rings of shadow tell us by themselves (rings.js). */
export function watchScene(scene) {
  scene.onBeforeRender = (r, s, camera) => (sight = eyes.setFromProjectionMatrix(to.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth));
  scene.onAfterRender = () => (sight = null);
}
export const through = (frustum) => (sight = frustum);

/** All that is in a group, as one ball round it, where the group stands. Nothing in it may move. null: some of it is drawn wherever it is. */
function around(group) {
  const all = new THREE.Sphere();
  let whole = true;
  group.traverse((o) => {
    if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
    if (!o.frustumCulled || o.isSprite) return void (whole = false);
    const { geometry: g } = o;
    if (o.boundingSphere === null) o.computeBoundingSphere();
    if (!o.boundingSphere && !g.boundingSphere) g.computeBoundingSphere();
    all.union(one.copy(o.boundingSphere ?? g.boundingSphere).applyMatrix4(o.matrixWorld));
  });
  return whole ? all : null;
}
/** Makes a group that stands still go out of the picture as a whole, and out of the way of whatever walks through the scene to see what has moved.
    Returns what has to be called when something was put into it. */
export function flock(group) {
  let on = group.visible, fresh = true, all;
  Object.defineProperty(group, 'visible', { configurable: true, enumerable: true, set: (v) => (on = v), get() {
    if (!on || !sight) return on;
    if (all === undefined) all = around(group);
    return !all || sight.intersectsSphere(ball.copy(all));
  } });
  group.updateMatrixWorld = function (force) {
    if (!fresh && !force && !this.matrixWorldNeedsUpdate) return;
    fresh = false;
    THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
  };
  return () => ((fresh = true), (all = undefined));
}
