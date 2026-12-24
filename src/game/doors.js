// What has changed in the streets since the map in public/map was drawn, and where a cab really stops for places that have no door on an avenue.
// Nav lays it over the map when it has read it, so the pages, the city server and the tools all know the same. Nobody has to load the map again,
// every street keeps its number, and a map drawn anew needs no other rule: streets are found by name and place.

/** Vasilissis Olgas was given to pedestrians in 2020 and is open again since 2026 as a quiet street: one lane each way, 20 km/h. It stays the living street
    that the map says, so cabs, trams and trolleys have it to themselves and nobody is led through it who has no business there.
    wait: where along it people look for a cab, in metres, in the lane that runs past the Zappeion. [name, x, z, metres around, wait] */
const OPEN = ['Βασιλίσσης Όλγας', 60, 640, 420, [175, 345]];

/** Drives behind gates that are not opened for a cab: nobody is led through them or set down there. A place on each. */
const GUARDED = [[496, 222], [513, 309]];

/** [to, name, street, x and z where the cab stops, x and z of the door, how many metres off will do, the way from the kerb to the door on foot] */
export const DOORS = [
  // in front of the fountain; on foot past it, up the steps and over the road before the portico
  ['στο Ζάππειο', 'Zappeion', 'Βασιλίσσης Όλγας', 74, 648, 151, 477, 60, [[76, 643], [66, 614], [84, 579], [103, 538], [122, 530], [128, 520], [135, 509], [145, 488], [150, 479]]],
  // the gate with the palms, across from Xenofontos
  ['στον Εθνικό Κήπο', 'the National Garden', 'Βασιλίσσης Αμαλίας', 53, 168, 66, 169, 45, [[62, 168], [72, 170], [96, 174], [116, 177]]],
  // both have a drive that comes in at one gate and goes out at the other
  ['στο Μαξίμου', 'the Maximos Mansion', 'Ηρώδου Αττικού', 476, 224, 502, 225, 40, [[480, 226], [479, 236], [486.5, 236], [492.5, 231.5], [496, 222], [501, 222]]],
  ['στο Προεδρικό Μέγαρο', 'the Presidential Mansion', 'Ηρώδου Αττικού', 467, 285, 512, 307, 40, [[474, 285.5], [476, 267], [480, 265.5], [492, 270.5], [503.5, 278.5], [511, 289], [512.5, 306]]],
];

/** nav has its streets, p is places.json. Returns the places as they are now. */
export function amend(nav, p) {
  const [name, x, z, R, wait] = OPEN, is = (e, n) => nav.names[e.name]?.[0] === n;
  for (const e of nav.edges) if (e.cls === 5 && is(e, name) && Math.hypot(e.pts[0][0] - x, e.pts[0][1] - z) < R) (e.main = 1), e.pts[0][0] > e.pts.at(-1)[0] && (e.wait = wait);
  for (const [x, z] of GUARDED) { const hit = nav.nearest(x, z, 12, (e) => e.cls === 6); if (hit) hit.e.main = 0; }
  if (!p?.famous) return p;
  const famous = p.famous.filter((f) => !DOORS.some((d) => d[1] === f[1])), dm = (v) => Math.round(v * 10);
  for (const [to, en, street, x, z, px, pz, off, walk] of DOORS) {
    const hit = nav.nearest(x, z, 25, (e) => e.main && is(e, street));
    if (hit) famous.push([to, en, dm(hit.x), dm(hit.z), hit.e.i, dm(px), dm(pz), off, walk]);
  }
  return { ...p, famous };
}
