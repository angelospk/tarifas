// The street seller. While the cab waits at a red light he comes to the driver's window with his tray, if the driver can pay for something that is on it and is not in the cab yet.
// Yes takes the money out of what has been earned, and the thing is in the cab from then on (cab/trinkets.js).
import * as THREE from 'three';
import { sink } from '../actors/gait.js';
import { look } from '../actors/people.js';
import { bought, NAMES, PRICES } from '../game/bought.js';
import { driver } from '../game/driver.js';
import { may, SAY, VOICES, WARES } from '../game/seller.js';
import { Caller } from './caller.js';
import { Kit } from './kit.js';

const PACE = 2, SLOW = 16; // m/s; seconds that he may take until he asks: to get there, and to wait at the window while the passenger talks
const LONG = 8; // seconds that the light has to stay red from when he sets out
const TAKE = /(^| )(παιρνω|παρω|δωσ\S*|φερ\S*)( |$)/; // said to him that is a yes
const HANDS = [0.5, 1.13]; // metres before him and above the ground: where the tray is
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** A shallow tray on a strap: small dogs and magnets on it, scented trees along its edge. He looks towards +x, and so do they. */
export function tray() {
  const k = new Kit(), wood = 0x8a6238, w = 0.46, d = 0.26, dark = { rough: 0.6 };
  k.box(d, 0.008, w, 0, 0, 0, wood).box(0.008, 0.035, w, d / 2, 0, 0, wood).box(0.008, 0.035, w, -d / 2, 0, 0, wood);
  for (const s of [-1, 1]) k.box(d, 0.035, 0.008, 0, 0, (s * w) / 2, wood).tube([-0.1, 0.03, s * 0.21], [-0.44, 0.3, s * 0.1], 0.008, 0.008, 0x23252a, dark, 5);
  const tree = new THREE.Shape([[0, 0.045], [0.017, 0.018], [0.009, 0.018], [0.024, -0.008], [0.012, -0.008], [0.031, -0.036], [0.005, -0.036], [0.005, -0.045], [-0.005, -0.045], [-0.005, -0.036], [-0.031, -0.036], [-0.012, -0.008], [-0.024, -0.008], [-0.009, 0.018], [-0.017, 0.018]].map((p) => new THREE.Vector2(...p)));
  [0x1f7a3a, 0xd9b21f, 0x2a62b0, 0xb8272c, 0x1f7a3a, 0xe27a1f].forEach((c, i) => {
    const z = (i - 2.5) * 0.074;
    k.add(new THREE.ShapeGeometry(tree).rotateY(Math.PI / 2).translate(d / 2 + 0.012, -0.05, z), c, { rough: 0.7, sway: (x, y) => (y < -0.03 ? 0.004 : 0) }).box(0.002, 0.03, 0.002, d / 2 + 0.008, -0.01, z, 0xe8e4da);
  });
  for (const z of [-0.12, 0.1]) for (const [x, y, dz, a, b, c, hue] of [[0, 0.036, 0, 0.022, 0.028, 0.022, 0x8a5a2c], [0.012, 0.078, 0, 0.022, 0.019, 0.019, 0x8a5a2c], [0.036, 0.07, 0, 0.017, 0.009, 0.01, 0xd9b98c], [0.052, 0.074, 0, 0.004, 0.004, 0.005, 0x141210], [0.01, 0.066, 0.021, 0.01, 0.024, 0.006, 0x4a2c16], [0.01, 0.066, -0.021, 0.01, 0.024, 0.006, 0x4a2c16]]) k.ball(x + 0.03, y, z + dz, a, b, c, hue, { rough: 0.6 }, 8);
  for (const [i, z] of [-0.045, 0.02].entries()) k.at(-0.02 + i * 0.03, 0.01, z, 0, 0.5).box(0.004, 0.036, 0.056, 0, 0, 0, i ? 0xc9ccd0 : 0x1d3f8c, { rough: 0.35 }), (k.m = null);
  return k.done();
}

