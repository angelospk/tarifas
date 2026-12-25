// What a street seller has at a red light, as it is once it is in the cab: a scented tree at the mirror, a magnet on the taximeter, and company for the dog under the rear window (back.js).
// And a paper cone of chestnuts from the street, which gets emptier with every passenger who takes one.
// Fetched by own.js for those who have bought any of it. All of it wears the shaders the cab has already, so nothing has to be compiled for it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { inSteps } from '../breathe.js';
import { bought, PIECES } from '../game/bought.js';
import { driver } from '../game/driver.js';
import { SMALL } from '../level.js';
import { TOUCH } from '../ui/touch.js';
import { carve, compiled, mesh, panel, puff, rbox, stuff } from './kit.js';

const FACE = -Math.PI / 2; // towards the back of the cab
const clamp = THREE.MathUtils.clamp;
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w, c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { g: c.getContext('2d'), t };
}

// ---------------------------------------------------------------- the tree
const TREE = { w: 0.046, h: 0.074, string: 0.036 };
/** Three tiers and a foot, from the top down the right side: [how far from the middle, how high], in parts of its size. */
const TIERS = [[0, 0.5], [0.1, 0.39], [0.27, 0.22], [0.17, 0.225], [0.38, 0.0], [0.25, 0.005], [0.5, -0.27], [0.16, -0.27], [0.18, -0.5]];
function tree(M) {
  const { w, h, string } = TREE, all = new THREE.Group(), s = new THREE.Shape(), side = TIERS.map(([x, y]) => [x * w, y * h]), { g, t } = canvas(256, 412);
  s.moveTo(...side[0]);
  for (const [x, y] of side.slice(1)) s.lineTo(x, y);
  for (const [x, y] of side.slice(1).reverse()) s.lineTo(-x, y);
  s.closePath();
  g.fillStyle = '#1c7a3c', g.fillRect(0, 0, 256, 412);
  g.strokeStyle = '#0e5528', g.lineWidth = 7, g.lineCap = 'round';
  for (let y = 62; y < 316; y += 21) for (let x = -120 + ((y / 21) % 2) * 14; x < 390; x += 28) g.beginPath(), g.moveTo(x, y), g.lineTo(x + 9, y + 15), g.stroke(); // needles
  g.fillStyle = '#f2efdf', g.fillRect(0, 322, 256, 90);
  g.fillStyle = '#1c7a3c', g.textAlign = 'center', g.font = '800 34px Arial', g.fillText('ΠΕΥΚΟ', 128, 372, 80);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0014, bevelEnabled: false }), { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  mesh(geo.translate(0, -string - h / 2, -0.0007), stuff({ map: t, roughness: 0.7 }), all);
  mesh(new THREE.CylinderGeometry(0.0006, 0.0006, string, 5).translate(0, -string / 2, 0), M.thread, all, false);
  return all;
}

// ---------------------------------------------------------------- the magnet
const PLATE = [0.084, 0.047];
/** As it is sold in every kiosk, for whoever has children at home. */
function plate(woman) {
  const { g, t } = canvas(672, 376), text = (s, y, size) => ((g.font = `800 ${size}px "Arial Narrow", Arial`), g.fillText(s, 336, y, 584));
  const blue = g.createLinearGradient(0, 0, 0, 376);
  blue.addColorStop(0, '#2350a8'), blue.addColorStop(1, '#143078');
  g.fillStyle = blue, g.fillRect(0, 0, 672, 376);
  g.strokeStyle = '#e9e4d2', g.lineWidth = 8, g.strokeRect(20, 20, 632, 336);
  g.fillStyle = '#fbf7ea', g.textAlign = 'center';
  text('ΜΗΝ ΤΡΕΧΕΙΣ,', 168, 122), text(woman ? 'ΜΑΜΑ' : 'ΜΠΑΜΠΑ', 306, 134);
  return t;
}
function magnet() {
  const all = new THREE.Group(), [w, h] = PLATE, face = stuff({ map: plate(driver.woman), roughness: 0.24, clearcoat: 0.8 });
  mesh(rbox(w, h, 0.0032, 0.0014), stuff({ color: 0xc4c7ca, metalness: 1, roughness: 0.3 }), all);
  mesh(panel(w - 0.003, h - 0.003, 0.0022).translate(0, 0, 0.0018), face, all, false);
  Object.assign(all.userData, { face, woman: driver.woman });
  return all;
}

