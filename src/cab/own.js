// What the driver has bought (game/bought.js) stays with the cab. The brakes and the tyres are felt; what one sees is fetched by those who have any of it.
import { bought } from '../game/bought.js';

const SEEN = ['tree', 'magnet', 'dog', 'nuts'];
const AGAIN = 20e3; // milliseconds until it asks once more for what did not arrive

export class Own {
  constructor(game, view, load = () => import('./trinkets.js')) {
    Object.assign(this, { g: game, view, load, trinkets: null, busy: false, later: 0 });
  }
  update(dt) {
    const { car } = this.g, { has } = bought;
    car.brakes = has.has('brakes');
    car.tyres = has.has('tyres');
    const { trinkets } = this, missing = SEEN.find((id) => has.has(id) && !trinkets?.made[id]);
    if (missing && !this.busy && performance.now() > this.later) void this.fetch(missing);
    trinkets?.update(dt, car, has);
  }
  async fetch(id) {
    this.busy = true;
    try {
      this.trinkets ??= new (await this.load()).Trinkets(this.g.cabin, this.view);
      await this.trinkets.make(id);
    } catch (e) {
      console.warn('[cab]', e.message);
      this.later = performance.now() + AGAIN;
    }
    this.busy = false;
  }
}
