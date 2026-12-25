// The doors of the cafés in a piece of the map: out of one of them somebody brings a new freddo to a driver whose cup is empty (street/coffee.js). Nothing is built for them.
import { ROOM } from './rooms.js';

const BAR = /ΜΠΑΡ|ΚΟΚΤΕΗΛ|ΠΑΜΠ|ΡΑΚΑΔ|(^|[^A-ZΑ-Ω])BAR([^A-ZΑ-Ω]|$)|COCKTAIL|(^|[^A-Z])PUB([^A-Z]|$)|WINE|BEER/, COFFEE = /ΚΑΦΕ|CAFE|COFFEE|ESPRESSO/; // the same room has bars, and by day nobody is in there
const IN = 0.6; // metres from the end of its front, for the tables stand before the middle of each bay
const bare = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

/** shops: as `fronts` in chunk.worker.js finds them. [x, z, which way the wall looks in x and z], one after another. */
export function cafes(shops) {
  return shops.filter((s) => s.room === ROOM.cafe && s.lit && s.u1 - s.u0 > 1.8).flatMap((s) => {
    const name = bare(s.name ?? s.word ?? '');
    return BAR.test(name) && !COFFEE.test(name) ? [] : [[...s.at(s.dice(43) < 0.5 ? s.u0 + IN : s.u1 - IN, 0), ...s.n]];
  });
}