// ---------------------------------------------------------------- the dog
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const bone = (x, y, z, [ax, ay, az], [bx, by, bz], ra, rb) => {
  const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
  return Math.hypot(px - ux * t, py - uy * t, pz - uz * t) - (ra + (rb - ra) * t);
};
/** Bones in millimetres: [from, to, how thick there and there, how softly it joins the rest, whether there is one on either side]. */
const flesh = (bones) => (x, y, z) => bones.reduce((d, [a, b, ra, rb, k, twin]) => smin(d, bone(x * 1000, y * 1000, (twin ? Math.abs(z) : z) * 1000, a, b, ra, rb), k), 99) / 1000;
// it lies on its belly and looks ahead, towards +x. The head sits on a pin in the neck
const BODY = [[[-36, 18, 0], [16, 21, 0], 17, 16.5, 10], [[-36, 13, 13], [-19, 8, 19], 12.5, 7.5, 8, 1], [[-20, 6, 19], [-8, 5.5, 20], 6, 5, 5, 1], [[14, 13, 11], [30, 7, 11.5], 9.5, 6.5, 8, 1], [[30, 6.5, 11.5], [47, 5.8, 11], 6, 5.6, 5, 1], [[17, 24, 0], [29, 44, 0], 14, 8.5, 9], [[-50, 14, 0], [-62, 7, 12], 5, 3.6, 6], [[-62, 6, 12], [-50, 5, 28], 3.8, 2.6, 4]];
const NECK = [0.029, 0.047];
const HEAD = [[[-1, 9, 0], [8, 10, 0], 14.2, 13, 6], [[14, 5, 0], [28, 2.5, 0], 9, 7, 6], [[-1, 17, 11.5], [-5, -5, 17.5], 4.6, 6.6, 4, 1]];
/** As flock on plastic: lighter below and at the muzzle, darker on the back and the ears. At which place of a strip of colours, from 0 to 1. */
const COATS = [[210, 170, 116], [150, 96, 48], [66, 38, 20]];
function* dog() {
  const h = SMALL ? 0.0032 : 0.0023, { g, t } = canvas(64, 4), all = new THREE.Group(), head = new THREE.Group();
  const strip = g.createLinearGradient(2, 0, 62, 0);
  COATS.forEach(([r, gr, b], i) => strip.addColorStop(i / 2, `rgb(${r},${gr},${b})`));
  g.fillStyle = strip, g.fillRect(0, 0, 64, 4);
  const coat = stuff({ map: t, roughness: 0.86, specularIntensity: 0.5 }), dark = stuff({ color: 0x0c0a09, roughness: 0.12, clearcoat: 0.8 });
  const part = function* (bones, lo, hi, paint) {
    const m = yield* carve(flesh(bones), lo, hi, h, (...p) => [paint(...p), 0, 0]), { color, position } = m.attributes;
    m.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: position.count * 2 }, (_, i) => (i % 2 ? 0.5 : (color.getX(i >> 1) * 60 + 2) / 64)), 2)); // colours in the points would take a shader of their own
    m.deleteAttribute('color');
    return m;
  };
  const S = THREE.MathUtils.smoothstep;
  mesh(yield* part(BODY, [-0.072, -0.001, -0.04], [0.058, 0.058, 0.04], (x, y, z) => clamp(0.5 * S(y, 0.004, 0.013) + 0.45 * S(y, 0.027, 0.036) * S(-x, -0.022, 0.004) - 0.3 * S(x, 0.03, 0.04) * S(-y, -0.012, -0.008) - 0.35 * S(x, 0.024, 0.032) * S(0.007 - Math.abs(z), 0, 0.004), 0, 1)), coat, all);
  head.position.set(...NECK, 0);
  all.add(head);
  mesh(yield* part(HEAD, [-0.024, -0.02, -0.03], [0.04, 0.03, 0.03], (x, y, z) => clamp(0.5 + 0.5 * S(Math.abs(z), 0.0125, 0.0155) * S(-x, -0.008, -0.002) - 0.5 * S(x, 0.014, 0.024) + 0.16 * S(y, 0.014, 0.022), 0, 1)), coat, head);
  mesh(puff(0.0032, 0.0028, 0.0042, 1, 1, 14, 10).translate(0.0345, 0.0052, 0), dark, head, false);
  for (const s of [-1, 1]) mesh(puff(0.0024, 0.0027, 0.0025, 1, 1, 12, 8).translate(0.0178, 0.0128, s * 0.0078), dark, head, false);
  mesh(new THREE.TorusGeometry(0.0108, 0.0019, 8, 28).rotateX(Math.PI / 2).rotateZ(-0.5).translate(0.0245, 0.0375, 0), stuff({ color: 0xb3261e, roughness: 0.45 }), all);
  Object.assign(all.userData, { head });
  return all;
}

