// What comes back when the driver gives somebody the open palm (cab/moutza.js): an arm out of the other driver's window, a horn, or nothing. And what the other players see when one of them does it.
import * as THREE from 'three';
import { carve } from '../cab/kit.js';
import { POLICE, VAN } from '../game/flow.js';
import { Kit } from './kit.js';
import { flesh } from './models.js';

const WINDOW = { 0: [0.12, 0.97, -0.8], 1: [0.1, 0.99, -0.78], 2: [0.5, 1.08, -0.83], [VAN]: [1.42, 1.26, -0.93] }; // the driver's, by kind of car: the others have none that an arm would be seen at
const NEAR = 34, WIDE = 0.75, BEHIND = 14; // metres, radians to either side of where the driver looks, and metres for who sees it from behind
const ARM = 0.6, HORN = 0.85; // of those it was meant for so many answer in kind, and up to here with the horn
const SOON = [0.45, 1.1], AGAIN = 9, REST = 5; // seconds: until they answer, until the same one does it once more, and between two palms of another player
const OUT = 0.24, SHOWN = 1.75, SLIDE = 0.95, LEAN = 0.8, BIG = 1.7, SHOVES = 3; // seconds, metres, radians. BIG: larger than life, or nobody would make out five fingers down the road
const SKIN = [0.56, 0.31, 0.19], SLEEVES = [0x27303e, 0x6d1f22, 0xd8d5cc, 0x3c4a35, 0x1b1c1f].map((c) => new THREE.Color(c));
const _a = new THREE.Matrix4(), _b = new THREE.Matrix4();

/** A left arm from the elbow up, with the palm towards +x. */
export function* palmModel() {
  const k = new Kit(), bones = [[[0, 0.2, 0], [0, 0.33, 0], 0.036, 0.029, 0.02]], finger = (z, y, lean, long, r) => {
    const a = [0.002, y, z], b = [-0.004, y + Math.cos(lean) * long, z + Math.sin(lean) * long];
    bones.push([[0, 0.335, z * 0.45], a, 0.021, 0.0165, 0.02], [a, b, r, r * 0.78, 0.006]);
  };
  finger(0.036, 0.425, 0.24, 0.105, 0.0125), finger(0.012, 0.435, 0.05, 0.118, 0.013), finger(-0.013, 0.428, -0.17, 0.108, 0.0125), finger(-0.036, 0.41, -0.45, 0.088, 0.011);
  bones.push([[0.004, 0.345, 0.02], [0.01, 0.375, 0.052], 0.02, 0.0165, 0.016], [[0.01, 0.375, 0.052], [0.006, 0.42, 0.103], 0.015, 0.0115, 0.01]);
  k.add(yield* carve(flesh(bones), [-0.045, 0.19, -0.11], [0.045, 0.57, 0.13], 0.0085, () => SKIN), 0xffffff, { rough: 0.6 });
  k.tube([0, -0.02, 0], [0, 0.225, 0], 0.056, 0.043, 0xffffff, { rough: 0.9, paint: 1 }, 12);
  return k.done();
}

export class Palms {
  constructor(street) {
    this.st = street;
    this.g = street.g;
    this.arms = new Map(); // car -> { it, t, stands, way }
    this.soon = []; // who is about to answer: { c, wait, how }
  }
  /** Where somebody is as another car sees it, metres in front of it and to its right. */
  static seen(c, p) {
    const dx = p.x - c.x, dz = p.z - c.z, cs = Math.cos(c.h), sn = Math.sin(c.h);
    return [dx * cs + dz * sn, dz * cs - dx * sn];
  }
  /** Whom the driver means: whoever is nearest to where they look, and otherwise the one behind, who thinks so. yaw: how far the head is turned to the left. */
  whom(yaw) {
    const { car, traffic } = this.g, cs = Math.cos(car.h - yaw), sn = Math.sin(car.h - yaw);
    let best = null, least = Infinity;
    for (const c of traffic.cars) {
      const dx = c.x - car.x, dz = c.z - car.z, d = Math.hypot(dx, dz), off = Math.abs(Math.atan2(dz * cs - dx * sn, dx * cs + dz * sn));
      if (d > NEAR || c.look === POLICE || (off > WIDE && d > BEHIND)) continue;
      const far = d * (1 + off * 1.5) + (off > WIDE ? NEAR : 0);
      if (far < least) (least = far), (best = c);
    }
    return best;
  }
  /** The driver has just given it. Says whether anybody was there. */
  given(yaw, luck = Math.random) {
    const { t } = this.st, c = this.whom(yaw);
    if (!c) return false;
    if (t < (c.touchy || 0)) return true;
    c.touchy = t + AGAIN;
    const [, side] = Palms.seen(c, this.g.car), how = luck();
    if (how > HORN) return true; // some have seen it all
    const arm = how < ARM && !!WINDOW[c.kind] && side < 2.2; // from the right one would only see the roof
    this.soon.push({ c, wait: SOON[0] + luck() * (SOON[1] - SOON[0]), arm, horn: !arm || luck() < 0.4 });
    return true;
  }
  /** An arm out of the window of a car, or of another player's cab. */
  show(c) {
    const { things, t } = this.st, { car } = this.g;
    if (!WINDOW[c.kind] || this.arms.has(c) || t < (c.shown || 0) || Math.hypot(c.x - car.x, c.z - car.z) > 90) return;
    const it = things.put('palm', c.x, -50, c.z, 0, { far: 120, tint: SLEEVES[(c.look ?? c.licence ?? 0) % SLEEVES.length] });
    if (!it) return;
    c.shown = t + REST;
    things.follow(it);
    this.arms.set(c, { it, t: 0, stands: (c.stands = new THREE.Matrix4().setPosition(c.x, -50, c.z)) }); // traffic.js says there how the car stands
  }
  update(dt) {
    const { traffic, others, car } = this.g, { things } = this.st;
    for (const a of this.soon) if ((a.wait -= dt) <= 0) {
      if (a.arm) this.show(a.c);
      if (a.horn) traffic.onHonk?.(a.c);
    }
    if (this.soon.length) this.soon = this.soon.filter((a) => a.wait > 0);
    for (const [c, a] of this.arms) {
      a.t += dt;
      if (a.t > SHOWN || !(traffic.cars.includes(c) || others?.near.includes(c))) {
        things.drop(a.it), this.arms.delete(c), (c.stands = null);
        continue;
      }
      a.it.x = c.x, a.it.z = c.z;
      const { t } = a, [x, z] = Palms.seen(c, car), out = Math.min(1, t / OUT, (SHOWN - t) / OUT), shove = Math.max(0, Math.sin(((t - OUT) / (SHOWN - 2 * OUT)) * Math.PI * 2 * SHOVES - 0.6)) * (out === 1 ? 1 : 0), d = Math.hypot(x, z) || 1, [wx, wy, wz] = WINDOW[c.kind];
      _a.makeTranslation(wx + (x / d) * shove * 0.09, wy, wz + (z / d) * shove * 0.09);
      _a.multiply(_b.makeRotationX(-LEAN + 0.12 * shove)).multiply(_b.makeRotationY(Math.atan2(-z, x)));
      _a.multiply(_b.makeTranslation(0, -SLIDE * (1 - out * (2 - out)), 0)).multiply(_b.makeScale(BIG, BIG, BIG));
      things.matrix(a.it, _a.premultiply(a.stands));
    }
  }
}
