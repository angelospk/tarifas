// What a driver has bought with what the passengers paid. There is no shop: somebody comes to the window at a red light (seller.js), or sits in the back and
// owns a workshop (workshop.js), or one stops beside somebody who roasts chestnuts (chestnuts.js), or beside a grill (souvlaki.js), or a café (coffee.js). Like the money it is kept in this browser alone, and goes with it when somebody starts all over.
const STORE = 'tarifas-bought';
/** In euros of the game. */
export const PRICES = { tree: 3, magnet: 5, dog: 10, brakes: 40, tyres: 60, nuts: 2, gps: 90, souvlaki: 4, fringe: 12, leopard: 15, lights: 20, doily: 30, coffee: 5 };
const DEAREST = 7; // coffee: each costs a euro more than the one before, until it costs this
export const PIECES = 6; // chestnuts in a paper cone, and one of them is bad
export const BITES = 8, RIDES = 3; // in a souvlaki, and for how many rides the cab smells of it
const HEARD = 12; // remarks about the smell that are kept, so that none of them comes twice in a row
/** What it is called where the money is taken. */
export const NAMES = { tree: 'Δεντράκι', magnet: 'Μαγνητάκι', dog: 'Σκυλάκι', brakes: 'Φρένα', tyres: 'Λάστιχα', nuts: 'Κάστανα', gps: 'GPS', souvlaki: 'Σουβλάκι', fringe: 'Κρόσσια', leopard: 'Λεοπάρ', lights: 'Φωτάκια', doily: 'Σεμεδάκι', coffee: 'Φρέντο' };

export class Bought {
  constructor() {
    this.has = new Set();
    this.nos = {}; // how often each was refused
    this.called = {}; // when the seller was last there, the mechanic and who washes windscreens, by the city's clock
    this.nuts = 0; // how many chestnuts are left
    this.bad = false; // and whether the bad one is among them
    this.bites = 0; // how much there is of a souvlaki
    this.smell = 0; // and for how many rides more it will be noticed
    this.said = []; // what passengers have said to that, see REMARKS in souvlaki.js
    this.cups = 0; // how many coffees that was so far
    this.dirt = 0; // how dirty the windscreen is, from 0 to 1 (cab/dirt.js)
    this.off = false; // whether the driver has switched the GPS off
    try {
      const { has = [], nos = {}, called = {}, nuts = 0, bad = false, dirt = 0, bites = 0, smell = 0, said = [], cups = 0, off = false } = JSON.parse(localStorage.getItem(STORE)) || {};
      Object.assign(this, { has: new Set(has.filter((id) => PRICES[id] && (id !== 'nuts' || nuts > 0) && (id !== 'souvlaki' || bites > 0))), nos, called, nuts, bad, bites, smell, said, cups, off, dirt: Math.min(1, Math.max(0, +dirt || 0)) });
    } catch {}
  }
  /** What somebody who sells these would offer now, or undefined: only what the driver can pay and does not have. First what was refused least, of those the cheapest. */
  next(ids, money) {
    return ids.filter((id) => !this.has.has(id) && PRICES[id] <= money).sort((a, b) => (this.nos[a] || 0) - (this.nos[b] || 0) || PRICES[a] - PRICES[b])[0];
  }
  /** Whether a GPS shows the way: they have one, and it is on. */
  get guided() {
    return this.has.has('gps') && !this.off;
  }
  /** How often in all these were refused: whoever sells them comes less often then. */
  refused(ids) {
    return ids.reduce((n, id) => n + (this.nos[id] || 0), 0);
  }
  /** What it costs this driver now. */
  price(id) {
    return id === 'coffee' ? Math.min(DEAREST, PRICES.coffee + this.cups) : PRICES[id];
  }
  add(id) {
    if (id === 'coffee') this.cups++; // nothing that one has: it is drunk (cab/freddo.js)
    else this.has.add(id);
    if (id === 'gps') this.off = false;
    if (id === 'nuts') (this.nuts = PIECES), (this.bad = true);
    if (id === 'souvlaki') (this.bites = BITES), (this.smell = RIDES);
    delete this.nos[id];
    this.save();
  }
  /** Somebody takes a chestnut. bad: it is the bad one. The paper goes with the last of them. */
  take(bad) {
    if (bad) this.bad = false;
    if (--this.nuts < 1) this.has.delete('nuts');
    this.save();
  }
  /** Somebody bites into the souvlaki. n: how often. The last of it leaves only the paper. */
  bite(n = 1) {
    this.bites = Math.max(0, this.bites - n);
    if (!this.bites) this.has.delete('souvlaki');
    this.save();
  }
  /** For how many rides more whoever gets in will notice: one that is not finished smells for as long as it is there. */
  get smells() {
    return Math.max(this.smell, this.bites ? 1 : 0);
  }
  /** Another ride with it. */
  air() {
    if (!this.smell) return;
    this.smell--;
    this.save();
  }
  /** A passenger has said this about it. */
  heard(id) {
    this.said = [...this.said, id].slice(-HEARD);
    this.save();
  }
  no(id) {
    this.nos[id] = (this.nos[id] || 0) + 1;
    this.save();
  }
  /** Nobody remembers the refusals: this time it was a yes. */
  yes(id) {
    delete this.nos[id];
    this.save();
  }
  call(who, now) {
    this.called[who] = Math.round(now);
    this.save();
  }
  /** Seconds since then. */
  since(who, now) {
    return this.called[who] === undefined ? Infinity : Math.abs(now - this.called[who]) / 1000;
  }
  /** A new game: the cab as it was on the first day. */
  clear() {
    this.has.clear();
    this.nos = {};
    this.called = {};
    this.nuts = 0;
    this.bad = false;
    this.bites = this.smell = 0;
    this.said = [];
    this.cups = 0;
    this.dirt = 0;
    this.off = false;
    try {
      localStorage.removeItem(STORE);
    } catch {}
  }
  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ has: [...this.has], nos: this.nos, called: this.called, nuts: this.nuts, bad: this.bad, bites: this.bites, smell: this.smell, said: this.said, cups: this.cups, off: this.off, dirt: Math.round(this.dirt * 100) / 100 }));
    } catch {}
  }
}
export const bought = new Bought();
