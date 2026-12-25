// What has changed in the streets since the map in public/map was drawn, and where a cab really stops for places that have no door on an avenue.
// Nav lays it over the map when it has read it, so the pages, the city server and the tools all know the same. Nobody has to load the map again,
// every street keeps its number, and a map drawn anew needs no other rule: streets are found by name and place.
import { raised } from './decks.js';

/** Drives behind gates that are not opened for a cab: nobody is led through them or set down there. A place on each. */
const GUARDED = [[496, 222], [513, 309]];

/** [to, name, street, x and z where the cab stops, x and z of the door, how many metres off will do, the way from the kerb to the door on foot] */
export const DOORS = [
  // the gate with the palms, across from Xenofontos
  ['στον Εθνικό Κήπο', 'the National Garden', 'Βασιλίσσης Αμαλίας', 53, 168, 66, 169, 45, [[62, 168], [72, 170], [96, 174], [116, 177]]],
  // both have a drive that comes in at one gate and goes out at the other
  ['στο Μαξίμου', 'the Maximos Mansion', 'Ηρώδου Αττικού', 476, 224, 502, 225, 40, [[480, 226], [479, 236], [486.5, 236], [492.5, 231.5], [496, 222], [501, 222]]],
  ['στο Προεδρικό Μέγαρο', 'the Presidential Mansion', 'Ηρώδου Αττικού', 467, 285, 512, 307, 40, [[474, 285.5], [476, 267], [480, 265.5], [492, 270.5], [503.5, 278.5], [511, 289], [512.5, 306]]],
];

