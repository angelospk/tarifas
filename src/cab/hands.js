// The driver's hands, blended from bones and flesh, closed around the steering wheel rim.
// Grip space: origin in the rim, x away from the wheel's centre, y along the rim, z towards the driver.
import * as THREE from 'three';
import { SMALL } from '../level.js';
import { ask } from '../world/painter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as AT from './grip.js';
import { lerp, meshOf, puff, skin, sm, stuff, V } from './kit.js';

export const FOREARM = V().copy(AT.FOREARM), WRIST = V().copy(AT.WRIST);
const { FINGERS, THUMB } = AT;
export { FINGERS, hand, THUMB, tone } from './grip.js';

export const flesh = (grainTex, textured) => textured(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.52, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0.75, 0.25, 0.16) }), { tex: grainTex, size: 0.016, amount: 0.13, smudge: 0.12 });
const of = (woman, m) => ((m.userData.woman = woman), m);
export const nails = () => of(false, stuff({ color: 0xb87f68, roughness: 0.3, clearcoat: 0.5 }));

// ---------------------------------------------------------------- a woman's hand: the same flesh, a little slimmer, with long painted nails and rings
export const polish = () => of(true, stuff({ color: 0xb40d2a, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }));
const GOLD = 0, SILVER = 1, RUBY = 2, EMERALD = 3;
const TINTS = new THREE.DataTexture(new Uint8Array([[242, 153, 56], [209, 212, 219], [191, 3, 15], [3, 128, 51]].flatMap((c) => [...c, 255])), 4, 1);
TINTS.needsUpdate = true;
/** One for all of them, coloured by a picture and not by their corners: that would take another shader. */
export const jewels = () => of(true, stuff({ map: TINTS, metalness: 0.9, roughness: 0.2 }));
/** Whether a part of a hand belongs to this driver. Flesh is on both. By material, because pack.js makes new meshes. */
export const wears = (m, woman) => (m.material.userData.woman ?? woman) === woman;

