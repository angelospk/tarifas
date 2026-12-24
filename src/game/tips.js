// Small things worth knowing, one at a time and only while nothing else is going on.
// Whatever the driver already uses is never explained, and nothing is said more than twice.
import { euros } from '../ui/pay.js';
import { DEAF } from '../ui/where.js';

// el: with a keyboard, touch: with thumbs (without a line there is no tip for them), when: only if it is of use now
const TIPS = [
  { id: 'sideways', touch: 'Με το κινητό στο πλάι βλέπετε περισσότερο δρόμο', when: () => innerHeight > innerWidth }, // an iPhone does not turn the page by itself
  { id: 'radio', key: 'N', el: 'Ραδιόφωνο, παίζει ζωντανά', touch: 'Πάνω δεξιά έχει ραδιόφωνο, παίζει ζωντανά' },
  { id: 'volume', key: '+ −', el: 'Πιο δυνατά ή πιο σιγά, μόνο το ραδιόφωνο', touch: 'Το κουμπί του ραδιοφώνου δείχνει και την ένταση. Αλλάζει μόνο το ραδιόφωνο', when: (g) => g.sound.tuned && !g.sound.fixedVolume },
  { id: 'hand', key: 'Shift', el: 'Χειρόφρενο: μαζί με το τιμόνι, ντριφτάρει', when: (g) => Math.abs(g.car.v) > 5 },
  { id: 'glance', key: 'Q E', el: 'Ματιά στο πλάι πριν στρίψετε' },
  { id: 'address', key: 'R', el: 'Ξεχάσατε πού πάτε; Ακούστε το ξανά', touch: 'Ξεχάσατε πού πάτε; Πατήστε το χαρτάκι', when: (g) => g.fares.ride?.t > 25 },
  { id: 'true', el: 'Ό,τι πείτε στον πελάτη, μπορεί να το δείτε στον δρόμο', touch: 'Ό,τι πείτε στον πελάτη, μπορεί να το δείτε στον δρόμο', when: (g) => g.fares.ride && g.fares.talk.on },
  { id: 'map', key: 'M', el: 'Χάρτης. Δείχνει την αφετηρία και τον προορισμό, όχι εσάς', touch: 'Πάνω δεξιά έχει χάρτη. Δείχνει την αφετηρία και τον προορισμό, όχι εσάς' },
  { id: 'look', key: 'Κλικ', el: 'Κοιτάτε γύρω με το ποντίκι', touch: 'Σύρετε το δάχτυλο για να κοιτάξετε γύρω' },
  { id: 'rain', el: 'Στη βροχή δίνουν καλύτερο τιπ, αλλά ο δρόμος γλιστράει', touch: 'Στη βροχή δίνουν καλύτερο τιπ, αλλά ο δρόμος γλιστράει', when: (g) => g.weather.rain > 0.25 },
  { id: 'smoke', key: 'F', el: 'Τσιγάρο. Με το ίδιο το πετάτε', touch: 'Πάνω δεξιά έχει και τσιγάρο. Με το ίδιο κουμπί το πετάτε' },
  { id: 'horn', key: 'H', el: 'Κόρνα, για όποιον δεν ξεκινάει στο πράσινο', touch: 'Πάνω δεξιά έχει και κόρνα' },
];
const KEYS = { KeyN: 'radio', ShiftLeft: 'hand', ShiftRight: 'hand', KeyQ: 'glance', KeyE: 'glance', KeyR: 'address', KeyM: 'map', KeyH: 'horn' };
const FIRST = 40, EVERY = 80, TIMES = 2, STORE = 'tarifas-tips';
const PUSHED = 1.4, BACK = 3; // seconds of gas that lead nowhere before we say how to back out, and how many times we say it
const PUSHES = 8, HELP = 25, JAM = 75, ROOM = 4; // seconds of such gas in one place, and seconds since the first of it, before somebody helps. Behind other cars it may just be a red light. Metres: as far as that is one place

/** What it costs to be heard by the passengers, for a driver without a pass. Null for everybody else, and where the menu has nothing for sale. */
export const charge = ({ plain, can }) => (plain && can.passes && !DEAF ? euros(can.passes[0].cents) : null);

export class Tips {
  constructor(game, touch) {
    this.g = game;
    this.list = touch ? TIPS.filter((t) => t.touch).map((t) => ({ id: t.id, el: t.touch, when: t.when })) : TIPS.filter((t) => t.el);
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
    if (!TIPS.some((t) => t.id === id)) return;
    this.g.record.use(id);
    if (this.seen[id] >= TIMES) return;
    this.seen[id] = TIMES;
    this.save();
  }
  update(dt) {
    const { fares, first, hud } = this.g;
    if (first.on || (this.wait -= dt) > 0 || hud.busy || fares.talk.busy || fares.hush > 0 || fares.queue.length || fares.state === 'paying' || fares.state === 'leaving') return;
    const tip = this.list.find((t) => !this.told.has(t.id) && !(this.seen[t.id] >= TIMES) && (!t.when || t.when(this.g)));
    if (!tip) return (this.wait = 5);
    this.told.add(tip.id);
    this.g.record.note('tip', tip.id);
    this.seen[tip.id] = (this.seen[tip.id] || 0) + 1;
    this.save();
    this.wait = EVERY + Math.random() * 40;
    hud.tip(tip.key, tip.el);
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
        hud.tip(!this.touch && 'S', this.touch ? 'Κολλήσατε; Κρατήστε το «Όπισθεν»' : 'Κολλήσατε; Με αυτό πάτε όπισθεν');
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
  /** The talk key, pressed without a pass: nothing happens, and with a passenger in the cab a line says why. */
  unheard(talk) {
    const { fares, hud, record } = this.g, price = charge(talk);
    record.use('talk without a pass');
    if (!price || !fares.ride || this.told.has('pass') || this.seen.pass >= TIMES) return;
    this.told.add('pass');
    this.seen.pass = (this.seen.pass || 0) + 1;
    this.save();
    record.note('pass', { at: 'key' });
    hud.tip('Space', `Για να σας ακούσει ο πελάτης θέλει πάσο, από ${price}, στην αρχική σελίδα`);
  }
  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.seen));
    } catch {}
  }
}