/** Places that everybody knows and the map's own list lacks. [to, name, street, x and z where the cab stops, x and z of the door] */
export const PLACES = [
  ['στη Νομική', 'the Law School', 'Σόλωνος', 131, -613, 95, -650],
  ['στο Εθνικό Θέατρο', 'the National Theatre', 'Αγίου Κωνσταντίνου', -777, -996, -805, -1035],
  ['στο Χίλτον', 'the old Hilton', 'Βασιλίσσης Σοφίας', 1350, -133, 1396, -78],
  ['στο Πολεμικό Μουσείο', 'the War Museum', 'Βασιλίσσης Σοφίας', 911, -37, 931, 33],
  ['στην πλατεία Κολωνακίου', 'Kolonaki Square', 'Πλατεία Φιλικής Εταιρείας', 520, -193, 519, -181],
  ['στο τελεφερίκ του Λυκαβηττού', 'the Lycabettus funicular', 'Αριστίππου', 809, -525, 807, -532],
  ['στο Πολυτεχνείο, στην Πατησίων', 'the Polytechnic', 'Πατησίων', -398, -1369, -365, -1385],
  ['στην Πύλη του Αδριανού', "Hadrian's Arch", 'Βασιλίσσης Αμαλίας', -253, 583, -246, 590],
  ['στο Φιξ, στο Μουσείο Σύγχρονης Τέχνης', 'the Museum of Contemporary Art', 'Ανδρέα Συγγρού', -859, 1373, -840, 1392],
  ['στο Πρώτο Νεκροταφείο', 'the First Cemetery', 'Αναπαύσεως', 30, 1131, 47, 1162],
  ['στην πλατεία Παγκρατίου', 'Pangrati Square', 'Φρύνης', 1115, 917, 1120, 912],
  ['στην πλατεία Πλαστήρα', 'Plastira Square', 'Πλατεία Πλαστήρα', 799, 839, 825, 835],
  ['στο Νοσοκομείο Παίδων', "the Children's Hospital", 'Θηβών', 2950, -931, 2950, -1000],
  ['στο Ιπποκράτειο', 'Hippokration Hospital', 'Βασιλίσσης Σοφίας', 2152, -954, 2172, -936],
  ['στον Ερυθρό Σταυρό', 'the Red Cross Hospital', 'Αθανασάκη', 2936, -1843, 2956, -1806], // and not the bus stop of that name, on Κηφισίας
  ['στη Λεωφόρο, στο γήπεδο του Παναθηναϊκού', 'the Panathinaikos stadium', 'Αλεξάνδρας', 1717, -1360, 1705, -1300],
  ['στη ΓΑΔΑ, στην Αλεξάνδρας', 'the police headquarters', 'Αλεξάνδρας', 1880, -1335, 1883, -1351],
  ['στον Άρειο Πάγο, στην Αλεξάνδρας', 'the Supreme Court', 'Αλεξάνδρας', 1578, -1407, 1586, -1461],
  ['στο Μπενάκη της Πειραιώς', 'the Benaki on Pireos Street', 'Πειραιώς', -2303, 144, -2330, 114],
  ['στη Φωκίωνος Νέγρη', 'Fokionos Negri', 'Φωκίωνος Νέγρη', 212, -2854, 212, -2854],
  ['στην πλατεία Κυψέλης', 'Kypseli Square', 'Πλατεία Κυψέλης', 593, -2974, 591, -2972],
  ['στον Άγιο Παντελεήμονα, στην Αχαρνών', 'Agios Panteleimonas church', 'Αχαρνών', -647, -2340, -690, -2345],
  ['στο Δημαρχείο, στην Αθηνάς', 'the City Hall', 'Αθηνάς', -645, -710, -653, -711],
  ['στην ΑΣΟΕΕ, στην Πατησίων', 'the University of Economics', 'Πατησίων', -251, -2061, -202, -2053],
  ['στα ΚΤΕΛ του Κηφισού', 'the Kifissos bus station', 'Πάππου', -2986, -2429, -3036, -2436],
  ['στα Πετράλωνα, στον ηλεκτρικό', 'Petralona station', 'Θεσσαλονίκης', -2250, 800, -2263, 794],
  ['στην πλατεία Κολιάτσου', 'Koliatsou Square', 'Πατησίων', 32, -3870, 20, -3870],
  ['στα Σεπόλια, στο μετρό', 'Sepolia metro', 'Αντιγόνης', -1823, -3013, -1824, -3009],
  ['στην Παλιά Βουλή, στη Σταδίου', 'the Old Parliament', 'Σταδίου', -122, -262, -173, -236],
  ['στην πλατεία Κάνιγγος', 'Kaningos Square', 'Ακαδημίας', -316, -1095, -345, -1110],
  ['στην πλατεία Βάθης', 'Vathis Square', 'Μάγερ', -754, -1428, -757, -1430],
  ['στην Πλάκα', 'Plaka', 'Φιλελλήνων', -120, 352, -185, 350],
  ['στα δικαστήρια, στην Ευελπίδων', 'the Evelpidon courts', 'Ευελπίδων', 613, -2296, 614, -2270],
  ['στον λόφο του Στρέφη', 'Strefi Hill', 'Ανεξαρτησίας', 259, -1374, 290, -1395],
  ['στο Ωδείο Αθηνών', 'the Athens Conservatoire', 'Βασιλέως Γεωργίου Β΄', 792, 293, 801, 224],
  ['στο Κουκάκι', 'Koukaki', 'Ν. Π. Δημητρακοπούλου', -1101, 1359, -1101, 1359],
  ['στη Μητρόπολη', 'the Cathedral', 'Μητροπόλεως', -409, 1, -413, 23],
  ['στο Ηρώδειο', 'the Odeon of Herodes Atticus', 'Ροβέρτου Γκάλλι', -973, 668, -960, 640],
  ['στην πλατεία Γκύζη', 'Gyzi Square', 'Πλατεία Γκύζη', 1280, -1979, 1279, -1980],
  ['στην Πάντειο, στη Συγγρού', 'Panteion University', 'Ανδρέα Συγγρού', -1335, 1820, -1365, 1789],
  ['στα ΚΤΕΛ της Λιοσίων', 'the Liosion bus station', 'Ρικάκη', -1079, -3885, -1081, -3846],
  ['στη Γκράβα', 'the Grava schools', 'Ταϋγέτου', 375, -4175, 400, -4175],
];
/** The same in the southern suburbs, on the map that has them (sheets.js). */
export const SOUTHERN = [
  ['στο λιμάνι του Πειραιά', 'the port of Piraeus', 'Ακτή Ποσειδώνος', -8121, 3113, -8190, 3110],
  ['στον ηλεκτρικό, στον Πειραιά', 'Piraeus station', 'Ακτή Καλιμασσιώτη', -8120, 3008, -8083, 3008],
  ['στο Πασαλιμάνι', 'Pasalimani', 'Γρηγορίου Λαμπράκη', -7583, 4028, -7565, 4040],
  ['στο Μικρολίμανο', 'Mikrolimano', 'Ακτή Αλέξανδρου Κουμουνδούρου', -6591, 4088, -6560, 4140],
  ['στο Βεάκειο, στην Καστέλα', 'the Veakeio Theatre', 'Ίδης', -6907, 4028, -6906, 4062],
  ['στο Δημοτικό Θέατρο, στον Πειραιά', 'the Municipal Theatre of Piraeus', "Βασιλέως Γεωργίου Α'", -7748, 3587, -7732, 3563],
  ['στον Άγιο Νικόλαο, στο λιμάνι', 'Agios Nikolaos church, by the port', 'Αγίου Νικολάου', -8302, 4114, -8307, 4088],
  ['στην πλατεία Κοραή, στον Πειραιά', 'Korai Square', 'Ηρώων Πολυτεχνείου', -7729, 3635, -7710, 3648],
  ['στο Αρχαιολογικό Μουσείο, στον Πειραιά', 'the Archaeological Museum of Piraeus', 'Χαριλάου Τρικούπη', -7969, 4279, -7951, 4251],
  ['στο Τζάνειο', 'Tzaneio Hospital', 'Ζαννή', -7832, 4522, -7823, 4530], // the building on Λαμπράκη is the former one
  ['στο Μεταξά', 'Metaxa Hospital', 'Μπόταση', -8036, 5085, -7991, 5099],
  ['στο Μετροπόλιταν', 'Metropolitan Hospital', 'Εθνάρχου Μακαρίου', -5737, 3407, -5737, 3374],
  ['στο γήπεδο Καραϊσκάκη', 'Karaiskakis Stadium', 'Δαβάκη - Πίνδου', -6109, 3340, -6160, 3285],
  ['στο ΣΕΦ', 'the Peace and Friendship Stadium', 'Εθνάρχου Μακαρίου', -5949, 3424, -5949, 3490],
  ['στο Φάληρο, στον ηλεκτρικό', 'Faliro station', 'Δαβάκη - Πίνδου', -6122, 3350, -6106, 3374],
  ['στο Μοσχάτο, στον ηλεκτρικό', 'Moschato station', 'Θεσσαλονίκης', -4794, 2237, -4788, 2253],
  ['στο Νιάρχος', 'the Niarchos Centre', 'Σαχτούρη', -3944, 3926, -3885, 3960],
  ['στο Πλανητάριο, στη Συγγρού', 'the Planetarium', 'Πεντέλης', -3338, 3960, -3367, 3930],
  ['στο Τροκαντερό, στον Αβέρωφ', 'Trocadero, by the battleship Averof', 'Ποσειδώνος', -4162, 4905, -4180, 4896],
  ['στη Μαρίνα Φλοίσβου', 'Flisvos Marina', 'Ποσειδώνος', -4212, 5051, -4280, 5050],
  ['στην πλατεία της Νέας Σμύρνης', 'Nea Smyrni Square', 'Πλατεία Χρυσοστόμου Σμύρνης', -2214, 2955, -2197, 2941],
  ['στο Έδεμ', 'Edem beach', 'Ποσειδώνος', -3120, 6131, -3170, 6185],
  ['στη Μαρίνα Αλίμου', 'Alimos Marina', 'Ποσειδώνος', -2404, 6762, -2455, 6815],
  ['στο Metro Mall, στον Άγιο Δημήτριο', 'the Athens Metro Mall', 'Ναυαρίνου', 400, 4022, 455, 4000],
  ['στο μετρό, στην Ηλιούπολη', 'Ilioupoli metro', 'Παράδρομος Λεωφόρου Βουλιαγμένης', 870, 5084, 887, 5084],
  ['στο μετρό, στον Άλιμο', 'Alimos metro', 'Βουλιαγμένης', 832, 6371, 826, 6371],
  ['στο μετρό, στην Αργυρούπολη', 'Argyroupoli metro', 'Βουλιαγμένης', 967, 8044, 940, 8047],
  ['στο μετρό, στο Ελληνικό', 'Elliniko metro', 'Βουλιαγμένης', 1105, 9195, 1082, 9203],
  ['στον Άγιο Κοσμά, στην παραλία', 'Agios Kosmas beach', 'Ποσειδώνος', -1024, 9364, -1090, 9400],
  ['στη Μαρίνα Γλυφάδας', 'Glyfada Marina', 'Ποσειδώνος', 1329, 12741, 1280, 12800],
  ['στην πλατεία Εσπερίδων, στη Γλυφάδα', 'Esperidon Square', 'Πλατεία Εσπερίδων', 1712, 12628, 1727, 12650],
  ['στο Ασκληπιείο της Βούλας', 'Asklipieio Hospital', 'Βασιλέως Παύλου', 1731, 14184, 1730, 14158],
];
/** The towns down there: as the map writes them, as they stand in an address, and as a passenger says it. Where two are one municipality, which of them: x or z in metres, and from where on it is the second. */
const TOWNS = {
  'Αλίμου': ['Άλιμος', 'στον Άλιμο', 'Alimos'], 'Καλλιθέας': ['Καλλιθέα', 'στην Καλλιθέα', 'Kallithea'], 'Νέας Σμύρνης': ['Νέα Σμύρνη', 'στη Νέα Σμύρνη', 'Nea Smyrni'], 'Ζωγράφου': ['Ζωγράφου', 'στου Ζωγράφου', 'Zografou'],
  'Αγίου Δημητρίου': ['Άγιος Δημήτριος', 'στον Άγιο Δημήτριο', 'Agios Dimitrios'], 'Πειραιώς': ['Πειραιάς', 'στον Πειραιά', 'Piraeus'], 'Παλαιού Φαλήρου': ['Παλαιό Φάληρο', 'στο Παλαιό Φάληρο', 'Palaio Faliro'],
  'Γλυφάδας': ['Γλυφάδα', 'στη Γλυφάδα', 'Glyfada'], 'Ηλιούπολης': ['Ηλιούπολη', 'στην Ηλιούπολη', 'Ilioupoli'], 'Βύρωνα': ['Βύρωνας', 'στον Βύρωνα', 'Vyronas'], 'Καισαριανής': ['Καισαριανή', 'στην Καισαριανή', 'Kaisariani'],
  'Ελληνικού - Αργυρούπολης': [['Ελληνικό', 'στο Ελληνικό', 'Elliniko'], ['Αργυρούπολη', 'στην Αργυρούπολη', 'Argyroupoli'], 'x', 1000], 'Βάρης - Βούλας - Βουλιαγμένης': ['Βούλα', 'στη Βούλα', 'Voula'],
  'Νίκαιας - Αγίου Ιωάννη Ρέντη': [['Νίκαια', 'στη Νίκαια', 'Nikaia'], ['Ρέντης', 'στου Ρέντη', 'Rentis'], 'x', -6500], 'Κερατσινίου - Δραπετσώνας': [['Κερατσίνι', 'στο Κερατσίνι', 'Keratsini'], ['Δραπετσώνα', 'στη Δραπετσώνα', 'Drapetsona'], 'z', 2900],
  'Δάφνης - Υμηττού': ['Δάφνη', 'στη Δάφνη', 'Dafni'], 'Μοσχάτου-Ταύρου': [['Ταύρος', 'στον Ταύρο', 'Tavros'], ['Μοσχάτο', 'στο Μοσχάτο', 'Moschato'], 'z', 1900],
};
/** The names of all of them, as they stand in an address. */
export const TOWNSHIPS = new Set(Object.values(TOWNS).flatMap((t) => (Array.isArray(t[0]) ? [t[0][0], t[1][0]] : [t[0]])));
/** [name, 'in' it, latin], or nothing for a place in the middle of nowhere. */
export function town(name, x, z) {
  const t = TOWNS[name];
  return Array.isArray(t?.[0]) ? t[+((t[2] === 'x' ? x : z) > t[3])] : t;
}
/** On the map and good for directions, but no cars go there, so nobody asks for them. */
export const SIGHTS = ['Zappeion'];

