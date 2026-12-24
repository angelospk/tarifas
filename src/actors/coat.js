// What every vehicle in the street is made of: parts that know their colour and what is drawn on them, all in one mesh.
import * as THREE from 'three';
import { curve } from '../cab/kit.js';

/** The light of the indicators. Weak and nearly without green: what we show pictures with turns every strong orange into cream. */
export const AMBER = 'vec3(.8, .07, 0.)';
/** Gives a part its colour and surface: paint 0/1, roughness, kind, wheel centre (the last number: how far to the side, more than half a metre), roof and shoulder heights. */
export function dress(g, { color = [1, 1, 1], paint = 0, rough = 0.4, kind = 0, wheel = null, lines = null }) {
  const n = g.attributes.position.count, P = g.attributes.position;
  const col = new Float32Array(n * 3), m = new Float32Array(n * 3), w = new Float32Array(n * 3), l = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    col.set(color, i * 3);
    m.set([paint, rough, kind], i * 3);
    if (wheel) w.set(wheel, i * 3);
    if (lines) l.set(lines(P.getX(i)), i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(m, 3));
  g.setAttribute('hub', new THREE.BufferAttribute(w, 3));
  g.setAttribute('lines', new THREE.BufferAttribute(l, 2));
  g.deleteAttribute('uv');
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}

// What moves about a vehicle besides the whole of it: the wheels turn, those in front steer, and the body dips and leans on its springs. All of it goes along in the
// two numbers that say whether its lamps are lit, or every instance would need another attribute: the parked cars as well, that never do any of it.
const STEER = 400, SWAY = 3000, MOST = 127, WIDE = 256;
const whole = (v, k) => Math.max(-MOST, Math.min(MOST, Math.round(v * k)));
/** The first two numbers of iState. Radians: to the right, nose down, and to the left as in a bend to the right. */
export const pack = (lights, brake, steer, dip, roll) => [lights + 2 * Math.round(steer * STEER), brake + 2 * (whole(dip, SWAY) + WIDE * whole(roll, SWAY))];
export const TURNS = {
  normal: `vec3 objectNormal = normal; bool rolls = abs(hub.z) > .5;
    float cs = cos(iState.z), sn = sin(iState.z), ahead = rolls && hub.x > 0. ? floor(iState.x * .5) / ${STEER}. : 0., cd = cos(ahead), sd = sin(ahead);
    float both = floor(iState.y * .5), roll = floor((both + ${WIDE / 2}.) / ${WIDE}.), dip = (both - ${WIDE}. * roll) / ${SWAY}.; roll /= ${SWAY}.;
    if (rolls) objectNormal.xy = mat2(cs, -sn, sn, cs) * objectNormal.xy, objectNormal.xz = mat2(cd, sd, -sd, cd) * objectNormal.xz;
    else objectNormal += vec3(dip * normal.y, roll * normal.z - dip * normal.x, -roll * normal.y);`,
  // before anything else, and after everything else
  wheels: `if (rolls) transformed.xy = mat2(cs, -sn, sn, cs) * (transformed.xy - hub.xy), transformed.z -= hub.z, transformed.xz = mat2(cd, sd, -sd, cd) * transformed.xz, transformed += hub;`,
  body: `if (!rolls) { vec3 q = transformed - vec3(0., .35, 0.); transformed += vec3(dip * q.y, roll * q.z - dip * q.x, -roll * q.y); }`,
  state: 'vec4(mod(iState.xy, 2.), iState.zw)',
};

/** Smooth height or width along the car, from a few control points running front to back. */
export function rail(points) {
  const c = curve(points, 160).map(([x, y]) => [x, y]);
  return (x) => {
    if (x >= c[0][0]) return c[0][1];
    for (let i = 1; i < c.length; i++)
      if (x >= c[i][0]) return c[i][1] + ((c[i - 1][1] - c[i][1]) * (x - c[i][0])) / (c[i - 1][0] - c[i][0] || 1);
    return c[c.length - 1][1];
  };
}
