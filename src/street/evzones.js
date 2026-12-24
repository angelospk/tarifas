// The Evzones of the Presidential Guard, drawn: one figure with both of its dresses, in one draw call near by and one further off. Where each of them
// is and what he does is written down in drill.js; this is how it looks and sounds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pose } from '../actors/gait.js';
import { follow } from '../picture/motion.js';
import { WEAVE } from '../world/grain.js';
import { casts, CLOSE, MIDDLE } from '../world/rings.js';
import { changed, dress, DOWN, floor, GATE, PACE, parade, SHOUTS, slow, TOMB } from './drill.js';

const REACH = 170, KERB = 0.14; // metres: further away nobody is drawn
const RED = 0xa8161a, BLACK = 0x0e0e10, CREAM = 0xeee8da, WHITE = 0xf6f4ee, SKIN = 0xc08e6a, GOLD = 0xc8a04a, STEEL = 0xa9aeb2, DARK = 0x14182a;
const COATS = { winter: 0x161d38, summer: 0xa88f68 };

// ---------------------------------------------------------------- the figure
// It looks towards +x, its right side at +z, and is 1.75 m tall without the cap; those who serve are made larger: nobody under 1.87 is taken.
// part.x, what it moves with: 0 body, 1 and 2 left and right leg, 3 and 4 arms, 5 kilt, 6 rifle, 7 tassel, 8 and 9 what hangs from the knees.
// part.y, when it is there: 0 always, 1 in white, 2 in the long coat, 3 the coat's own cloth, dyed.
const BODY = 0, KILT = 5, GUN = 6, TASSEL = 7, ALWAYS = 0, INWHITE = 1, INCOAT = 2, CLOTH = 3;
class Figure {
  constructor(fine) { (this.fine = fine), (this.parts = []); }
  add(g, colour, limb = BODY, when = ALWAYS) {
    const n = g.attributes.position.count, c = new THREE.Color(colour), col = new Float32Array(n * 3), part = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3), (part[i * 2] = limb), (part[i * 2 + 1] = when);
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)), g.setAttribute('part', new THREE.BufferAttribute(part, 2));
    this.parts.push(g);
    return this;
  }
  /** Stacked ellipses: [y, half its width (z), half its depth (x), x, z]. folds: how many pleats, deep: how deep at the hem. */
  loft(rings, seg, colour, limb, when, folds = 0, deep = 0) {
    const p = [], idx = [], n = folds ? folds * 2 : seg, w = n + 1;
    rings.forEach(([y, rz, rx, x = 0, z = 0], r) => {
      for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, f = folds && i % 2 ? 1 - (deep * r) / (rings.length - 1) : 1; p.push(x + Math.cos(a) * rx * f, y, z + Math.sin(a) * rz * f); }
      if (r) for (let i = 0; i < n; i++) { const a = (r - 1) * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(idx), g.computeVertexNormals(), this.add(g, colour, limb, when);
    if (folds) for (let i = 0, c = g.attributes.color; i < c.count; i++) if ((i % w) % 2) c.setXYZ(i, c.getX(i) * 0.7, c.getY(i) * 0.72, c.getZ(i) * 0.76); // less light gets into the pleats
    return this;
  }
  ball(x, y, z, sx, sy, sz, colour, limb, when, seg = this.fine ? 12 : 6) { return this.add(new THREE.SphereGeometry(1, seg, Math.ceil(seg * 0.7)).scale(sx, sy, sz).translate(x, y, z), colour, limb, when); }
  box(w, h, d, x, y, z, colour, limb, when, tilt = 0) { return this.add(new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), colour, limb, when); }
  rod(pts, r, colour, limb, when, sides = 5, seg = 10) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, sides), colour, limb, when); }
  done() { const g = mergeGeometries(this.parts); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.4); return g; }
}

