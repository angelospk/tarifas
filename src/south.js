// The southern suburbs, Piraeus to Glyfada, are not there at first. They come when a taxi drives near them or has a passenger for them, a little at
// a time so that nobody notices, and go again once it is far away. Whoever stays in the centre never pays for them.
import { load } from './files.js';
import { breathe, inSteps } from './breathe.js';
import { away, join, other, part, serve } from './game/south.js';
import { letter } from './actors/heavy.js';
import { ambient } from './world/ambient.js';

const AHEAD = 800, LEAVE = 2200; // metres further than one can see: they come at the one distance and go at the other
const AGAIN = 20; // seconds until the next try, if they did not come

/** Is a shift there, or its passenger on the way there. */
export const goes = (spot) => [spot, spot?.ride?.dest].some((p) => p && !away(p));

export class South {
  /** sight: how far one sees houses, in metres. */
  constructor(game, sight) {
    Object.assign(this, { g: game, sight, wait: 0, here: false, coming: null, halts: null });
  }
  /** The buses' stops in the centre are here: now those of the south can go with them. */
  buses() {
    if (this.here && this.halts) serve(this.g.nav, this.halts);
    this.halts = null;
  }
  /** Brings them, whoever asks and however often. Never fails: without them the city ends where it always did. */
  want() {
    return (this.coming ??= this.bring().catch((e) => {
      this.g.record.fault('loading', `south: ${e.message}`);
      if (this.g.nav.south) this.leave(); // half of it is no use to anybody
      this.wait = AGAIN;
      this.coming = null;
    }));
  }
  async bring() {
    const { nav, city, traffic, streets, fares, record, people } = this.g, from = performance.now(), get = (f, as) => load(`south/${f}`, as);
    const files = [get('graph.json', 'json'), get('places.json', 'json'), get('stops.json', 'json'), get('height.bin'), get('index.json', 'json'), get('cover.bin'), get('far.bin'), get('far.json', 'json'), get('landmarks.json', 'json'), get('boats.json', 'json')];
    const [graph, places, halts, height, index, cover, far, groups, landmarks, boats] = await Promise.all(files);
    const came = performance.now();
    await breathe(); // to read the files was enough for one picture
    await inSteps(join(nav, graph, places, halts));
    await inSteps(traffic.renew(other(nav.south, nav.nodes)));
    await city.join({ height, index, cover, far, groups, landmarks, boats });
    await ambient.join(city.south.grid);
    await people.trams.join();
    letter(true);
    streets.changed(), fares.changed();
    this.here = true;
    if (!nav.south.halts) this.halts = halts;
    record.note('south', Math.round(came - from), Math.round(performance.now() - came));
  }
  leave() {
    const { nav, city, traffic, streets, fares, people } = this.g, gone = other(nav.south, nav.nodes);
    this.here = false;
    this.coming = null;
    ambient.part();
    people.trams.part();
    letter(false);
    city.part();
    part(nav);
    void inSteps(traffic.renew(gone));
    streets.changed(), fares.changed();
  }
  /** Every frame. fares: is somebody on the way there, or going to be? */
  update(dt, car, { ride, bound }) {
    if ((this.wait -= dt) > 0) return;
    const d = bound ? 0 : Math.min(away(car), ride ? away(ride.dest) : 1e9) - this.sight;
    if (d < AHEAD) void this.want();
    else if (this.here && d > LEAVE) this.leave();
    else this.wait = 1;
  }
}
