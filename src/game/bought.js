// What a driver has bought with what the passengers paid. There is no shop: somebody comes to the window at a red light (seller.js), or sits in the back and
// owns a workshop (workshop.js), or one stops beside somebody who roasts chestnuts (chestnuts.js). Like the money it is kept in this browser alone, and goes with it when somebody starts all over.
const STORE = 'tarifas-bought';
/** In euros of the game. */
export const PRICES = { tree: 3, magnet: 5, dog: 10, brakes: 40, tyres: 60, nuts: 2, gps: 90, doily: 8, fringe: 12, leopard: 15, lights: 20, rug: 30 };
export const PIECES = 6; // chestnuts in a paper cone, and one of them is bad
/** What it is called where the money is taken. */
export const NAMES = { tree: 'Δεντράκι', magnet: 'Μαγνητάκι', dog: 'Σκυλάκι', brakes: 'Φρένα', tyres: 'Λάστιχα', nuts: 'Κάστανα', gps: 'GPS', doily: 'Σεμεδάκια', fringe: 'Κρόσσια', leopard: 'Λεοπάρ', lights: 'Φωτάκια', rug: 'Φλοκάτη' };

export class Bought {
  constructor() {
    this.has = new Set();
    this.nos = {}; // how often each was refused
    this.called = {}; // when the seller was last there, the mechanic and who washes windscreens, by the city's clock
    this.nuts = 0; // how many chestnuts are left
    this.bad = false; // and whether the bad one is among them
    this.dirt = 0; // how dirty the windscreen is, from 0 to 1 (cab/dirt.js)
    try {
      const { has = [], nos = {}, called = {}, nuts = 0, bad = false, dirt = 0 } = JSON.parse(localStorage.getItem(STORE)) || {};
      Object.assign(this, { has: new Set(has.filter((id) => PRICES[id] && (id !== 'nuts' || nuts > 0))), nos, called, nuts, bad, dirt: Math.min(1, Math.max(0, +dirt || 0)) });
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
    if (id === 'nuts') (this.nuts = PIECES), (this.bad = true);
    delete this.nos[id];
    this.save();
  }
  /** Somebody takes a chestnut. bad: it is the bad one. The paper goes with the last of them. */
  take(bad) {
    if (bad) this.bad = false;
    if (--this.nuts < 1) this.has.delete('nuts');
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
    this.dirt = 0;
    try {
      localStorage.removeItem(STORE);
    } catch {}
  }
  save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({ has: [...this.has], nos: this.nos, called: this.called, nuts: this.nuts, bad: this.bad, dirt: Math.round(this.dirt * 100) / 100 }));
    } catch {}
  }
}
export const bought = new Bought();