// ---------------------------------------------------------------- the chestnuts
const CONE = { r: 0.036, h: 0.115 };
/** Where they lie, from the bottom up: whoever takes one takes the uppermost. [across, up, towards the driver, how it is turned] */
const PILE = [[-0.013, -0.017, -0.008, 0.4], [0.013, -0.016, 0.009, 2.1], [-0.017, 0.002, 0.012, 1.2], [0.018, 0.003, -0.009, 3.6], [-0.004, 0.005, -0.017, 5.1], [0.003, 0.017, 0.006, 2.7]];
function nuts() {
  const { r, h } = CONE, all = new THREE.Group(), { g, t } = canvas(256, 128), of = (l) => l.map(([x, y]) => new THREE.Vector2(x, y));
  g.fillStyle = '#c3a878', g.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 260; i++) (g.fillStyle = i % 2 ? 'rgba(120,90,50,.10)' : 'rgba(255,240,210,.10)'), g.fillRect((i * 97) % 256, (i * 53) % 128, 14 + (i % 9), 1);
  (g.fillStyle = 'rgba(90,64,34,.55)'), g.fillRect(70, 0, 3, 128); // where the paper ends
  mesh(new THREE.LatheGeometry(of([[0.002, -h], [r * 0.52, -h * 0.5], [r, 0], [r * 1.02, 0.0014], [r * 0.95, 0.0006], [r * 0.5, -h * 0.5]]), 28), stuff({ map: t, roughness: 0.85 }), all);
  const one = (x, y, z, turn) => new THREE.SphereGeometry(0.0128, 14, 10).scale(1.12, 0.8, 1).rotateX(0.5).rotateY(turn).translate(x, y, z), shell = stuff({ color: 0x3f1d0d, roughness: 0.3, clearcoat: 0.5 });
  const pile = mesh(mergeGeometries(PILE.map((p) => one(...p))), shell, all), cut = mesh(mergeGeometries(PILE.map(([x, y, z, turn]) => new THREE.SphereGeometry(0.0062, 8, 6).scale(1, 0.5, 0.42).translate(0, 0.0088, 0).rotateX(0.5).rotateY(turn).translate(x, y, z))), stuff({ color: 0xe0c38a, roughness: 0.7 }), all, false); // slit before they go on the fire
  Object.assign(all.userData, { parts: [pile, cut] });
  return all;
}

// ---------------------------------------------------------------- where it goes
/** x: ahead, y: up, z: to the right of the middle of the cab; turn: towards the driver, lean: back. up: on a phone held upright, which sees less to the right. */
const BEHIND = { at: [0.705, 1.03, 0.025], turn: 0.2, lean: 0.05 }; // stuck behind the taximeter, next to the magnet
const PLACE = {
  tree: { at: [0.342, 1.3, 0.006], turn: 0.42, up: { at: [0.335, 1.3, -0.142], turn: 0.3 } },
  magnet: { at: [0.6665, 1.0075, -0.055], turn: 0.34, lean: 0.12 }, // on top of the taximeter
  dog: { at: [0.742, 0.905, 0.25], turn: 0.55, up: { at: [0.635, 0.906, -0.183], turn: 0.2 } }, // to the right of the icon, or between the dials and the taximeter
  nuts: TOUCH ? BEHIND : { at: [0.476, 0.868, 0.062], turn: 0.3, lean: -0.25, up: BEHIND }, // its tip between the slats of a vent, to the right of the driver's arm. On a phone the pedals are there
};