/** In steps: see breathe.js. */
export function* evzone(fine) {
  const k = new Figure(fine), S = fine ? 18 : 8;
  // ---- head: the red cap with its badge, and the long black tassel over the right shoulder
  k.ball(0.004, 1.645, 0, 0.095, 0.11, 0.08, SKIN), k.ball(0.028, 1.578, 0, 0.07, 0.078, 0.062, SKIN);
  k.loft([[1.42, 0.058, 0.06], [1.52, 0.048, 0.052], [1.58, 0.05, 0.056]], fine ? 10 : 6, SKIN);
  k.ball(-0.018, 1.655, 0, 0.092, 0.085, 0.084, 0x1a120d); // cut short
  k.loft([[1.692, 0.092, 0.107, 0], [1.72, 0.098, 0.114, -0.004], [1.76, 0.094, 0.11, -0.01], [1.785, 0.07, 0.082, -0.014], [1.795, 0.001, 0.001, -0.014]], fine ? 20 : 8, RED);
  if (fine) {
    k.add(new THREE.ConeGeometry(0.016, 0.05, 7).rotateZ(-0.3).translate(0.102, 1.618, 0), SKIN);
    for (const s of [-1, 1]) k.ball(0.092, 1.645, s * 0.031, 0.008, 0.008, 0.009, 0x15110f, 0, 0, 6), k.box(0.008, 0.007, 0.034, 0.096, 1.668, s * 0.033, 0x1a120d), k.ball(0, 1.625, s * 0.082, 0.016, 0.026, 0.009, SKIN, 0, 0, 7);
    k.box(0.006, 0.006, 0.036, 0.093, 1.567, 0, 0x7c4a3c);
    k.add(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 12).rotateZ(Math.PI / 2 - 0.1).translate(0.109, 1.738, 0), 0xd8d2b8), k.box(0.01, 0.022, 0.006, 0.113, 1.738, 0, 0x2f5fa8), k.box(0.01, 0.006, 0.022, 0.113, 1.738, 0, 0x2f5fa8);
  }
  k.loft([[1.795, 0.012, 0.012, -0.01, 0.02], [1.79, 0.024, 0.02, 0, 0.085], [1.7, 0.03, 0.022, 0.012, 0.112], [1.5, 0.036, 0.024, 0.05, 0.142], [1.3, 0.04, 0.022, 0.118, 0.135], [1.08, 0.046, 0.022, 0.142, 0.122], [1.04, 0.03, 0.014, 0.142, 0.12]], fine ? 9 : 5, BLACK, TASSEL);
  // ---- the coat: two rows of buttons that meet at the belt, a light blue collar, red along every edge
  k.loft([[0.98, 0.146, 0.112], [1.08, 0.15, 0.112, 0.002], [1.24, 0.176, 0.126, 0.01], [1.34, 0.186, 0.122, 0.004], [1.4, 0.17, 0.1, -0.006], [1.44, 0.118, 0.077, -0.012], [1.475, 0.068, 0.064, -0.01]], S, 0xffffff, BODY, CLOTH);
  k.loft([[1.445, 0.072, 0.07, -0.006], [1.5, 0.062, 0.064, -0.004]], fine ? 14 : 8, 0x3d7fc0);
  const front = (z, y) => 0.012 + 0.124 * Math.sqrt(Math.max(0, 1 - (z / (y > 1.2 ? 0.182 : 0.156)) ** 2)) + (y > 1.36 ? -0.03 : 0); // where the chest is, z beside the middle
  const across = fine ? 8 : 0;
  for (const s of [-1, 1]) for (let i = 0; i < across; i++) { const y = 1.38 - i * 0.043, z = s * (0.128 - i * 0.0115); k.ball(front(z, y), y, z, 0.008, 0.011, 0.011, GOLD, BODY, INCOAT, 6); }
  // ---- the white dress: a full shirt, and over it a dark waistcoat worked with gold thread
  k.loft([[0.98, 0.144, 0.11], [1.1, 0.15, 0.108, 0.002], [1.24, 0.17, 0.12, 0.01], [1.34, 0.18, 0.116, 0.004], [1.41, 0.165, 0.092, -0.008], [1.45, 0.11, 0.074, -0.012], [1.475, 0.066, 0.062, -0.01]], S, WHITE, BODY, INWHITE);
  for (const s of [-1, 1]) {
    const g = [];
    for (const [y, a] of [[1.03, 0.055], [1.16, 0.05], [1.3, 0.055], [1.405, 0.075]]) g.push([y, a]);
    // each half of it from the open front round to the back
    const p = [], idx = [], n = fine ? 9 : 4;
    g.forEach(([y, open], r) => {
      const top = r === 3;
      for (let i = 0; i <= n; i++) { const a = 0.32 + (i / n) * (Math.PI - 0.32), rx = (top ? 0.108 : 0.128 - 0.008 * (r === 0)) + 0.008, rz = (top ? 0.15 : r === 0 ? 0.156 : 0.176) + 0.004; p.push(Math.cos(a) * rx + 0.006 - (i === 0 ? open * 0.05 : 0), y, s * Math.sin(a) * rz); }
      if (r) for (let i = 0; i < n; i++) { const a = (r - 1) * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    });
    const half = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    half.setIndex(idx), half.computeVertexNormals();
    if (s < 0) for (let i = 0, N = half.attributes.normal; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
    k.add(half, DARK, BODY, INWHITE);
    if (fine) for (const [z0, z1, r] of [[0.05, 0.062, 0.0055], [0.078, 0.098, 0.004], [0.104, 0.13, 0.004]]) k.rod([1.05, 1.14, 1.24, 1.34].map((y, i) => { const z = z0 + (z1 - z0) * (i / 3) + (i % 2 ? 0.006 : -0.004); return [front(z, y) + 0.004, y, s * z]; }), r, GOLD, BODY, INWHITE, 4, 9);
  }
  yield;
  // ---- belt with a gilt buckle and two pouches
  k.loft([[0.985, 0.16, 0.124], [1.035, 0.16, 0.125]], S, BLACK);
  k.box(0.014, 0.046, 0.06, 0.128, 1.01, 0, GOLD);
  for (const s of [-1, 1]) k.box(0.045, 0.062, 0.07, 0.122, 0.995, s * 0.083, BLACK);
  // ---- the skirt of the coat, and the foustanella
  k.loft([[1.0, 0.152, 0.118], [0.9, 0.186, 0.156], [0.76, 0.226, 0.205], [0.635, 0.258, 0.242]], 0, 0xffffff, KILT, CLOTH, fine ? 26 : 9, 0.16);
  k.loft([[0.645, 0.25, 0.234], [0.628, 0.262, 0.246]], 0, RED, KILT, INCOAT, fine ? 26 : 9, 0.13);
  k.loft([[1.02, 0.15, 0.116], [0.95, 0.196, 0.17], [0.8, 0.288, 0.272], [0.6, 0.362, 0.35]], 0, WHITE, KILT, INWHITE, fine ? 60 : 13, fine ? 0.13 : 0.18);
  if (fine) for (let i = 0; i < 7; i++) k.rod([[0.13, 1.0, 0.008 + i * 0.012], [0.212, 0.88, 0.012 + i * 0.015], [0.292, 0.72, 0.014 + i * 0.018]], 0.007, i % 2 ? 0x2d62b0 : WHITE, KILT, INWHITE, 4, 4); // threads of blue and white from the belt
  else k.box(0.012, 0.3, 0.08, 0.222, 0.85, 0.05, 0x6f92c6, KILT, INWHITE, 0.5);
  for (const s of [-1, 1]) {
    const l = s < 0 ? 1 : 2, a = s < 0 ? 3 : 4;
    // ---- legs in white wool, garters with tassels, and the red shoes with their black pompons
    k.loft([[0.07, 0.044, 0.05, 0, s * 0.09], [0.16, 0.046, 0.054, -0.004, s * 0.09], [0.3, 0.058, 0.066, -0.014, s * 0.088], [0.44, 0.052, 0.058, 0, s * 0.086], [0.52, 0.06, 0.066, 0.002, s * 0.085], [0.7, 0.078, 0.088, 0.004, s * 0.082], [0.93, 0.088, 0.108, 0, s * 0.078]], fine ? 12 : 6, CREAM, l);
    k.loft([[0.415, 0.056, 0.064, -0.002, s * 0.087], [0.435, 0.056, 0.063, -0.001, s * 0.087]], fine ? 12 : 6, BLACK, l);
    k.loft([[0.43, 0.01, 0.01, 0.004, s * 0.146], [0.37, 0.019, 0.022, 0.004, s * 0.152], [0.28, 0.024, 0.028, 0.002, s * 0.154], [0.265, 0.012, 0.014, 0.002, s * 0.154]], fine ? 7 : 4, BLACK, l + 7);
    if (fine) k.rod([[-0.05, 0.425, s * 0.075], [-0.062, 0.36, s * 0.086], [0, 0.335, s * 0.13], [0.052, 0.36, s * 0.098], [0.05, 0.425, s * 0.08]], 0.005, BLACK, l, ALWAYS, 4, 10);
    k.ball(0.048, 0.047, s * 0.09, 0.135, 0.045, 0.05, 0x6d1b1a, l), k.box(0.25, 0.022, 0.09, 0.05, 0.012, s * 0.09, 0x1c1512, l);
    if (fine) k.loft([[0.055, 0.047, 0.066, -0.012, s * 0.09], [0.085, 0.049, 0.062, -0.006, s * 0.09]], 10, BLACK, l);
    k.ball(0.19, 0.082, s * 0.09, 0.056, 0.054, 0.056, BLACK, l, ALWAYS, fine ? 10 : 6);
    // ---- sleeves: narrow with a red cuff on the coat; as wide as a sail and open on the shirt
    k.loft([[0.86, 0.037, 0.04, 0.03, s * 0.236], [0.98, 0.043, 0.047, 0.012, s * 0.235], [1.1, 0.049, 0.053, -0.004, s * 0.232], [1.24, 0.055, 0.06, -0.008, s * 0.214], [1.34, 0.06, 0.066, -0.006, s * 0.192], [1.4, 0.05, 0.058, -0.006, s * 0.168], [1.43, 0.02, 0.03, -0.008, s * 0.14]], fine ? 10 : 6, 0xffffff, a, CLOTH);
    if (fine) k.loft([[0.86, 0.0385, 0.0415, 0.03, s * 0.236], [0.874, 0.0395, 0.0425, 0.028, s * 0.236]], 10, RED, a, INCOAT), k.loft([[0.93, 0.043, 0.047, 0.02, s * 0.236], [0.938, 0.043, 0.047, 0.019, s * 0.236]], 10, RED, a, INCOAT);
    k.loft([[0.9, 0.032, 0.035, 0.028, s * 0.237], [1.04, 0.045, 0.05, 0, s * 0.234]], fine ? 9 : 5, WHITE, a, INWHITE);
    k.loft([[0.92, 0.075, 0.145, -0.03, s * 0.252], [1.0, 0.08, 0.135, -0.022, s * 0.25], [1.14, 0.074, 0.1, -0.012, s * 0.238], [1.28, 0.068, 0.078, -0.008, s * 0.21], [1.37, 0.06, 0.067, -0.006, s * 0.182], [1.43, 0.022, 0.032, -0.008, s * 0.14]], 0, WHITE, a, INWHITE, fine ? 9 : 4, 0);
    if (fine) k.loft([[0.84, 0.021, 0.025, 0.034, s * 0.238], [0.96, 0.027, 0.032, 0.014, s * 0.236]], 8, SKIN, a);
    k.ball(0.036, 0.815, s * 0.238, 0.034, 0.052, 0.026, SKIN, a, ALWAYS, fine ? 9 : 5);
  }
  yield;
  // ---- the rifle, standing on its butt, with its bayonet and a red sling
  k.box(0.115, 0.3, 0.04, -0.012, 0.15, 0, 0x211713, GUN), k.box(0.06, 0.26, 0.042, 0.004, 0.42, 0, 0x1c1512, GUN, ALWAYS, 0.08), k.box(0.042, 0.36, 0.04, 0.012, 0.7, 0, 0x211713, GUN);
  k.box(0.02, 0.26, 0.02, 0.014, 0.98, 0, 0x26282b, GUN), k.box(0.022, 0.24, 0.007, 0.0, 1.22, 0, STEEL, GUN);
  if (fine) k.box(0.03, 0.05, 0.05, -0.02, 0.5, 0.02, 0x2c2e31, GUN), k.box(0.012, 0.035, 0.012, 0.03, 1.09, 0, 0x26282b, GUN);
  k.box(0.008, 0.62, 0.03, 0.045, 0.52, 0, 0x9c1b1a, GUN);
  return k.done();
}

const BENT = `#include <common>
      attribute vec2 part; attribute vec4 iLeg, iFoot, iArmL, iArmR, iGun, iCoat;
      mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
      vec3 dye(float f){ vec3 c = mod(floor(f / vec3(65536., 256., 1.)), 256.) / 255.; return c * c; }`;
// iLeg: thigh and knee, left and right. iFoot: both ankles, how much lower than standing the body is, how far the tassel swings.
// iArm: how far it swings forward, how much the elbow bends, how far out, and what the bend takes back. iGun: where the butt is and how far the rifle
// leans back. iCoat: the cloth, or 0 for the white dress; how far the rifle leans to the right, how far the kilt swings, and the turn of the head.
const POSED = `
      vec3 objectNormal = normal, q = position; int limb = int(part.x + .5), when = int(part.y + .5); float side = position.z < 0. ? -1. : 1.;
      if (limb == 1 || limb == 2) {
        vec2 b = limb == 1 ? iLeg.xy : iLeg.zw; float ankle = (limb == 1 ? iFoot.x : iFoot.y) * step(position.y, .1), knee = b.y * smoothstep(.57, .39, position.y);
        q.xy = rot2(ankle) * (q.xy - vec2(0., .07)) + vec2(0., .07);
        q.xy = rot2(-knee) * (q.xy - vec2(0., .48)) + vec2(0., .48);
        q.xy = rot2(b.x) * (q.xy - vec2(0., .92)) + vec2(0., .92);
        objectNormal.xy = rot2(b.x - knee + ankle) * objectNormal.xy;
      } else if (limb > 7) { // hangs straight down from the knee, wherever that is
        q.xy += rot2(limb == 8 ? iLeg.x : iLeg.z) * vec2(0., -.49) + vec2(0., .49);
      } else if (limb == 5) { // the cloth lies on a leg that is lifted, and hangs from one that is behind
        float low = smoothstep(1., .72, position.y), l = iLeg.x, r = iLeg.z, w = smoothstep(-.07, .07, position.z), up = mix(max(l, 0.), max(r, 0.), w), back = mix(min(l, 0.), min(r, 0.), w);
        float fore = smoothstep(-.1, .16, position.x), a = low * (up * .82 * fore + back * .6 * (1. - fore)) + low * iCoat.z * .25;
        q.xy = rot2(a) * (q.xy - vec2(0., .97)) + vec2(0., .97); objectNormal.xy = rot2(a) * objectNormal.xy;
        q.z += low * iCoat.z * .03;
      } else if (limb == 3 || limb == 4) {
        vec4 A = limb == 3 ? iArmL : iArmR; float e = smoothstep(1.17, 1.05, position.y), c = cos(A.z), s = sin(A.z) * side; vec3 at = vec3(0., 1.4, side * .195);
        q.xy = mix(q.xy, rot2(A.y) * (q.xy - vec2(0., 1.11)) + vec2(0., 1.11), e);
        q -= at; q.xy = rot2(A.w) * q.xy; q.yz = vec2(q.y * c + q.z * s, q.z * c - q.y * s); q.xy = rot2(A.x) * q.xy; q += at;
        vec3 n = objectNormal; n.xy = rot2(A.y * e + A.w) * n.xy; n.yz = vec2(n.y * c + n.z * s, n.z * c - n.y * s); n.xy = rot2(A.x) * n.xy; objectNormal = n;
      } else if (limb == 6) {
        float c = cos(iCoat.y), s = sin(iCoat.y);
        q.xy = rot2(iGun.w) * q.xy; objectNormal.xy = rot2(iGun.w) * objectNormal.xy;
        q.yz = vec2(q.y * c - q.z * s, q.z * c + q.y * s); objectNormal.yz = vec2(objectNormal.y * c - objectNormal.z * s, objectNormal.z * c + objectNormal.y * s);
        q += iGun.xyz;
      } else if (limb == 7) q.xz += vec2(iFoot.w, abs(iFoot.w) * .3) * smoothstep(1.7, 1.05, position.y);
      if ((when == 1) != (iCoat.x < .5) && when > 0) q = vec3(0., 1., 0.);`, PLACED = 'vec3 transformed = q; if (limb != 6) transformed.y += iFoot.z;';
const shade = new THREE.MeshDepthMaterial();
shade.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', BENT).replace('#include <begin_vertex>', POSED + PLACED); };
const cloth = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', BENT + ' varying float vSkin;').replace('#include <beginnormal_vertex>', POSED).replace('#include <begin_vertex>', PLACED + ' if (when == 3) vColor.rgb *= dye(iCoat.x); vSkin = step(.35, color.r - color.b);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSkin;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.86, .5, vSkin);');
  s.grainLess = '1. - .8 * vSkin';
};