/** How a map writes the name of a place: without what comes after it, unless the name alone says nothing, as with the stations of the metro. */
export const signed = (to) => { const [name, where] = to.split(', ').map((t) => t.replace(/^(στ[ηο]ν?|στους|στα) /, '')); return where && /^(μετρό|ηλεκτρικό)$/.test(name) ? where : name; };

/** The ways a passenger asks for a place. Recordings are found by these words. */
export const asks = (to) => { const To = to[0].toUpperCase() + to.slice(1); return [`Καλησπέρα! ${To}, παρακαλώ.`, `Γεια σας, πάμε ${to};`, `${To}, όσο πιο γρήγορα γίνεται.`]; };
export const asksEn = (en) => `To ${en}, please.`;
/** The same for any other place with a name, and for an address. no: the number, 12Α as well, at: in which town, in the south. */
const ON = [[/^Ιερά Οδός$/, 'στην Ιερά Οδό'], [/^Πλατεία /, 'στην πλατεία '], [/^Πάροδος /, 'στην πάροδο '], [/^Παράδρομος Λεωφόρου /, 'στον παράδρομο της '], [/^(?=Ακτή |Παλαιά )/, 'στην '], [/^/, 'στην οδό ']];
export const asksPlace = (name, street) => { const [from, to] = ON.find(([like]) => like.test(street)); return `Καλησπέρα. ${name}, παρακαλώ. Είναι ${street.replace(from, to)}.`; };
export const asksDoor = (street, no, at) => { const to = `${street} ${no}${at ? ', ' + at : ''}`; return [`Καλησπέρα. ${to}, παρακαλώ.`, `Καλησπέρα, ${to}.`, `Καλησπέρα! Πάμε ${to};`][parseInt(no) % 3 || 0]; };
/** Whether passengers ask for a place of places.json. Nobody takes a cab to the metro, or says a name that long. */
export const goes = ([name, , kind]) => kind !== 'station' && name.length < 46;
/** What is recorded of these two, once for each place: all but the greeting, which every voice has. Which of them there are: tools/asked.ts. */
export const named = (ask) => ask.replace(/^Καλησπέρα[.,!] /, '');
/** Neither came with the game's recordings: the server makes theirs (lib/prompts.ts). */
export const unrecorded = (en) => [...DOORS, ...PLACES, ...SOUTHERN].some((d) => d[1] === en);

/** Places of these lists as places.json has them. */
function placed(nav, list) {
  const dm = (v) => Math.round(v * 10);
  return list.flatMap(([to, en, street, x, z, px, pz, ...more]) => {
    const hit = nav.nearest(x, z, 25, (e) => e.main && nav.names[e.name]?.[0] === street);
    return hit ? [[to, en, dm(hit.x), dm(hit.z), hit.e.i, dm(px), dm(pz), ...more]] : [];
  });
}
/** nav has its streets, p is places.json. Returns the places as they are now. */
export function amend(nav, p) {
  for (const [x, z] of GUARDED) { const hit = nav.nearest(x, z, 12, (e) => e.cls === 6); if (hit) hit.e.main = 0; }
  if (!p?.famous) return p;
  return { ...p, famous: [...p.famous.filter((f) => !unrecorded(f[1])), ...placed(nav, [...DOORS, ...PLACES, ...(p.towns ? SOUTHERN : [])])], addresses: p.addresses?.filter((a) => !raised(nav.edges[a[4]], a[2] / 10, a[3] / 10)) }; // nobody gets out in a tunnel or on a bridge
}
