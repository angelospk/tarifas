// Dev helper for screenshots: starts a shift and offers camera controls. Open the page with ?alone, or the city decides the hour and the weather.
export async function ready(dbg0, { hour = 11, weather = 'clear' } = {}) {
  if (!new URLSearchParams(location.search).has('alone')) throw new Error('open the page with ?alone');
  while (!document.querySelector('.start.fit')) {
    await new Promise((r) => setTimeout(r, 100));
    if (performance.now() > 28000) throw new Error('not loaded');
  }
  document.querySelector('.start').click();
  const d = window.dbg;
  d.fares.save = () => {}; // tests never touch the player's own record
  d.weather.set(weather);
  d.weather.snap();
  d.clock.hour = hour;
  d.view.adapt = () => {};
  window.lookAt = (y, p) => {
    for (const [k, v] of [['yaw', y], ['pitch', p]]) Object.defineProperty(d.gaze, k, { get: () => v, set() {}, configurable: true });
  };
  /** Puts a test taxi and two private cars on the pavement line and looks at them. */
  window.carShow = (a = 0.7, dist = 5.2, h = 1.35, kind = 0) => {
    const c = d.car, f = [Math.cos(c.h), Math.sin(c.h)], x = c.x + f[0] * 14, z = c.z + f[1] * 14;
    d.traffic.update = () => {
      d.traffic.cars = [0, 1, 2].map((k) => ({ kind: k, taxi: k === 0, x: x + f[0] * k * 6.4, z: z + f[1] * k * 6.4, h: c.h, spin: 0.4, lights: 0, brake: 0, len: 4.6, v: 0, paint: d.paints[k] }));
      d.traffic.draw();
    };
    const tx = x + f[0] * kind * 6.4, tz = z + f[1] * kind * 6.4, b = c.h + a, y = d.city.H(tx, tz);
    d.eye = { at: [tx + Math.cos(b) * dist, y + h, tz + Math.sin(b) * dist], to: [tx, y + 0.68, tz] };
  };
  /** The three views every visual change is judged by. */
  window.scene = async (k) => {
    const at = window.home ??= [d.car.x, d.car.z, d.car.h];
    const V = { syntagma: [...at, 17.6, 'clear'], street: null, night: [...at, 21.5, 'rain'] }[k];
    delete d.eye;
    let q = V;
    if (!q) {
      const e = d.nav.nearest(-250, -760, 160, (o) => o.main && o.cls === 4 && o.len > 60 && o.one), [x, z, dx, dz] = d.nav.at(e.e, 8, 1), o = e.e.fwd[0];
      q = [x - dz * o, z + dx * o, Math.atan2(dz, dx), 11, 'clear'];
    }
    d.car.place(q[0], q[1], q[2]);
    d.car.v = 0;
    d.clock.hour = q[3];
    d.weather.set(q[4]);
    d.weather.snap();
    if (q[4] === 'clear') d.U.wet.value = 0;
    window.lookAt(k === 'street' ? 0 : -0.25, 0.02);
    await new Promise((r) => setTimeout(r, 3500));
    return q;
  };
  /** Free camera from the cab outwards: metres ahead, right and up; look point likewise. */
  window.from = async (at, to, wait = 1500) => {
    const c = d.car, f = [Math.cos(c.h), Math.sin(c.h)], y = d.city.H(c.x, c.z);
    const P = ([u, w, h]) => [c.x + f[0] * u - f[1] * w, y + h, c.z + f[1] * u + f[0] * w];
    d.eye = { at: P(at), to: P(to) };
    await new Promise((r) => setTimeout(r, wait));
  };
  window.go = (x, z, h) => d.car.place(x, z, h ?? d.car.h);
  return [d.car.x, d.car.z, d.car.h, performance.now()].map(Math.round);
}