/** says: his lines, who: what stands above them, take: the button that buys. chestnuts.js has another of them. */
export class Seller extends Caller {
  from = [-5, -7, -10]; // the light does not stay red for long
  constructor(street, { pace = PACE, says = SAY, who = 'Πλανόδιος', take = 'Το παίρνω' } = {}) {
    super(street, pace);
    Object.assign(this, { ware: null, says, name: who, take });
  }
  may() {
    const { fares, clock } = this.g;
    this.ware = bought.next(WARES, fares.money);
    return this.ware && !fares.ride?.repair && !may({ ...this.facts, busy: this.engaged, ware: this.ware, since: bought.since('seller', clock.now), refused: bought.refused(WARES), red: fares.red(LONG) });
  }
  come() {
    const found = this.way();
    this.wait = found ? 0 : 0.25; // no room now
    if (!found) return;
    const { way, to: [slot] } = found, [x, z] = way[0], l = look(), { fares, sound } = this.g;
    l.size = 0.98 + 0.04 * Math.random();
    l.kind[0] = 1.02 + 0.05 * Math.random(), l.kind[1] = l.kind[2] = l.kind[3] = 0; // a man in a jumper, with both hands free
    const him = { x, z, h: 0, look: l, phase: 0, stride: 0, wave: 0, umbrella: false, v: 0, on: false, way: [...way.slice(1), slot], home: [...way].reverse() };
    him.tray = this.st.things.put('tray', x, -50, z, 0, { far: 60 });
    this.voice = pick(VOICES.filter((v) => v !== fares.ride?.p.voice));
    sound.preload([...this.says[this.offer], ...this.says[this.ware + '_sold']], this.voice);
    this.who.push(him), this.g.people.actors.push(him);
    this.hold(him, true);
    this.go('come');
  }
  /** What he says about it. */
  get offer() {
    return this.ware === 'magnet' && driver.woman ? 'her' : this.ware;
  }

  play(dt, v, playing) {
    const { fares } = this.g, S = this.step;
    this.t += dt;
    if (S === 'come' || S === 'ask') {
      const drove = v > 0.9;
      if (drove || !playing || /boarding|paying|leaving/.test(fares.state)) {
        if (S === 'ask' && drove) this.say('left'), this.note({ left: true });
        return this.leave();
      }
    }
    if (S === 'come' && (!this.who[0].way.length || this.t > SLOW)) {
      if (this.t > SLOW || fares.talk.busy) return this.leave();
      if (fares.hush > 0.6 || fares.asking) return; // not into the words of the passenger
      this.met();
      this.asks('seller', [`${this.take}, ${PRICES[this.ware]} €`, 'Όχι, ευχαριστώ'], () => this.say(this.offer), TAKE);
    } else if (S === 'ask') fares.hush = Math.max(fares.hush, 0.6); // the passenger listens as well
    else if (S === 'bye' && this.t > 2.6 && (this.t > 10 || v > 0.9 || this.calm(this.who[0].home))) this.leave();
  }
  /** Him, while he shows what he has to a driver who waits: main.js turns the head a little. */
  get shows() { return this.step === 'ask' && this.still > 0.3 ? this.who[0] : null; }
  /** The driver's answer. late: there was none. */
  answer(i, late) {
    const { ware, g: { fares } } = this, sold = !i && fares.buy(ware, NAMES[ware]);
    if (sold) this.clink(), this.sold();
    else bought.no(ware);
    this.say(sold ? ware + '_sold' : 'no');
    this.note({ yes: sold, ...(late && { late }) });
    this.go('bye');
  }
  sold() {}
  /** From now on it counts as a visit: whoever drives off before he has said a word may see him again sooner. */
  met() { bought.call('seller', this.g.clock.now); }
  note(what) { this.g.record.note('seller', { ware: this.ware, ...what }); }
  say(what) {
    if (!this.says[what]) return;
    const line = pick(this.says[what]), { sound, hud, fares } = this.g;
    hud.subtitle(line, this.name);
    if (!sound.listening) sound.say(line, this.voice, 'soft');
    if (this.step !== 'go') fares.hush = Math.max(fares.hush, 1.1 + line.length * 0.066);
  }
  clink() {
    const { x, z } = this.who[0], { sounds } = this.st;
    sounds.once(x, z, 0.12, (A, t, o) => { for (const [k, f] of [[0, 3900], [0.09, 5200], [0.21, 4400]]) sounds.note(A, t + k, o, f, 0.3, 0.5), sounds.note(A, t + k, o, f * 1.51, 0.18, 0.3); }, 6);
  }
  dress(k) {
    const { things } = this.st, c = Math.cos(k.h), s = Math.sin(k.h), z = k.look.size, [u, y] = HANDS;
    if (k.tray) Object.assign(k.tray, { x: k.x + c * u * z, y: k.y + (y + sink(k)) * z, z: k.z + s * u * z, h: k.h }), things.set(k.tray);
  }
  clear() {
    for (const k of this.who) this.st.things.drop(k.tray);
    super.clear();
  }
}
