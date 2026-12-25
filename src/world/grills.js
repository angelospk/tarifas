// Which shops of a piece of the map have a souvlaki for a driver who stops there (street/souvlaki.js): every one whose sign says so, and some of them have their spit out on the pavement.
import { PITA, ROOM } from './rooms.js';

const MOST = 3, APART = 80, IN = 0.85, OUT = 0.36, WIDE = 0.66, STEEP = 0.14; // in a piece; metres from one to the next, from the end of the shop and from the wall to its middle, half of its width, and how much the pavement may rise under it
const DOOR = 0.6; // metres from the end of its front to the door, for the tables stand before the middle of each bay
const bare = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
/** Whether the sign over a shop promises one; the same room has hamburgers and pizza, and nobody sells those at a cab. Such a shop is never shut: from a cab nobody could tell why. */
export const sells = (s) => s.room === ROOM.grill && PITA.test(bare(s.name ?? s.word ?? ''));
/** The doors of all of them, [x, z, which way the wall looks in x and z], one after another. shops: as below. */
export const hatches = (shops) => shops.filter(sells).map((s) => [...s.at(s.dice(41) < 0.5 ? s.u0 + DOOR : s.u1 - DOOR, 0), ...s.n]); // at the other end than the spit

/** Where the spits stand. shops: as `fronts` in chunk.worker.js finds them, ground(x, z): how high the pavement is. [{ s: the shop, k: which bay of its wall, x, z, n: which way the wall looks }], first those that are really there. */
export function spits(shops, ground) {
  const out = [], all = shops.filter((s) => sells(s) && s.W.busy && s.u1 - s.u0 > 2.2);
  for (const s of all.sort((a, b) => (b.name !== undefined) - (a.name !== undefined) || b.W.busy - a.W.busy)) {
    if (out.length >= MOST) break;
    const end = s.dice(41) < 0.5, u = end ? s.u1 - IN : s.u0 + IN, [x, z] = s.at(u, OUT), sides = [-1, 1].map((k) => ground(...s.at(u + k * WIDE, OUT)));
    if (Math.abs(sides[0] - sides[1]) > STEEP || out.some((o) => Math.hypot(o.x - x, o.z - z) < APART)) continue;
    out.push({ s, k: end ? s.to - 1 : s.from, x, z, n: s.n });
  }
  return out;
}
