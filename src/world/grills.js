// Which of the grills of a piece of the map have their spit out on the pavement, where a driver can stop for it (street/souvlaki.js).
import { ROOM } from './rooms.js';

const SPIT = /ΣΟΥΒΛ|ΨΗΤΟΠ|ΟΒΕΛΙΣ|(^|[^Α-Ω])ΓΥΡΟ|ΚΑΛΑΜΑΚ|SOUVLAK|GYRO/; // the same room has hamburgers and pizza, and nobody sells those at a cab
const MOST = 3, APART = 80, IN = 0.85, OUT = 0.36, WIDE = 0.66, STEEP = 0.14; // in a piece; metres from one to the next, from the end of the shop and from the wall to its middle, half of its width, and how much the pavement may rise under it
const bare = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

/** shops: as `fronts` in chunk.worker.js finds them, ground(x, z): how high the pavement is. [{ s: the shop, k: which bay of its wall, x, z, n: which way the wall looks }], first those that are really there. */
export function spits(shops, ground) {
  const out = [], all = shops.filter((s) => s.room === ROOM.grill && s.lit && s.W.busy && SPIT.test(bare(s.name ?? s.word)) && s.u1 - s.u0 > 2.2);
  for (const s of all.sort((a, b) => (b.name !== undefined) - (a.name !== undefined) || b.W.busy - a.W.busy)) {
    if (out.length >= MOST) break;
    const end = s.dice(41) < 0.5, u = end ? s.u1 - IN : s.u0 + IN, [x, z] = s.at(u, OUT), sides = [-1, 1].map((k) => ground(...s.at(u + k * WIDE, OUT)));
    if (Math.abs(sides[0] - sides[1]) > STEEP || out.some((o) => Math.hypot(o.x - x, o.z - z) < APART)) continue;
    out.push({ s, k: end ? s.to - 1 : s.from, x, z, n: s.n });
  }
  return out;
}