const SETS = ['iLeg', 'iFoot', 'iArmL', 'iArmR', 'iGun', 'iCoat'];
function pool(geo, mat, max, rings) {
  const mesh = new THREE.InstancedMesh(geo, mat, max), a = {};
  for (const n of SETS) geo.setAttribute(n, (a[n] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  (mesh.frustumCulled = false), (mesh.count = 0), (mesh.visible = false);
  casts(mesh, rings).receiveShadow = true;
  mesh.customDepthMaterial = shade;
  follow(mesh);
  return { mesh, a, max, n: 0 };
}

// ---------------------------------------------------------------- arms and rifle
const UPPER = 0.29, LOWER = 0.31, clamp = (v, a, b) => Math.min(Math.max(v, a), b), ease = (t) => t * t * (3 - 2 * t);
/** How an arm has to be bent for the hand to be at (x, y, z). s: 1 for the right one. */
function reach([x, y, z], s) {
  const X = x, Y = y - 1.4, Z = z - s * 0.23, d = clamp(Math.hypot(X, Y, Z), 0.16, UPPER + LOWER - 0.002), b = Math.PI - Math.acos(clamp((UPPER ** 2 + LOWER ** 2 - d * d) / (2 * UPPER * LOWER), -1, 1));
  return [Math.atan2(X, -Y), b, Math.asin(clamp((s * Z) / d, -1, 1)), -Math.atan2(LOWER * Math.sin(b), UPPER + LOWER * Math.cos(b))];
}
const HANG = [0.03, 0.14, 0.13, -0.05];
/** The rifle in four places, and where the hands are: [butt x, y, z, leans back, leans right, right hand and left hand: how far up it they hold it, or null]. */
const HOLDS = [[0.1, 0, 0.3, 0.0, 0, 0.82, null], [0.25, 0.62, 0.1, 0.02, -0.16, 0.42, 0.72], [0.27, 0.95, -0.2, 0.12, 0.05, 0.4, -0.01], [0.27, 1.0, -0.27, 0.72, 0.2, null, -0.01]];
const grip = ([x, y, z, p, l], d) => { const c = Math.cos(p) * d; return [x - Math.sin(p) * d + 0.02, y + Math.cos(l) * c, z + Math.sin(l) * c]; };
const blend = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
/** g: 0 with the butt on the ground, 1 on the shoulder. Three movements, each of them quick, and a moment's rest after it. */
function arms(g) {
  const at = clamp(g, 0, 1) * 3, i = Math.min(2, Math.floor(at)), w = ease(clamp((at - i) / 0.5, 0, 1)), a = HOLDS[i], b = HOLDS[i + 1], gun = blend(a.slice(0, 5), b.slice(0, 5), w);
  const hand = (n, s) => { const [p, q] = [a[n], b[n]].map((d, k) => (d === null ? HANG : reach(grip(k ? b : a, d), s))); return p === q ? p : a[n] !== null && b[n] !== null ? reach(grip(gun, a[n] + (b[n] - a[n]) * w), s) : blend(p, q, w); };
  return { gun, right: hand(5, 1), left: hand(6, -1) };
}
const _walk = { stride: 1, reach: 0, pace: 1.5, phase: 0 }, _legs = [], _slow = {};
/** Everything the picture needs of one of them. p: as parade() has it. */
export function figure(p, size, out) {
  const { gun, right, left } = arms(p.gun), leg = out.iLeg, foot = out.iFoot;
  leg.fill(0), (foot[0] = foot[1] = foot[2] = foot[3] = 0);
  let sway = 0;
  if (p.kind === 'slow') {
    const s = slow(p.f, p.far / size, _slow), l = p.k % 2 ? 2 : 0, r = 2 - l; // the left leg first
    (leg[l] = s.free[0]), (leg[l + 1] = s.free[1]), (foot[l / 2] = s.free[2]), (leg[r] = s.stay[0]), (leg[r + 1] = s.stay[1]), (foot[r / 2] = s.stay[2]), (foot[2] = s.drop);
    // the right arm goes high up in front with the left leg, and back with the other one
    const w = s.up;
    if (l) (right[0] = 0.03 - 0.78 * w), (right[2] = 0.13 + 0.12 * w);
    else (right[0] = 0.03 + 2.35 * w), (right[1] = 0.14 + 0.3 * w * (2 - w)), (right[2] = 0.13 - 0.05 * w);
    (sway = (l ? -1 : 1) * Math.sin(p.f * Math.PI * 2) * 0.35), (foot[3] = 0.04 * Math.sin(p.f * Math.PI * 2 + 1));
  } else if (p.kind === 'quick') {
    (_walk.reach = (2 * p.far) / size), (_walk.phase = (p.k + p.f + 0.5) * Math.PI);
    pose(_walk, _legs);
    // straighter in the knee than somebody who is out for a stroll, and higher
    for (let n = 0; n < 2; n++) { const up = Math.max(0, Math.sin(_walk.phase + n * Math.PI - 0.75 * Math.PI)); leg[n * 2] = _legs[n * 2] + 0.16 * up, (leg[n * 2 + 1] = _legs[n * 2 + 1] * (1 - 0.4 * up)), (foot[n] = _legs[4 + n] + 0.1 * up); }
    foot[2] = _legs[6];
    if (p.gun > 0.99) (right[0] = 0.75 * Math.sin(_walk.phase)), (right[1] = 0.12);
    (sway = 0.3 * Math.sin(_walk.phase)), (foot[3] = 0.025 * Math.sin(_walk.phase * 2));
  } else if (p.kind === 'turn') { // round on one heel, and the other foot set down beside it
    const w = Math.sin(Math.PI * clamp((p.f - 0.45) / 0.45, 0, 1));
    (leg[2] = 0.7 * w), (leg[3] = 0.95 * w), (foot[1] = 0.1 * w), (sway = 0.2 * Math.sin(p.f * 6.3));
  } else if (p.kind === 'knock') gun[1] += 0.11 * Math.sin(Math.PI * clamp(p.f / 0.55, 0, 1)); // the butt comes down on the marble
  if (gun[1] > 0.3) gun[1] += foot[2];
  out.iArmL.splice(0, 4, ...left), out.iArmR.splice(0, 4, ...right), out.iGun.splice(0, 4, ...gun.slice(0, 4));
  (out.iCoat[1] = gun[4]), (out.iCoat[2] = sway), (out.iCoat[3] = 0);
  return out;
}
const dyed = (hex) => ((hex >> 16) & 255) * 65536 + ((hex >> 8) & 255) * 256 + (hex & 255);

// ---------------------------------------------------------------- they are there
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const NOBODY = { iLeg: [0, 0, 0, 0], iFoot: [0, 0, 0, 0], iArmL: [], iArmR: [], iGun: [], iCoat: [0, 0, 0, 0] };
export class Evzones {
  /** figures: near by, and further off. */
  constructor(street, figures) {
    const { g, k } = street, small = k < 0.45;
    Object.assign(this, { st: street, g, who: new Map(), close: small ? 13 : 30, frame: 0 });
    const mat = g.mats.lit('evzone', new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), cloth, { relief: [WEAVE, 0.16, 0.42, 0.25], moves: true });
    const rings = small ? CLOSE : CLOSE | MIDDLE;
    (this.near = pool(figures[0], mat, small ? 2 : 12, rings)), (this.far = pool(figures[1], mat, 24, rings));
    g.scene.add(this.near.mesh, this.far.mesh);
    this.walkers = g.people.others = []; // passers-by make way for them, and cars stop while they cross the street
  }
  /** Draws one empty copy of each, so that no shader is built later. */
  warm(on) { for (const { mesh } of [this.near, this.far]) (mesh.count = on ? 1 : 0), (mesh.visible = on); }
  update() {
    const { g, near, far, who } = this, { car, clock, city } = g, ms = clock.moment, dt = clamp((ms - (this.last ?? ms)) / 1000, 0, 1);
    (this.last = ms), (near.n = far.n = 0), (this.walkers.length = 0), this.frame++;
    const here = [];
    // all of them together only now and then: which of the two places is near, and who is on the way
    for (const site of [TOMB, GATE]) if (Math.hypot(site.x - car.x, site.z - car.z) < REACH || site.way.some(([x, z]) => Math.hypot(x - car.x, z - car.z) < REACH)) parade(site, ms, here);
    const { closed } = this.st, movers = here.length ? closed.movers(car.x, car.z) : [];
    for (const p of here) {
      const d2 = (p.x - car.x) ** 2 + (p.z - car.z) ** 2;
      if (d2 > REACH * REACH) continue;
      let w = who.get(p.id);
      if (!w) {
        const r = Math.abs(Math.sin(p.id * 12.9898) * 43758.5453) % 1, white = dress(p.site, p.m);
        who.set(p.id, (w = { look: { size: 1.075 + 0.035 * r, kind: [1, 0, 0, 0] }, coat: white === 'white' ? 0 : dyed(COATS[white]), x: p.x, z: p.z, h: p.h, phase: 0, stride: 0 }));
      }
      this.step(w, p, dt, movers);
      const { size } = w.look, y = this.height(p, w, dt), pl = d2 < this.close ** 2 && near.n < near.max ? near : far;
      if (pl.n >= pl.max) continue;
      const i = pl.n++, all = figure(p, size, NOBODY);
      all.iCoat[0] = w.coat;
      _m.compose(_p.set(w.x, y, w.z), _q.setFromAxisAngle(UP, -w.h), _s.setScalar(size));
      pl.mesh.setMatrixAt(i, _m), pl.mesh.before?.(i, w);
      for (const n of SETS) pl.a[n].array.set(all[n], i * 4);
      w.seen = this.frame;
      if (this.st.playing !== false) this.noise(w, p);
    }
    for (const [id, w] of who) if (w.seen !== this.frame) who.delete(id);
    for (const { mesh, a, n } of [near, far]) {
      (mesh.count = n), (mesh.visible = n > 0);
      if (n) { mesh.instanceMatrix.needsUpdate = true; for (const k of SETS) a[k].needsUpdate = true; }
    }
    this.commands(ms, car);
  }
  /** Where he is: where he should be, unless a cab is in the way. Then he steps aside and goes on from there. */
  step(w, p, dt, movers) {
    const { closed } = this.st, was = closed.near;
    (closed.near = movers), (w.scared = 9); // he steps aside, but does not say a word
    w.on = p.way && this.street(p.x, p.z);
    closed.person(w, p.x, p.z, p.h, dt, null, 0, true);
    closed.near = was;
    if (w.off && p.kind !== 'quick') Object.assign(p, { kind: w.stride > 0.3 ? 'quick' : 'stand', k: 0, f: (w.phase / Math.PI) % 1, far: 0.7, gun: Math.max(p.gun, 1) });
    (w.v = p.kind === 'quick' ? PACE : 0), this.walkers.push(w);
  }
  /** Where cars go; the drives of the mansions do not count: nobody has to stop there. */
  street(x, z) { const h = this.g.nav.nearest(x, z, 9, (e) => e.cls < 6); return !!h && h.d < h.e.hw + 0.25; }
  height(p, w, dt) {
    const { x, z } = w, c = Math.cos(p.site.yaw), s = Math.sin(p.site.yaw), dx = x - p.site.x, dz = z - p.site.z, up = floor(p.site, c * dx + s * dz, c * dz - s * dx);
    const y = Math.max(this.g.city.H(x, z) + (this.g.nav.offRoad(x, z) ? KERB : 0), up === null ? -1e9 : this.base(p.site) + up);
    return (w.y = w.y === undefined || Math.abs(y - w.y) > 0.6 ? y : w.y + clamp(y - w.y, -1.1 * dt, 1.1 * dt)); // up a step in the time a foot needs for it
  }
  base(site) { return (site.y0 ??= this.g.city.H(site.x - 2, site.z) + KERB); }
  // ---------------------------------------------------------------- what one hears of them
  noise(w, p) {
    const { sounds } = this.st, beat = p.kind === 'slow' ? p.k + (p.f > DOWN ? 1 : 0) : p.kind === 'quick' ? p.k : p.kind === 'knock' ? p.k + (p.f > 0.55 ? 1 : 0) : p.kind === 'turn' && p.f > 0.9 ? 1 : 0, key = p.kind + beat;
    if (key === w.key) return;
    const first = w.key === undefined;
    w.key = key;
    if (!beat || first) return;
    if (p.kind === 'knock') sounds.butt(w.x, w.z);
    else sounds.boot(w.x, w.z, p.kind === 'slow' ? 1 : p.kind === 'turn' ? 0.7 : 0.3);
  }
  /** The corporal's commands. */
  commands(ms, car) {
    for (const site of [TOMB, GATE]) {
      if (Math.hypot(site.x - car.x, site.z - car.z) > 90) { site.said = undefined; continue; }
      const t = changed(site, ms)[1], at = SHOUTS.findIndex((s, i) => { const q = (s + 200) % 200; return t >= q && t < q + 1 && (site.said !== i); });
      if (at >= 0) (site.said = at), this.st.sounds.order(site.x, site.z, at);
    }
  }
}