const SLIM = 0.001; // metres off every side of a finger
/** Makes the flesh a woman's or a man's, as often as one likes. */
export function shape(g, woman) {
  const p = g.attributes.position, n = g.attributes.normal, open = !!g.attributes.skinIndex;
  if (!!g.userData.woman === woman) return;
  g.userData.woman = woman;
  const full = (g.userData.full ??= p.array.slice());
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = full.subarray(i * 3, i * 3 + 3), arm = sm(-0.02, 0.03, (y - WRIST.y) * FOREARM.y + (z - WRIST.z) * FOREARM.z);
    const d = woman ? lerp(SLIM, 0.0018, arm) * (open ? 1 : sm(0.0172, 0.0195, Math.hypot(x, z))) : 0; // what lies on the rim stays there
    p.setXYZ(i, x - n.getX(i) * d, y - n.getY(i) * d, z - n.getZ(i) * d);
  }
  p.needsUpdate = true;
}
/** A long almond nail in the place of a short one: x across, y towards the tip, z off the finger. w, l: half of what grows on the finger. */
export function talon(w, l, free = 0.0105) {
  const R = w * 1.35, from = l * 0.3, ends = l + free;
  return skin(Array.from({ length: 25 }, (_, i) => {
    const y = lerp(-l, ends, 0.5 - 0.5 * Math.cos((Math.PI * i) / 24)), root = Math.min(1, (y + l) / (w * 0.9)), q = Math.max(0, (y - from) / (ends - from));
    const half = Math.max(w * Math.sqrt(1 - (1 - root) ** 2) * (1 - q ** 2.3) ** 0.75, 1e-5), at = (x, z) => [x, y, Math.sqrt(R * R - x * x) - R + 0.0012 - q * q * 0.0013 + z];
    const top = Array.from({ length: 11 }, (_, k) => half * (k / 5 - 1)); // from left to right, and back underneath
    return [...top.map((x) => at(x, 0)), ...top.toReversed().map((x) => at(x, -0.0007)), at(-half, 0)];
  }));
}
/** Which finger, metal, thickness and stone; for the left hand and the right. On the wheel one sees those of the first finger and of the thumb, 4; the others when a hand lets go. */
const RINGS = [[[0, GOLD, 0.0014, RUBY], [2, GOLD, 0.0012], [4, SILVER, 0.0013]], [[0, GOLD, 0.0014, EMERALD], [2, GOLD, 0.0012], [4, SILVER, 0.0013]]];
/** The rings of a hand. place(i): the bone of a finger that wears one, as { a, b, up }. tie(g, i): what else is to be done with one. */
export function rings(k, place, tie = (g) => g) {
  const paint = (g, tint) => (g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [(tint + 0.5) / 4, 0.5]).flat(), 2)), g);
  return mergeGeometries(RINGS[k].flatMap(([i, metal, thick, stone]) => {
    const { a, b, up } = place(i), r = (FINGERS[i]?.[4] * 1.07 || 0.0121) - SLIM + thick * 0.4, y = b.clone().sub(a).normalize(), z = up.clone().addScaledVector(y, -up.dot(y)).normalize();
    const parts = [paint(new THREE.TorusGeometry(r, thick, 10, 40).rotateX(Math.PI / 2), metal)];
    if (stone) parts.push(paint(puff(0.0036, 0.0044, 0.0013, 0.8, 0.8, 20, 10).translate(0, 0, r + thick * 0.8), metal), paint(puff(0.0029, 0.0037, 0.0021, 0.45, 0.6, 16, 8).translate(0, 0, r + thick * 0.8 + 0.0012), stone));
    const m = new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(a.clone().lerp(b, 0.5));
    return parts.map((g) => tie(g.applyMatrix4(m), i));
  }));
}
/** The same thing on the other hand. */
function mirrored(g) {
  const flip = g.clone(), ix = flip.index.array;
  flip.userData = { ...g.userData }; // clone() hands over the same object, and shape() keeps the size of each hand there
  for (const k of ['position', 'normal']) {
    const a = flip.attributes[k];
    for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  }
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  return flip;
}
/** Off the rim, for a bone of a finger that is closed around it. */
const offRim = (a, b) => V((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
/** Dresses a hand that holds the wheel. */
export function dress(group, woman) {
  group.userData.woman = woman;
  for (const m of group.children) {
    if (!group.userData.skin.includes(m.material)) continue;
    m.visible = wears(m, woman);
    if (m.material === group.userData.skin[0]) shape(m.geometry, woman);
  }
}

/** The flesh around the wheel, to be asked for early: a third of the triangles on a phone, and a quarter of the time to make them. */
export const askGrip = () => ask('grip', SMALL ? 0.0036 : 0.0023);

/** grip: what askGrip() has brought. */
export function buildHands(grip, grainTex, textured) {
  const geo = meshOf(grip);
  const flip = mirrored(geo), mat = flesh(grainTex, textured), nail = nails(), red = polish(), gold = jewels();
  const long = mergeGeometries([...FINGERS.map((f) => {
    const [c, d] = [V(...f[2]), V(...f[3])], y = d.clone().sub(c).normalize(), out = offRim(c, d), z = out.addScaledVector(y, -out.dot(y)).normalize(), k = f[4] / 0.0101;
    return talon(0.0052 * k, 0.0064 * k).applyMatrix4(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(c.lerp(d, 0.93).addScaledVector(z, f[4] * 0.7 - SLIM / 2)));
  }), talon(0.0054, 0.0073).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.32, -0.12, 0.12)).setPosition(-0.0045, 0.0575, 0.0352 - SLIM / 2))]);
  long.userData.whole = true; // too thin to do with fewer triangles
  return [-1, 1].map((s) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(s > 0 ? geo : flip, mat);
    m.castShadow = m.receiveShadow = true;
    // thumbnail, lying on the side that faces the driver
    const n = new THREE.Mesh(puff(0.0056, 0.0075, 0.0014, 0.75, 0.75, 20, 10), nail);
    n.position.set(s * -0.0045, 0.0575, 0.0352);
    n.rotation.set(-0.32, s * -0.12, s * 0.12);
    const ring = rings(s > 0 ? 1 : 0, (i) => { const [a, b] = (FINGERS[i] ?? THUMB.slice(1)).slice(0, 2).map((p) => V(...p)); return { a, b, up: offRim(a, b) }; });
    ring.userData.whole = true;
    g.add(m, n, new THREE.Mesh(s > 0 ? long : mirrored(long), red), new THREE.Mesh(s > 0 ? ring : mirrored(ring), gold));
    Object.assign(g.userData, { skin: [mat, nail, red, gold], grain: grainTex });
    return g;
  });
}
