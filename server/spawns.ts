// Where a shift may start, in metres east and south of Syntagma. In a ring round the centre, 800 to 2,500 metres from it, so that not everybody drives in the same few streets.
// Each has a main road right there and well-known places close by, for the first ride of somebody new is a short one (src/game/doors.test.js).
export type Spawn = [name: string, x: number, z: number];
export const SPAWNS: Spawn[] = [
  ['Καλλιμάρμαρο', 450, 629], ['Μουσείο Ακρόπολης', -631, 756], ['Ομόνοια', -610, -984], ['Εξάρχεια', -21, -1233], ['Ψυρρή', -1148, -326], ['Εθνική Πινακοθήκη', 1317, -50], ['Παγκράτι', 750, 1143], ['Αρχαιολογικό Μουσείο', -109, -1518],
  ['Φιξ', -540, 1560], ['Μεταξουργείο', -1219, -1087], ['Βικτώρια', -366, -1944], ['Γκύζη', 1000, -1750], ['Πλατεία Μαβίλη', 1885, -799], ['Σταθμός Λαρίσης', -1184, -1891], ['Αμπελόκηποι', 1967, -1301], ['Πλατεία Αττικής', -1027, -2305],
];
const ROOM = 40, MEET = 900, ALONE = 3; // metres to the nearest cab, and those within which one is likely to come across another; a place with nobody that near is as good as one with three

/** Where somebody drives close by, so that cabs meet, but as few as possible, so that they do not all do so in the same streets. Never on top of anybody.
    closed: is the street there closed, or about to be? */
export function spawn(cabs: [x: number, z: number][], chance = Math.random, closed: (x: number, z: number) => boolean = () => false): Spawn {
  const open = SPAWNS.filter(([, x, z]) => !closed(x, z)), all = (open.length ? open : SPAWNS).map((s) => {
    const far = cabs.map(([x, z]) => Math.hypot(x - s[1], z - s[2]));
    return { s, d: Math.min(...far), n: far.filter((d) => d < MEET).length || ALONE }; // d: Infinity when nobody is driving
  });
  const free = all.filter((p) => p.d > ROOM), least = Math.min(...free.map((p) => p.n)), best = free.filter((p) => p.n === least);
  return best.length ? best[Math.floor(chance() * best.length)].s : all.sort((a, b) => b.d - a.d)[0].s;
}
