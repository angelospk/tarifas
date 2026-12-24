// The finer cab comes and goes with its pass (src/game/fine.js). Who has none pays one comparison a picture for it, and never loads the rest.
import { TUNES } from './drive.js';

const AGAIN = 20e3; // milliseconds until it asks once more for what did not arrive

export class Better {
  constructor(game, view, load = () => import('./fine.js')) {
    Object.assign(this, { g: game, view, load, on: false, busy: false, extras: null, later: 0, bought: false });
  }
  /** Whether the hours of the extras still run, by the city's clock. */
  get due() {
    return (this.g.fares.talk.can.paid?.fine || 0) > this.g.clock.now;
  }
  /** shown: its page is open in the menu, with the cab behind it, so the cab has everything as long as one looks. */
  update(dt, shown = false) {
    const { car, fares } = this.g, owned = this.due, due = owned || shown;
    if (owned) this.bought = true;
    // it goes when nobody sits in the back and the cab stands: not in the middle of a ride
    if ((due ? !this.on : car.tune === TUNES.fine && !fares.ride && Math.abs(car.v) < 0.5) && !this.busy && performance.now() > this.later) void this.turn(due);
    if (this.on) this.extras?.update(dt, car);
  }
  async turn(on) {
    this.busy = true;
    this.g.car.tune = TUNES[on ? 'fine' : 'plain'];
    try {
      if (on && !this.extras) {
        const { Extras } = await this.load();
        this.extras = await new Extras(this.g.cabin).ready(this.view);
      }
      this.extras?.show(on);
      if (!on && this.on && this.bought) this.g.hud?.toast(this.extras.over, 6);
      this.bought &&= on;
      this.on = on;
    } catch (e) {
      console.warn('[cab]', e.message);
      this.later = performance.now() + AGAIN;
    }
    this.busy = false;
  }
}
