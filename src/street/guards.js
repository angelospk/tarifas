// Who is on duty in Irodou Attikou: the police at the two mansions, a soldier at the gate, and the crews with their cameras outside Maximos. And who
// is about the Unknown Soldier, on duty or to look, and who comes to see the palms of the National Garden.
// All by the city's clock, so that everybody sees the same.
import { sink } from '../actors/gait.js';
import { look } from '../actors/people.js';
import { Kit } from './kit.js';
import { cap } from './march.js';
import { NEWS, PALMS, STAFF, STEPS, TOMB, VISIT, WATCH } from './drill.js';
import { dice } from './paper.js';

const REACH = 150; // metres: further away nobody is there
const FORCE = { top: 0x9db7d6, legs: 0x151c2e }, CAMO = { top: 0x5d6247, legs: 0x4d533c }, PRESS = [{ top: 0x22252b, legs: 0x35476a }, { top: 0x8e2f2a, legs: 0x1c1e22 }, { top: 0x37503f, legs: 0x44423e }];
// ---------------------------------------------------------------- models
/** In the hands of somebody who looks towards +x; the feet at 0, the eyes at 1.64. */
const BLACK = 0x16171a, GREY = 0x3a3d42;
function lens() {
  const k = new Kit();
  for (const a of [0.5, 2.6, 4.7]) k.tube([0.5, 1.28, 0], [0.5 + 0.42 * Math.cos(a), 0, 0.42 * Math.sin(a)], 0.02, 0.014, GREY, { rough: 0.4 }, 5);
  k.box(0.46, 0.2, 0.13, 0.46, 1.36, 0, BLACK, { rough: 0.5 }).box(0.16, 0.1, 0.15, 0.2, 1.34, 0, GREY).tube([0.68, 1.46, 0], [0.88, 1.46, 0], 0.052, 0.062, BLACK, { rough: 0.25 }, 12).tube([0.88, 1.46, 0], [0.89, 1.46, 0], 0.05, 0.05, 0x1c2a3c, { rough: 0.05 }, 12);
  k.box(0.1, 0.05, 0.05, 0.36, 1.56, 0.05, GREY).tube([0.52, 1.6, -0.05], [0.72, 1.6, -0.05], 0.016, 0.016, GREY, {}, 6);
  k.box(0.04, 0.09, 0.14, 0.6, 1.6, 0.04, 0xf4f1e4, { glow: 7 }); // the lamp for whoever is on air
  return k.done();
}
const mike = () => new Kit().tube([0.3, 1.2, 0.03], [0.2, 1.42, 0.02], 0.014, 0.016, BLACK, {}, 6).ball(0.19, 1.45, 0.02, 0.032, 0.036, 0.032, BLACK, {}, 8).box(0.06, 0.06, 0.06, 0.215, 1.34, 0.022, 0x2b6fb0, { rough: 0.4 }).done();
const phone = () => new Kit().at(0.37, 1.2, 0.04, 0, 0.5).box(0.012, 0.15, 0.075, 0, 0, 0, BLACK, { rough: 0.15 }).at().done();
const zoom = () => new Kit().box(0.09, 0.1, 0.14, 0.3, 1.28, 0, BLACK).tube([0.34, 1.33, 0], [0.62, 1.34, 0], 0.045, 0.06, 0xd8d6cf, { rough: 0.4 }, 12).done();
function steps() {
  const k = new Kit(), o = { rough: -0.4 };
  for (const z of [-0.22, 0.22]) k.tube([0.24, 0, z], [0, 0.98, z * 0.8], 0.016, 0.016, 0xc2c6c9, o, 5).tube([-0.3, 0, z], [0, 0.98, z * 0.8], 0.014, 0.014, 0xc2c6c9, o, 5);
  for (const [x, y] of [[0.18, 0.24], [0.12, 0.48], [0.06, 0.72]]) k.box(0.09, 0.02, 0.4, x, y, 0, 0xaeb3b6, o);
  return k.box(0.2, 0.025, 0.38, 0, 0.97, 0, 0x2a2c30).done();
}
const beret = () => new Kit().at(-0.012, 1.715, 0.01, 0, 0.16, 0.14).ball(0, 0, 0, 0.128, 0.05, 0.118, 0x5f9ccb, { rough: 0.9 }, 14).tube([0, -0.035, 0], [0, -0.01, 0], 0.103, 0.107, 0x1f3550, {}, 14).at().done();
const copcap = () => cap(0x1b2744);

