// The map in /admin: the paper one of the game (hud.js), with all that goes on in the city at the moment. Which streets are closed, where a march
// is and where the trams are follows from the city's clock, as everywhere: only the cabs have to be asked for.
import { inSteps } from '../breathe.js';
import { load } from '../files.js';
import { dayAt, hourAt, momentOf, skyAt } from '../game/clock.js';
import { Nav } from '../game/nav.js';
import { stand } from '../game/sent.js';
import { both } from '../game/sheets.js';
import { Shut } from '../game/shut.js';
import { LONG } from '../game/tram.js';
import { FONT, PaperMap } from './hud.js';

const FRAME = 100, STEP = 0.25; // milliseconds from one picture to the next, and how much nearer to where it should be a cab is in each
const TRAIL = 90, FAR = 150; // places that we remember of a cab, two seconds apart, and metres that nobody drives in that time
const RIM = 60; // pixels between the ends of a ride and the edge of the map: each has a word above it
const CLICK = 5, NEAR = 17, BESIDE = 12; // pixels: a hand may shake that much, and how close to a cab and to a closed street it has to be
const RED = '#b3261e', INK = '#16150f', TRAM = '#0f6f5c', PEOPLE = '#6a2c91', BLUE = '#1d3fae';

/** The whole map at once. The game only has what is near, piece by piece: ../game/pieces.js. south: with the southern suburbs. */
export async function streets(south) {
  const sheet = async (name) => { const [graph, places] = await Promise.all(['graph', 'places'].map((f) => load(`${name}/${f}.json`, 'json'))); return { graph, places, stops: [] }; };
  const [centre, more] = await Promise.all([sheet('map'), south && sheet('south')]), { graph, places } = more ? both(centre, more) : centre;
  return inSteps(new Nav().reading(graph, places));
}

export class Overview extends PaperMap {
  taxis = new Map(); // by their number: what the city says, x and z where they are drawn, and where they have been
  known = { on: new Set() }; // nobody's own streets
  /** @type {{ taxi?: number, event?: number, x?: number, z?: number, spot?: { x: number, z: number, h: number, street: string } | null } | null} what somebody has pointed at */
  picked = null;
  /** @type {HTMLElement | null} what lies on the map and says more about it */
  card = null;
  trip = ''; // the ride whose ends are on the map, and whose it is
  ahead = 0; // how far the city's clock is ahead of this computer's

