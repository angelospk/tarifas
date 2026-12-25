// Small things worth knowing, one at a time and only while nothing else is going on.
// Only what one would not find out alone, or miss: a button that is in sight needs no line, and every key is in the list under «?».
// Whatever the driver already uses is never explained, and nothing is said twice.

import { bought } from './bought.js';

// el: with a keyboard, touch: with thumbs (without a line there is no tip for them), pad: with a controller, its button (ui/pad.js) and the line, when: only if it is of use now, first: also on the first ride of all, which has its own signs
const TIPS = [
  { id: 'sideways', touch: 'Με το κινητό στο πλάι βλέπετε περισσότερο δρόμο', when: () => innerHeight > innerWidth }, // an iPhone does not turn the page by itself
  { id: 'look', key: 'Κλικ', el: 'Κοιτάτε γύρω με το ποντίκι', touch: 'Σύρετε το δάχτυλο για να κοιτάξετε γύρω', pad: ['rs', 'Κοιτάτε γύρω'] },
  { id: 'way', key: 'Space', el: 'Ρωτήστε τον πελάτη «από πού πάμε;»', touch: 'Πατήστε «Μιλήστε» και ρωτήστε «από πού πάμε;»', pad: ['lb', 'Ρωτήστε τον πελάτη «από πού πάμε;»'], first: true, when: ({ fares: { ride, talk } }) => talk.on && !talk.plain && ride?.t > 25 && !ride.asks },
  { id: 'address', key: 'R', el: 'Ακούτε ξανά πού πάτε', touch: 'Πατήστε το χαρτάκι για να ακούσετε ξανά πού πάτε', pad: ['down', 'Ακούτε ξανά πού πάτε'], when: (g) => g.fares.ride?.t > 25 },
  { id: 'radio', key: 'N', el: 'Ραδιόφωνο', pad: ['right', 'Ραδιόφωνο'] },
  { id: 'map', key: 'M', el: 'Χάρτης', pad: ['view', 'Χάρτης'] },
  { id: 'gps', key: 'G', el: 'Σβήνει και ανοίγει το GPS', touch: 'Πατήστε το GPS για να σβήσει, και ξανά για να ανοίξει', pad: ['r3', 'Σβήνει και ανοίγει το GPS'], when: (g) => bought.guided && g.fares.ride?.t > 25 },
];
const KEYS = { KeyN: 'radio', ShiftLeft: 'hand', ShiftRight: 'hand', KeyQ: 'glance', KeyE: 'glance', KeyR: 'address', KeyM: 'map', KeyH: 'horn', KeyZ: 'flash', KeyX: 'flash' }; // also those without a tip: the log counts them
const COUNTED = [...new Set([...Object.values(KEYS), ...TIPS.map((t) => t.id), 'volume', 'smoke'])];
const FIRST = 40, EVERY = 80, STORE = 'tarifas-tips';
const PRESSED = 9; // seconds that the way to a pass stands there
const PUSHED = 1.4, BACK = 3; // seconds of gas that lead nowhere before we say how to back out, and how many times we say it
const PUSHES = 8, HELP = 25, JAM = 75, ROOM = 4; // seconds of such gas in one place, and seconds since the first of it, before somebody helps. Behind other cars it may just be a red light. Metres: as far as that is one place

export class Tips {
  constructor(game, touch) {
    this.g = game;
    this.list = touch ? TIPS.filter((t) => t.touch).map((t) => ({ ...t, key: undefined, el: t.touch })) : TIPS.filter((t) => t.el);
    this.wait = FIRST;
    this.pushed = 0;
    this.touch = !!touch;
    this.told = new Set(); // on this shift
    try {
      this.seen = JSON.parse(localStorage.getItem(STORE)) || {};
    } catch {
      this.seen = {};
    }
  }
  /** The driver did this, by key or otherwise: no need to explain it. */
  used(what) {
    const id = KEYS[what] || what;
    if (!COUNTED.includes(id)) return;
    this.g.record.use(id);
    if (this.seen[id]) return;
    this.seen[id] = 1;
    this.save();
  }
  update(dt) {
    const { fares, first, hud } = this.g;
    if ((this.wait -= dt) > 0 || hud.busy || fares.talk.busy || fares.hush > 0 || fares.queue.length || fares.state === 'paying' || fares.state === 'leaving') return;
    const tip = this.list.find((t) => (t.first || !first.on) && !this.told.has(t.id) && !this.seen[t.id] && (!t.when || t.when(this.g)));
    if (!tip) return (this.wait = first.on ? 20 : 5);
    this.told.add(tip.id);
    this.g.record.note('tip', tip.id);
    this.seen[tip.id] = (this.seen[tip.id] || 0) + 1;
    this.save();
    this.wait = EVERY + Math.random() * 40;
    this.say(tip.key, tip.el, tip.pad);
  }
  say(key, text, [button, line] = []) {
    if (this.g.pad?.on && button) this.g.hud.tip('', line, button);
    else this.g.hud.tip(key, text);
  }
  /** Whether the nose is against a tree or a wall while the driver steps on the gas, from 0 to 1. Newcomers used to give up there: nothing said that the brake also goes backwards. */
  blocked(dt, gas) {
    const { car, hud, record } = this.g, was = this.pushed;
    this.pushed = gas < 0.8 || Math.abs(car.v) > 0.5 ? 0 : was + dt;
    if (gas >= 0.8) this.trapped(dt);
    else if (this.trap) this.trap.since += dt;
    if (this.pushed < PUSHED) return false;
    this.trap ??= { x: car.x, z: car.z, since: 0, gas: 0, by: car.against };
    if (was < PUSHED) {
      const say = !(this.seen.back >= BACK);
      record.note('blocked', { told: say, ...(car.against && { by: car.against }) });
      if (say) {
        this.seen.back = (this.seen.back || 0) + 1;
        this.save();
        this.say(!this.touch && 'S', this.touch ? 'Κολλήσατε; Κρατήστε το «Όπισθεν»' : 'Κολλήσατε; Με αυτό πάτε όπισθεν', ['lt', 'Κολλήσατε; Με αυτό πάτε όπισθεν']);
      }
    }
    return true;
  }
  /** Still there after all that, with the foot on the gas: somebody helps. A cab that rubs along a tree is never quite still, so only the place counts. */
  trapped(dt) {
    const { trap, g: { car, hud, record } } = this;
    if (!trap) return;
    if (Math.hypot(car.x - trap.x, car.z - trap.z) > ROOM) return void (this.trap = null);
    trap.by = car.against || trap.by;
    const jam = trap.by === 'car';
    trap.gas += dt;
    trap.since += dt;
    if (trap.gas < PUSHES || trap.since < (jam ? JAM : HELP)) return;
    this.trap = null;
    this.pushed = 0;
    const free = this.g.free(trap.by);
    record.note('freed', { by: trap.by, free });
    if (free) hud.toast(jam ? 'Ένας τροχονόμος σάς έβγαλε από το μποτιλιάρισμα' : 'Δύο περαστικοί σάς έσπρωξαν ως τον δρόμο', 5);
  }
  /** The talk key or button, pressed without a pass: nobody hears them, and with a passenger in the cab it says what that takes. Many press it to brake: so it opens nothing by itself. */
  unheard(talk) {
    const { record } = this.g;
    record.use('talk without a pass');
    if (!talk.offers(PRESSED) || this.told.has('pass')) return;
    this.told.add('pass');
    record.note('pass', { at: this.touch ? 'button' : 'key' }); // once a shift
  }
  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.seen));
    } catch {}
  }
}
