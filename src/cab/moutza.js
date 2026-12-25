// The open palm, a finger for each letter: every driver in Athens has given it and has been given it. The player asks for it, and the hand that is free goes up. It is only for the eye:
// it costs nothing and changes nothing. What comes back from the street is in street/palms.js.
import { V } from './kit.js';
import { MOUTZA_ABROAD, MOUTZA_LINES } from './lines.js';
import { PIVOT } from './fingers.js';
import { frame, Loose } from './loose.js';

const RUSH = 9; // milliseconds of every picture, while somebody waits for a hand that is not made yet
const UP = 0.32, OUT = 0.12, STAY = 0.6, HOME = 0.5; // seconds
const LATE = 4; // seconds after which nobody would know any more whom it is for
const LEFT = 0.45; // radians: who looks further to the left than that has the left hand nearer
const WINDOW = -0.69; // how far to the left a palm fits before the glass, in the car's space
const OFTEN = 0.45, WORD = [1.1, 3]; // how many passengers say something, once in a ride, and from when to when they may, in seconds
const ON = V(0, 0.65, -0.76), FLAT = V(1, 0, 0); // of a left hand, as everything in loose.js: where the fingers point, and what the palm looks at

export class Palm extends Loose {
  /** k: 0 the left hand, 1 the right one. fingers: which it shares with whatever else that hand does. */
  constructor(game, k, fingers) {
    super(game, k, null, fingers);
    this.has = frame(PIVOT.clone().addScaledVector(ON, 0.075), ON, FLAT);
  }
  /** Up, out and once more, as if the first had not been enough. */
  plan() {
    this.steps = [{ secs: 0, to: 'rim', bend: 'grip' }, { secs: UP, to: 'up', bend: 'palm', leave: true }, { secs: OUT, to: 'out', bend: 'palm', does: () => this.given?.() }, { secs: 0.15, to: 'out', bend: 'palm' },
      { secs: 0.13, to: 'near', bend: 'palm' }, { secs: OUT, to: 'out', bend: 'palm' }, { secs: STAY, to: 'out', bend: 'palm' }, { secs: HOME, to: 'rim', bend: 'grip', back: true }];
  }
  places() {
    const { at, way } = this.face(), s = this.k ? 1 : -1, wide = Math.min(1, this.g.cabin.camera.aspect / 1.3), on = way(-0.05 * s, 1, 0.12), to = way(-0.12 * s, 0, -1);
    const put = (x, y, z) => {
      const p = at(x * wide * s, y, z);
      p.z = Math.max(p.z, WINDOW);
      return this.aim(this.has, p, on, to);
    };
    return { rim: this.rim(), up: put(0.12, -0.1, -0.31), near: put(0.12, -0.065, -0.36), out: put(0.12, -0.055, -0.42) };
  }
  /** While it is there for others to see. */
  get out() {
    return this.on && this.step > 1 && !this.steps[this.step].back;
  }
  update(dt) {
    if (!this.on) return;
    this.go(dt);
    if (this.t >= this.end) this.back();
  }
}

export class Moutza {
  /** left, right: the fingers of the two hands. */
  constructor(game, left, right) {
    this.g = game;
    this.hands = game.cabin.palms = [new Palm(game, 0, left), new Palm(game, 1, right)];
    this.hands[1].given = this.hands[0].given = () => this.given();
    this.wish = this.word = 0;
  }
  /** Some palm is out there. */
  get out() {
    return this.hands.some((h) => h.out);
  }
  /** How far the driver looks to the left. */
  get yaw() {
    return this.g.car.h - (this.g.car.gaze ?? this.g.car.h);
  }
  /** Whoever asks again while one is up gets the other one too. */
  ask() {
    this.wish = LATE;
  }
  /** The hand for it: 0 the left one, 1 the right one, -1 if both have something else to do. */
  pick() {
    const { cabin } = this.g, busy = [cabin.leftBusy, cabin.rightBusy], first = this.yaw > LEFT ? 0 : 1;
    return !busy[first] ? first : !busy[1 - first] ? 1 - first : -1;
  }
  given() {
    const { fares, record, street } = this.g, R = fares.ride, both = this.hands.every((h) => h.on);
    this.both = both;
    this.met = !!street?.palms?.given(this.yaw);
    record.use('palm');
    if (R && this.heard !== R && Math.random() < OFTEN) this.word = WORD[1];
  }
  /** What the one in the back has to say to it. */
  remark() {
    const { ride } = this.g.fares;
    if (ride && this.hands[1].remark(ride.tourist ? MOUTZA_ABROAD : MOUTZA_LINES)) (this.heard = ride), (this.word = 0);
  }
  /** After the cabin has set itself up for this picture. */
  update(dt, playing) {
    if (!playing) return;
    if ((this.wish -= dt) > 0) this.raise();
    for (const h of this.hands) h.update(dt);
    if (this.word > 0 && (this.word -= dt) < WORD[1] - WORD[0]) this.remark();
  }
  raise() {
    const { fingers } = this.hands[0], { drinker } = this.g.cabin;
    if (!fingers.ready) return fingers.hurry(RUSH), void (this.wish = LATE); // early in a shift there is none yet
    const k = this.pick();
    if (k < 0) return drinker?.on ? drinker.hurry() : undefined;
    this.wish = 0;
    this.hands[k].begin();
  }
}