export function* guardModels() {
  const all = {};
  for (const [name, make] of Object.entries({ lens, mike, phone, zoom, steps, beret, copcap })) (all[name] = make()), yield;
  return all;
}

// ---------------------------------------------------------------- they are there
/** One place. from: from which z to which it reaches along its x; hours: when those are there who are not on duty; many: how many of them, on a strong and on a weak machine. */
const PLACES = [{ list: STAFF, x: 474, from: [200, 335], hours: NEWS, many: [9, 3], steps: STEPS }, { list: WATCH, x: TOMB.x, from: [TOMB.z, TOMB.z], hours: VISIT, many: [9, 2], steps: [] }, { list: PALMS, x: 68, from: [170, 170], hours: [7.5, 19.7], many: [6, 2], steps: [] }];
export class Guards {
  constructor(street) { this.posts = PLACES.map((at, n) => new Post(street, at, n * 100)); }
  update() { for (const p of this.posts) p.update(); }
}
class Post {
  constructor(street, at, seed) { Object.assign(this, { st: street, g: street.g, at, seed, staff: [], frame: seed / 10 }); }
  open() { const { hour } = this.g.clock, [a, b] = this.at.hours; return hour > a && hour < b; }
  dress(who, n) {
    const l = look(dice((n + this.seed) * 37 + 11));
    if (who === 'guest') return l;
    const { top, legs } = who === 'police' ? FORCE : who === 'soldier' ? CAMO : PRESS[n % 3];
    l.top.set(top), l.legs.set(legs);
    l.kind = who === 'press' ? [l.kind[0], l.kind[1], 0, 0] : [Math.max(1, l.kind[0]), 0, 0, 0];
    return l;
  }
  come() {
    const { st, g, at } = this, press = this.open(), many = at.many[st.k < 0.45 ? 1 : 0], spare = (who) => who === 'press' || who === 'guest';
    let crew = 0;
    this.staff = at.list.filter(([who]) => !spare(who) || (press && crew++ < many)).map(([who, x, z, h, thing, pose], n) => {
      const y = g.city.H(x, z) + 0.14, l = this.dress(who, n);
      if (pose) return { w: st.folk.add(pose, x, y, z, h, { look: l, phase: n }), it: thing && st.things.put(thing, x, y, z, h, { far: REACH, s: l.size }), h };
      const w = { x, y, z, h, look: l, phase: n, stride: 0, wave: 0, umbrella: false };
      g.people.actors.push(w);
      return { w, single: true, h, it: thing && st.things.put(thing, x, y, z, h, { far: REACH, s: l.size }) };
    });
    if (press) for (const [x, z, h] of at.steps) this.staff.push({ it: st.things.put('steps', x, g.city.H(x, z) + 0.14, z, h, { far: 90 }) });
    this.press = press;
  }
  go() {
    const { st, g } = this;
    for (const s of this.staff) {
      st.things.drop(s.it);
      if (s.single) g.people.actors = g.people.actors.filter((q) => q !== s.w);
      else st.folk.drop(s.w);
    }
    this.staff = [];
  }
  update() {
    const { car, clock } = this.g;
    if (this.frame++ % 20 === 0) this.look(car);
    // those on their feet all day look up and down the street
    for (const { w, it, h, single } of this.staff) if (single) {
      w.h = h + 0.5 * Math.sin(clock.moment / 5300 + w.phase * 2);
      if (it) (it.h = w.h), (it.y = w.y + sink(w) * w.look.size), this.st.things.set(it);
    }
  }
  look(car) {
    const { x, from: [a, b] } = this.at, d = Math.hypot(car.x - x, car.z - Math.min(b, Math.max(a, car.z)));
    if (!this.staff.length) { if (d < REACH) this.come(); }
    else if (d > REACH + 30 || (d > 60 && this.press !== this.open())) this.go();
  }
}