  /** pick(what): somebody has pointed at something. */
  constructor(root, nav, pick) {
    super(root, nav);
    this.view = { x: 0, z: -150, k: Math.min(this.c.clientWidth, this.c.clientHeight) / 4600 };
    let from = null;
    this.c.addEventListener('pointerdown', (e) => (from = this.fingers.size > 1 ? null : [e.clientX, e.clientY]));
    this.c.addEventListener('pointerup', (e) => {
      if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > CLICK) return;
      const box = this.c.getBoundingClientRect();
      pick(this.find(e.clientX - box.x, e.clientY - box.y));
    });
    const size = new ResizeObserver(() => this.paper && this.draw()), beat = setInterval(() => document.hidden || this.tick(), FRAME);
    size.observe(this.c);
    this.stop = () => (size.disconnect(), clearInterval(beat));
    nav.shut.set(this.now);
    this.toggle(true);
  }
  get now() {
    return Date.now() + this.ahead;
  }
  get hour() {
    return hourAt(this.now);
  }
  get rains() {
    return skyAt(this.now).rain > 0;
  }
  /** Markets and marches that are on or still to come, today and tomorrow, the first ones first. */
  get events() {
    const { nav, now } = this, day = dayAt(now);
    if (day !== this.day) {
      const next = new Shut(nav);
      nav.shut.set(now), next.set(momentOf(day + 1, 1));
      this.day = day;
      this.all = [...nav.shut.today, ...next.today].sort((a, b) => a.shut - b.shut);
    }
    return this.all.filter((o) => o.open > now);
  }
  /** What the city says: { now, taxis }. */
  hear({ now, taxis }) {
    this.ahead = now - Date.now();
    const here = new Set(taxis.map((t) => t.licence));
    for (const n of this.taxis.keys()) if (!here.has(n)) this.taxis.delete(n);
    for (const t of taxis) {
      if (!t.at) continue; // has only just sat down in it
      const [x, z] = t.at, was = this.taxis.get(t.licence), same = was?.since === t.since && Math.hypot(x - was.at[0], z - was.at[1]) < FAR, trail = same ? was.trail : [];
      if (!same || Math.hypot(x - trail.at(-1)[0], z - trail.at(-1)[1]) > 4) trail.push([x, z]);
      if (trail.length > TRAIL) trail.shift();
      this.taxis.set(t.licence, { ...t, x: same ? was.x : x, z: same ? was.z : z, trail, told: Date.now(), v: t.idle || t.away ? 0 : t.v });
    }
  }
  /** The street that a place is in. */
  street(x, z) {
    return this.nav.called(x, z);
  }
  /** Goes there, no further away than one can see the streets. */
  show(x, z) {
    this.view = { x, z, k: Math.max(this.view.k, 0.4) };
    this.draw();
  }
  /** The cab that somebody has pointed at has a passenger: where they got in and where they want to go is on the map for as long as they are in it. */
  follow() {
    const t = this.taxis.get(this.picked?.taxi), { trip } = t || {}, key = trip ? [t.licence, trip.from, trip.to].join() : '';
    if (key !== this.trip) {
      const end = ([x, z], el) => ({ x, z, el });
      this.trip = key;
      this.from = trip && end(trip.from, 'Αφετηρία');
      this.mark = trip && end(trip.to, 'Προορισμός');
      if (trip && this.whose !== t.licence) this.fit([trip.from, trip.to, t.at]);
      this.draw();
    }
    this.whose = t?.licence;
  }
  /** As far away as it takes to see all these places beside the card, and no nearer than now. If they are in sight already, nothing moves. */
  fit(all) {
    const { card, c: { clientWidth: W, clientHeight: H }, view: { x, z, k } } = this, wide = card ? card.offsetLeft + card.offsetWidth : 0;
    const [left, top] = wide < W / 2 ? [wide, 0] : [0, card.offsetTop + card.offsetHeight]; // on a phone there is only room under it
    const sides = [0, 1].map((i) => all.map((p) => p[i])).map((l) => [Math.min(...l), Math.max(...l)]), [[x0, x1], [z0, z1]] = sides, X = (a) => (a - x) * k + W / 2, Z = (b) => (b - z) * k + H / 2;
    if (X(x0) > left + RIM && X(x1) < W - RIM && Z(z0) > top + RIM && Z(z1) < H - RIM) return;
    const near = Math.max(this.least, Math.min(k, (W - left - 2 * RIM) / (x1 - x0 || 1), (H - top - 2 * RIM) / (z1 - z0 || 1)));
    this.view = { x: (x0 + x1 - left / near) / 2, z: (z0 + z1 - top / near) / 2, k: near };
  }
  /** What is at this place of the canvas. */
  find(a, b) {
    const { x, z, k } = this.view, px = (a - this.c.clientWidth / 2) / k + x, pz = (b - this.c.clientHeight / 2) / k + z, near = (list, most) => {
      const [best] = list.sort((p, q) => p[1] - q[1]);
      return best && best[1] * k < most ? best[0] : null;
    };
    const taxi = near([...this.taxis.values()].map((t) => [t, Math.hypot(t.x - px, t.z - pz)]), NEAR);
    if (taxi) return { taxi: taxi.licence };
    const event = near(this.events.map((o) => [o, Math.min(...this.line(o).map(([ex, ez]) => Math.hypot(ex - px, ez - pz)))]), BESIDE);
    return event ? { event: event.id } : { x: px, z: pz, spot: stand(this.nav, px, pz) };
  }
  /** Points along a closed street, from so many metres to so many. */
  line(o, from = 0, to = o.len) {
    const out = [], n = Math.max(1, Math.ceil((to - from) / 6));
    for (let i = 0; i <= n; i++) { const p = o.at(from + ((to - from) * i) / n); out.push([p.x, p.z]); }
    return out;
  }
  tick() {
    const { shut } = this.nav;
    shut.set(this.now);
    for (const t of this.taxis.values()) {
      const on = t.v * Math.min(2.5, (Date.now() - t.told) / 1000), x = t.at[0] + Math.cos(t.h) * on, z = t.at[1] + Math.sin(t.h) * on; // where it must be by now
      (t.x += (x - t.x) * STEP), (t.z += (z - t.z) * STEP);
    }
    this.follow();
    if (!this.asked) this.turned === shut.turn ? this.over() : this.draw(); // a street has closed or opened
  }
  over() {
    super.over();
    const g = this.c.getContext('2d'), { x, z, k } = this.view, W = this.c.width / this.pr, H = this.c.height / this.pr, { picked, now } = this;
    const X = (a) => (a - x) * k + W / 2, Z = (b) => (b - z) * k + H / 2, path = (pts, ink, wide, dash = []) => {
      g.beginPath();
      for (const [a, b] of pts) g.lineTo(X(a), Z(b));
      (g.strokeStyle = ink), (g.lineWidth = wide), g.setLineDash(dash), g.stroke(), g.setLineDash([]);
    };
    g.lineJoin = g.lineCap = 'round';
    for (const o of this.events) {
      if (picked?.event === o.id) path(this.line(o), 'rgba(29,63,174,.35)', Math.max(18, 26 * k));
      if (now < o.shut) path(this.line(o), RED, 3, [2, 7]), this.label(g, `${o.kind === 'march' ? 'Πορεία' : 'Λαϊκή'} σε ${minutes(o.shut - now)}΄`, X(o.mid.x), Z(o.mid.z) - 24, '#8d6a60');
      const crowd = o.span(now);
      if (crowd) path(this.line(o, ...crowd.map((s) => Math.min(Math.max(s, 0), o.len))), PEOPLE, Math.max(7, 9 * k));
    }
    for (const { line, s } of this.nav.trams?.at(now / 1000) || []) {
      const { rail } = this.nav.trams.lines[line], pts = [];
      for (let u = 0; u <= LONG; u += 5) pts.push(rail.at(Math.max(0, s - u)));
      path(pts, '#fff', Math.max(8, 4.4 * k)), path(pts, TRAM, Math.max(5, 2.6 * k));
    }
    const chosen = this.taxis.get(picked?.taxi);
    if (chosen?.trip && this.mark) {
      const { x, z, el } = this.mark;
      path([[chosen.x, chosen.z], [x, z]], BLUE, 2.5, [1, 8]), this.label(g, el, X(x), Z(z) - 42, BLUE); // the word once more, over the line
    }
    if (chosen) path([...chosen.trail, [chosen.x, chosen.z]], 'rgba(29,63,174,.75)', 4);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const t of [...this.taxis.values()].sort((a, b) => (b.idle || b.away) - (a.idle || a.away) || (a === chosen) - (b === chosen))) {
      const a = X(t.x), b = Z(t.z), gone = t.idle || t.away;
      g.save();
      g.translate(a, b);
      g.strokeStyle = t === chosen ? BLUE : '#fff';
      g.fillStyle = INK;
      if (!gone) { // which way it looks
        g.save(), g.rotate(t.h), g.beginPath(), g.moveTo(27, 0), g.lineTo(13, 9), g.lineTo(13, -9), g.closePath(), (g.lineWidth = 3), g.stroke(), g.fill(), g.restore();
      }
      g.beginPath(), g.roundRect(-14, -10, 28, 20, 5);
      (g.lineWidth = t === chosen ? 8 : 5), g.stroke();
      (g.strokeStyle = INK), (g.lineWidth = 2), g.stroke();
      (g.fillStyle = gone ? '#c9c5ba' : t.ride ? INK : '#ffc400'), g.fill();
      g.font = `800 13px ${FONT}`;
      (g.fillStyle = !gone && t.ride ? '#ffc400' : INK), g.fillText(t.licence, 0, 1);
      g.restore();
    }
    if (picked?.spot) { // a cab would stand here, and look that way
      const { spot } = picked;
      g.save(), g.translate(X(spot.x), Z(spot.z)), g.rotate(spot.h);
      g.beginPath(), g.moveTo(17, 0), g.lineTo(-11, 11), g.lineTo(-6, 0), g.lineTo(-11, -11), g.closePath();
      (g.strokeStyle = '#fff'), (g.lineWidth = 5), g.stroke(), (g.fillStyle = BLUE), g.fill(), g.restore();
    }
  }
}
/** Of the real ones, of which a day in the city has twenty. */
export const minutes = (ms) => Math.max(1, Math.round(ms / 60_000));