export class Trinkets {
  constructor(cabin, view) {
    Object.assign(this, { cabin, view, made: {}, up: cabin.camera.aspect < 1 });
    this.swing = { a: 0, va: 0, b: 0, vb: 0, w: 0, vw: 0 }; // the tree: forward, sideways, and round its string
    this.nod = { a: 0, va: 0, b: 0, vb: 0 }; // the head: up and down, and to the sides
  }
  /** Makes one of them and hands it to the card. It is seen once `update` says so. */
  async make(id) {
    const { cabin } = this, thing = id === 'dog' ? await inSteps(dog()) : { tree, magnet, nuts }[id](cabin.mat), g = new THREE.Group();
    g.add(thing);
    this.put(id, g);
    thing.visible = false;
    cabin.scene.add(g);
    cabin.hideRear.push(g); // the mirror does without, and shows it again after that
    await compiled(this.view, cabin, [g]);
    this.made[id] = g;
  }
  /** Where it is seen: that depends on how the picture is held. */
  put(id, g) {
    const { at, turn, lean = 0 } = (this.up && PLACE[id].up) || PLACE[id];
    g.position.set(...at);
    g.userData.turn = FACE - turn + (id === 'dog' ? -Math.PI / 2 : 0); // it looks where the others have their right side
    g.children[0].rotation.set(-lean, g.userData.turn, 0, 'YXZ');
  }
  update(dt, car, has) {
    const { tree, magnet, dog, nuts } = this.made, d = Math.min(dt, 0.033), { swing: S, nod: N, cabin } = this, { accel, lateral } = car;
    const up = cabin.camera.aspect < 1, turned = up !== this.up;
    this.up = up;
    for (const [id, g] of Object.entries(this.made)) (g.children[0].visible = has.has(id)), turned && this.put(id, g);
    if (tree) {
      // lighter than the beads next to it: it swings faster, and turns on its string
      const { a, b } = cabin.swing;
      S.va += ((a - S.a) * 120 - S.va * 3) * d, (S.a += S.va * d);
      S.vb += ((b - S.b) * 120 - S.vb * 3) * d, (S.b += S.vb * d);
      S.vw += (-S.w * 7 - S.vw * 0.7 + lateral * 0.8 - accel * 0.5) * d, (S.w = clamp(S.w + S.vw * d, -0.9, 0.9));
      tree.rotation.set(S.b, 0, S.a);
      tree.children[0].rotation.y = tree.userData.turn + S.w;
    }
    if (magnet && magnet.children[0].userData.woman !== driver.woman) {
      const { face } = Object.assign(magnet.children[0].userData, { woman: driver.woman });
      face.map.dispose(), (face.map = plate(driver.woman));
    }
    if (nuts && nuts.userData.left !== bought.nuts) {
      const { parts } = nuts.children[0].userData;
      nuts.userData.left = bought.nuts;
      for (const { geometry: q } of parts) q.setDrawRange(0, (q.index.count / PIECES) * bought.nuts);
    }
    if (dog) {
      // a weight on a pin: braking throws the nose down, a bump sets it going, and the road never lets it rest entirely
      const { springs } = car, shake = (Math.random() - 0.5) * Math.min(Math.abs(car.v), 14) * 0.9;
      N.va += (-N.a * 150 - N.va * 2.2 + accel * 7.5 - (springs?.push || 0) * 5 + shake) * d, (N.a = clamp(N.a + N.va * d, -0.55, 0.4));
      N.vb += (-N.b * 110 - N.vb * 2.2 - lateral * 5) * d, (N.b = clamp(N.b + N.vb * d, -0.5, 0.5));
      dog.children[0].userData.head.rotation.set(N.b * 0.5, N.b, N.a);
    }
  }
}
