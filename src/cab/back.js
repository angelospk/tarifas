// The back of the cab, as the mirror shows it and as it is for whoever looks round: headrests, seams, belts, a lamp, and the dog under the rear window.
import * as THREE from 'three';
import { curve, lerp, oval, puff, rbox, sm, stuff, sweep, tube } from './kit.js';

/** M: the cabin's materials. */
export function buildBack(cab, add, M) {
  const sq = (w) => Math.sign(w) * Math.abs(w) ** 0.5;
  /** A headrest: a cloth face, piping round it, on two rods. a, b, c: half its depth, height and width. */
  const rest = (x, y, z, a, b, c, lean) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.z = lean;
    cab.scene.add(g);
    add(puff(a, b, c, 0.5, 0.5, 36, 18), M.seatSide, 0, 0, 0, g);
    add(puff(a * 0.62, b * 0.8, c * 0.8, 0.42, 0.42, 28, 14), M.seat, a * 0.44, 0, 0, g);
    for (const [k, r, mat] of [[0.8, 0.0026, M.thread], [1.012, 0.0032, M.seat]]) add(tube(Array.from({ length: 32 }, (_, i) => { const w = (i / 32) * Math.PI * 2; return [a * (k < 1 ? 0.99 : 0.62), b * k * 0.95 * sq(Math.sin(w)), c * k * 0.95 * sq(Math.cos(w))]; }), r, 56, true, 5), mat, 0, 0, 0, g);
    for (const s of [-0.45, 0.45]) add(new THREE.CylinderGeometry(0.0055, 0.0055, 0.13, 10), M.chrome, -0.004, -b - 0.03, c * s, g);
  };
  rest(-0.58, 1.215, 0.37, 0.05, 0.085, 0.135, 0.2);
  for (const s of [-1, 1]) rest(-1.475, 1.15, s * 0.36, 0.042, 0.062, 0.118, 0.16);

  // seams of the bench's back: across below the shoulders, and round the armrest that folds out of the middle
  const on = (z, l, d = 0.068) => [-1.26 - l * 0.3 + d * 0.95, 0.5 + l * 0.95 + d * 0.3, z];
  const across = (z0, z1, l) => add(tube(Array.from({ length: 9 }, (_, i) => on(lerp(z0, z1, i / 8), l)), 0.0032, 40, false, 6), M.seatSide);
  across(-0.31, -0.115, 0.5), across(0.115, 0.31, 0.5), across(-0.115, 0.115, 0.545);
  for (const s of [-1, 1]) add(tube([on(s * 0.115, 0.05), on(s * 0.115, 0.3), on(s * 0.115, 0.545)], 0.0032, 30, false, 6), M.seatSide);

  // the belts at the back: out of the pillar and down beside whoever sits there
  for (const s of [-1, 1]) {
    add(sweep(curve([[-1.335, 1.205, s * 0.612], [-1.3, 1.12, s * 0.596], [-1.285, 1.02, s * 0.588], [-1.235, 0.84, s * 0.58], [-1.17, 0.62, s * 0.572]], 18), () => oval(0.0235, 0.0012, 10, 0.4), [0, 0, 1]), M.belt);
    add(rbox(0.06, 0.036, 0.02, 0.008), M.plastic, -1.338, 1.212, s * 0.62).rotation.set(s * 0.35, 0, -0.3);
    add(rbox(0.034, 0.05, 0.007, 0.003), M.satin, -1.268, 0.965, s * 0.582);
  }
  // a lamp in the roof, and the third brake light
  add(rbox(0.085, 0.014, 0.15, 0.006), M.pillar, -0.93, 1.414, 0).rotation.z = 0.05;
  add(rbox(0.045, 0.006, 0.1, 0.003), stuff({ color: 0xe9e5d8, roughness: 0.35, clearcoat: 1 }), -0.93, 1.4065, 0).rotation.z = 0.05;
  add(rbox(0.03, 0.022, 0.2, 0.008), M.plastic, -1.165, 1.366, 0);
  add(puff(0.12, 0.022, 0.085, 0.6, 0.5, 28, 12), M.belt, -1.59, 0.975, -0.16); // the dog, on its cushion
  return dog(cab, -1.6, 0.993, -0.16);
}

/** It has said yes to everything since 1987. Its head hangs loose, and goes with the bends, the brakes and the holes in the road. */
function dog(cab, x, y, z) {
  const coat = new THREE.Color(0x8a5a2c), dark = new THREE.Color(0x2c1a10), pale = new THREE.Color(0xcfae83), black = new THREE.Color(0x070606), red = new THREE.Color(0x9b1c1c);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  /** Soft lumps in one shape: [half sizes, where, colour, turned about z, about x]. */
  const lumps = (L) => {
    const p = [], n = [], c = [], idx = [];
    for (const [r, at, col, rz = 0, rx = 0] of L) {
      const g = puff(...r, 0.95, 0.95, 14, 9).rotateX(rx).rotateZ(rz).translate(...at), base = p.length / 3;
      p.push(...g.attributes.position.array), n.push(...g.attributes.normal.array);
      for (let i = 0; i < g.attributes.position.count; i++) c.push(col.r, col.g, col.b);
      for (const i of g.index.array) idx.push(base + i);
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  };
  const all = new THREE.Group(), head = new THREE.Group();
  all.position.set(x, y, z);
  all.rotation.y = 0.12;
  const both = (f) => [-1, 1].map(f);
  all.add(lumps([[[0.075, 0.042, 0.042], [-0.01, 0.055, 0], coat], [[0.036, 0.046, 0.034], [0.045, 0.088, 0], coat, -0.35], [[0.03, 0.036, 0.029], [0.06, 0.075, 0], pale, -0.3],
    ...both((s) => [[0.05, 0.013, 0.014], [0.075, 0.012, s * 0.026], coat]), ...both((s) => [[0.034, 0.03, 0.016], [-0.045, 0.03, s * 0.036], coat]), [[0.034, 0.007, 0.034], [0.056, 0.118, 0], red, -0.3]]));
  head.position.set(0.062, 0.135, 0);
  head.add(lumps([[[0.042, 0.037, 0.037], [0.006, 0.022, 0], coat], [[0.028, 0.02, 0.022], [0.046, 0.012, 0], pale], [[0.009, 0.008, 0.011], [0.073, 0.021, 0], black],
    ...both((s) => [[0.0055, 0.0065, 0.0055], [0.039, 0.036, s * 0.0165], black]), ...both((s) => [[0.016, 0.034, 0.008], [-0.004, 0.012, s * 0.039], dark, 0.15, s * -0.22])]));
  all.add(head);
  cab.scene.add(all);
  const nod = { a: 0, va: 0, b: 0, vb: 0 };
  /** accel, lateral: of the cab, m/s². push: what a bump does, m/s² upwards. speed: m/s, which shakes it. */
  return (dt, { accel, lateral, push, speed }) => {
    const d = Math.min(dt, 0.033), shake = sm(0.5, 14, speed) * 14 * (Math.random() - 0.5);
    nod.va += (-nod.a * 90 - nod.va * 1.6 + accel * 3.4 - push * 5 + shake) * d;
    nod.vb += (-nod.b * 110 - nod.vb * 2 + lateral * 2.6 + shake * 0.3) * d;
    for (const [k, v, most] of [['a', 'va', 0.34], ['b', 'vb', 0.26]]) nod[k] = Math.max(-most, Math.min(most, nod[k] + nod[v] * d));
    head.rotation.set(nod.b, nod.b * 0.6, nod.a);
  };
}
