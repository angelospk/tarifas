// What a driver has bought with what the passengers paid. There is no shop: somebody comes to the window at a red light (seller.js), or sits in the back and
// owns a workshop (workshop.js). Like the money it is kept in this browser alone, and goes with it when somebody starts all over.
const STORE = 'tarifas-bought';
/** In euros of the game. */
export const PRICES = { tree: 3, magnet: 5, dog: 10, brakes: 40, tyres: 60 };
/** What it is called where the money is taken. */
export const NAMES = { tree: 'Δεντράκι', magnet: 'Μαγνητάκι', dog: 'Σκυλάκι', brakes: 'Φρένα', tyres: 'Λάστιχα' };

export class Bought {
  constructor() {
    this.has = new Set();
    this.nos = {}; // how often each was refused
    this.called = {}; // when the seller was last there, and when the mechanic, by the city's clock
    try {
      const { has = [], nos = {}, called = {} } = JSON.parse(localStorage.getItem(STORE)) || {};
      Object.assign(this, { has: new Set(has.filter((id) => PRICES[id])), nos, called });
    } catch {}
  }
  /** What somebody who sells these would offer now, or undefined: only what the driver can pay and does not have. First what was refused least, of those the cheapest. */
  next(ids, money) {
    return ids.filter((id) => !this.has.has(id) && PRICES[id] <= money).sort((a, b) => (this.nos[a] || 0) - (this.nos[b] || 0) || PRICES[a] - PRICES[b])[0];
  }
  /** How often in all these were refused: whoever sells them comes less often then. */
  refused(ids) {
    return ids.reduce((n, id) => n + (this.nos[id] || 0), 0);
  }
  add(id) {
    this.has.add(id);
    delete this.nos[id];
    this.save();
  }
  no(id) {
    this.nos[id] = (this.nos[id] || 0) + 1;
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
    try {
      localStorage.removeItem(STORE);
    } catch {}
  }
  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ has: [...this.has], nos: this.nos, called: this.called }));
    } catch {}
  }
}
export const bought = new Bought();
