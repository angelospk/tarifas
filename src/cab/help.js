// For drivers with two thumbs on a pane of glass, who feel neither the wheel nor the road. On 24 Dec 2026 phones ran into trees and walls twice as often as
// computers, most of all just after a turn, and in four of ten collisions no thumb was on a pedal. So a wheel that nobody holds lines the cab up with the
// street, and gas that nobody gives slows it down (`ease` in drive.js). A thumb on the glass is always right.
import { lockAt, WHEELBASE } from './drive.js';

const ALONG = Math.cos((40 * Math.PI) / 180); // further off than that they are turning into another street, and nobody but them knows which
const MOST = 0.8, SLOW = 2.5; // of full lock, and metres a second below which it leaves the wheel alone
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

/** The street that the cab drives along: the edge, where on it, how far to the right of its middle as the edge runs, and dir, -1 against it. Null: none. */
export function along(nav, { x, z, h }) {
  const c = Math.cos(h), s = Math.sin(h), R = 14;
  let best = Infinity, hit = null;
  for (const { e, k } of nav.hash.query(x - R, z - R, x + R, z + R)) {
    if (e.cls > 5) continue;
    const a = e.pts[k - 1], b = e.pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, on = dx * c + dz * s;
    if (Math.abs(on) < ALONG) continue;
    const t = (x - a[0]) * dx + (z - a[1]) * dz, u = clamp(t, 0, l), d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
    if (d < best && d < e.hw + 2) (best = d), (hit = { e, s: e.cum[k - 1] + u, off: (z - a[1]) * dx - (x - a[0]) * dz, dir: Math.sign(on) });
  }
  return hit;
}

/** How far to turn a wheel that nobody holds, from -1 to 1: towards a point on the street ahead, as far from its middle as the cab is now, but not on the pavement. */
export function straighten(nav, car) {
  const on = car.v > SLOW && along(nav, car);
  if (!on) return 0;
  const { e, s, off, dir } = on, far = clamp(car.v * 0.6, 6, 16), to = s + dir * far, over = to - clamp(to, 0, e.len);
  const [x, z, dx, dz] = nav.at(e, to, 1), side = clamp(off, ...e.free);
  const px = x + dx * over - dz * side - car.x, pz = z + dz * over + dx * side - car.z, a = Math.atan2(pz, px) - car.h;
  const wheel = Math.atan((2 * WHEELBASE * Math.sin(a)) / Math.hypot(px, pz));
  return clamp(wheel / lockAt(car.v), -MOST, MOST);
}
