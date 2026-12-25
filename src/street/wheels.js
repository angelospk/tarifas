// Two vehicles with a purpose: the scrap collector on his round, and a black saloon that happens to go your way. How they drive: game/errands.js.
import * as THREE from 'three';
import { Round, Trail } from '../game/errands.js';
import { TRUCK } from '../game/flow.js';

const PICKUP = [0x7d93a3, 0xb9b3a0, 0x5d7a66].map((c) => new THREE.Color(c));

export class Wheels {
  constructor(street) {
    this.st = street;
    const { traffic } = (this.g = street.g), { things } = street;
    this.traffic = traffic;
    this.trail = new Trail(traffic);
    this.round = new Round(traffic);
    this.asked = new Map(); // saloons that the city drives for us, by the number we gave them
    this.trucks = new Map(); // car -> what is drawn
    this.think = this.n = 0;
    traffic.pools[TRUCK] = { place: (c, m) => this.trucks.has(c) && things.matrix(this.trucks.get(c), m) };
  }
  update(dt) {
    const { traffic, trail, g: { car, clock, sound } } = this, horn = !!sound?.h;
    if (horn && !this.horn && !traffic.shared) traffic.honk(car); // in the city it hears our horn with everything else
    this.horn = horn;
    if ((this.think -= dt) < 0) {
      this.think = 0.3;
      if (traffic.shared) trail.follow(car);
      else trail.update(car);
      if (!traffic.shared) for (const c of this.asked.values()) c.gone = true;
    }
    if (!traffic.shared) this.round.update(dt, car, clock.hour, [car]);
    for (const [n, c] of this.asked) {
      const at = traffic.byId.get(c.car);
      if (at) Object.assign(c, { x: at.x, z: at.z });
      else if (c.car !== undefined) c.gone = true;
      if (!c.tail && !c.free) (c.free = true), traffic.tell?.({ t: 'tail' });
      if (c.gone) this.asked.delete(n);
    }
    this.collectors(dt, car);
  }

  // ---------------------------------------------------------------- the black saloon
  /** Sets one on the cab's trail. In the city it may take a moment to be there, or turn out to be `gone` at once. */
  tail(back = 62) {
    const { traffic, trail, g: { car } } = this;
    if (!traffic.shared) return trail.tail(car, back);
    if (!trail.taken.length) return null;
    const n = ++this.n, c = { tail: true, hops: 0, gone: false, away: false, x: car.x - Math.cos(car.h) * back, z: car.z - Math.sin(car.h) * back };
    this.asked.set(n, c);
    traffic.tell?.({ t: 'tail', n, back });
    return c;
  }
  /** The city about one of them. */
  hear({ n, car, hops, away, gone }) {
    const c = this.asked.get(n);
    if (c) Object.assign(c, gone ? { gone } : { car, hops, away });
  }
  drop(c) {
    if (this.traffic.shared) c.tail = false; // others may be looking at it
    else this.trail.drop(c);
  }

  // ---------------------------------------------------------------- «παλιατζής»
  collectors(dt, car) {
    const { traffic, trucks } = this, { things, sounds } = this.st;
    for (const c of traffic.cars) if (c.kind === TRUCK && !trucks.has(c)) {
      const t = things.put('pickup', c.x, 0, c.z, 0, { far: 260, tint: PICKUP[c.look % 3], blob: null });
      if (t) trucks.set(c, t), things.follow(t), (c.call = 2);
    }
    for (const [c, t] of trucks) {
      if (!traffic.cars.includes(c)) {
        things.drop(t), trucks.delete(c);
        continue;
      }
      Object.assign(t, { x: c.x, z: c.z, y: 0 });
      sounds.keep('scrap', c.x, c.z, 0.12, 30);
      if ((c.call -= dt) < 0) {
        const far = Math.hypot(c.x - car.x, c.z - car.z);
        const secs = far < 75 ? sounds.call?.() : 0; // none before the first click, or while the recordings are on their way
        c.call = secs ? secs + 1.5 + Math.random() * 3 : 1;
      }
    }
  }
}
