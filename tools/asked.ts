// Where passengers want to go besides the places that everybody knows: the hotels, theatres and museums of the map, and some of its addresses. All of it is recorded, name and all,
// or whoever drives hears a «Καλησπέρα» and nothing else. The recordings come with the game (tools/street-voices.ts), and tools/pieces.mjs puts only what has one on the map.
// A place is recorded in two of the four voices, a man's and a woman's, and an address in one: there are 55,000 of them, and nobody ever drives to all.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { type Line } from '../lib/spoken';
import { aloud } from '../lib/streets';
import { asksDoor, asksPlace, goes, named, town } from '../src/game/doors.js';

const DOORS = { centre: [60, 200], south: [40, 120] }; // for each voice: in through streets, and in all
const PAIRS = [['stavros', 'chrysa'], ['miltiadis', 'anna']], VOICES = PAIRS.flat();

/** How a name is said that is not said as it is written. */
const NAMES: Record<string, string> = {
  '104 εκατοντέσσερα': 'Εκατόν τέσσερα', 'J.K': 'Τζέι Κέι', 'O&B Athens Boutique Hotel': 'O and B Athens Boutique Hotel', 'BIOS Πολυχώρος': 'Βίος, Πολυχώρος', '18 Micon str': 'Eighteen Micon Street', 'NLH Kerameikos': 'N L H Kerameikos',
  'Attis [νέοςχώρος]': 'Άττις, νέος χώρος', '8 Downtown': 'Eight Downtown', 'Athens 21': 'Athens Twenty-one', '360 degrees hotel': 'Three sixty degrees hotel', '14 reasons why': 'Fourteen reasons why', '44 Athens': 'Forty-four Athens', 'MET34': 'Met Thirty-four',
  'Διδασκαλείο Ξένων Γλωσσών ΕΚΠΑ (2ο κτήριο)': 'Διδασκαλείο Ξένων Γλωσσών, δεύτερο κτήριο', 'Άλφα.Ιδέα': 'Άλφα Ιδέα', 'ΒΟΞ': 'Βοξ', 'Θέατρο art 63': 'Θέατρο Αρτ εξήντα τρία', 'Ιστορικό Υφαντουργείο ΣΕΝ': 'Ιστορικό Υφαντουργείο Σεν', 'ΙNOH': 'Ινώ',
  'Θεατρική Σκηνή Α. Αντωνίου': 'Θεατρική Σκηνή Αντωνίου', 'ΤΕΣΣΕΡΙΣ ΕΠΟΧΕΣ ΓΙΑΝΝΗΣ ΜΟΡΤΖΟΣ': 'Τέσσερις Εποχές, Γιάννης Μόρτζος', 'Neapolis 1897': 'Neapolis Eighteen Ninety-seven', 'Μουσείο Ηρακλειδών (Παράρτημα)': 'Μουσείο Ηρακλειδών, το παράρτημα',
  'Γεν. Νοσ. "Αλεξάνδρα" (Εξωτερικά Ιατρεία)': 'Νοσοκομείο Αλεξάνδρα, στα εξωτερικά ιατρεία', 'Αθλητικό κέντρο Ν. Σαργκάνης - Ι. Μπέριος': 'Αθλητικό κέντρο Σαργκάνης Μπέριος', 'Μουσείο ΕΑΜικής Εθνικής Αντίστασης': 'Μουσείο Εαμικής Εθνικής Αντίστασης',
  'BE MY GUEST ATHENS': 'Be My Guest Athens', 'URBAN VILLAS AND SUITES': 'Urban Villas and Suites', 'ΠΕΙΡΑΙΩΣ 131': 'Πειραιώς εκατόν τριάντα ένα', 'ΘΕΑΤΡΟ': 'Θέατρο', 'ΕΜΠΟΡΙΚΟΝ': 'Εμπορικόν', 'ΦΙΛΙΠ': 'Φίλιπ', 'ΣΙΔΗΡΟΔΡΟΜΙΚΟ ΜΟΥΣΕΙΟ ΟΣΕ': 'Σιδηροδρομικό Μουσείο του Οσέ', '1ο Δημοτικό Στάδιο Γλυφάδας': 'Πρώτο Δημοτικό Στάδιο Γλυφάδας',
  'Α΄ Δημοτικό Στάδιο Αργυρούπολης': 'Πρώτο Δημοτικό Στάδιο Αργυρούπολης', 'Πανεπιστήμιο Πειραιώς - κτήριο Γρ.Λαμπράκη': 'Πανεπιστήμιο Πειραιώς, κτήριο Γρηγορίου Λαμπράκη', "Mitsis N'U Piraeus Port": 'Mitsis New Piraeus Port', 'GLS Boutique Πρίαμος': 'G L S Boutique Πρίαμος',
  'Διατηρητέο Σταυροπούλου 15': 'Διατηρητέο Σταυροπούλου δεκαπέντε', 'AboV Athens': 'Above Athens', 'athensdot': 'Athens dot', 'Θέατρο Badminton': 'Θέατρο Μπάντμιντον', 'Αμφιθέατρο «Μιλτιάδης Έβερτ»': 'Αμφιθέατρο Μιλτιάδης Έβερτ',
}, STREETS: Record<string, string> = { Δοντα: 'Δοντά', Ευπομπου: 'Ευπόμπου', Νερη: 'Νέρη', Φλαμαριων: 'Φλαμαριόν', Λιθακιας: 'Λιθακιάς', 'Καραολή - Δημητρίου': 'Καραολή και Δημητρίου' };
const capital = (w: string) => w[0] + w.slice(1).toLowerCase(), greek = /^\p{Script=Greek}/u;
const said = (name: string) => NAMES[name] ?? name.replace(/ \([^)]*\)$|, (Autograph|Curio) Collection.*$|["«»…]/g, '').replace(/ [–/] /g, ', ').replace(/ - /g, ' ').replace('&', greek.test(name) ? 'και' : 'and').replace(/(?<![\p{L}'])\p{Lu}{3,}(?!\p{L})/gu, capital);

const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/${f}.json`, import.meta.url), 'utf8')), sheet = (n: string) => ({ graph: read(`${n}/graph`), places: read(`${n}/places`), stops: read(`${n}/stops`) });
/** Always the same order, whatever comes to the map or goes: what stays keeps its recording. */
const by = (text: string) => parseInt(createHash('sha1').update(text).digest('hex').slice(0, 8), 16);

/** What has to be there, each line with the voices that say it. */
export async function asked(): Promise<Line[]> {
  Object.assign(globalThis, { localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false }), location: new URL('http://localhost/?q=light') }); // some of what is read here thinks it is in a page
  const { Nav } = await import('../src/game/nav.js'), { both } = await import('../src/game/sheets.js'), { called } = await import('../src/game/way.js');
  const { graph, places } = both(sheet('map'), sheet('south')), nav = new Nav().read(graph, places) as any, line = (text: string, read: string, voices: string[]): Line => ({ el: text, en: '', tourist: false, old: false, by: voices, ...(read !== text && { aloud: read }) });

  const names = new Map<string, Line>();
  for (const l of nav.places.landmarks.filter(goes)) {
    const [street] = called(nav.names[l[3]]), text = named(asksPlace(l[0], street));
    names.set(text, line(text, aloud(named(asksPlace(said(l[0]), STREETS[street] ?? street))), PAIRS[by(l[0]) % 2]));
  }

  type Door = { text: string; big: boolean; south: boolean };
  const doors = new Map<string, Door | null>();
  for (const [name, no, x, z, e, , , , t] of nav.places.addresses) {
    const [street] = nav.names[name], at = town(nav.towns?.[t], x / 10, z / 10)?.[1], south = t !== undefined;
    if (!/^\d{1,3}$/.test(no) || !/^[Α-ΩΆΈΉΊΌΎΏα-ωάέήίόύώϊϋΐΰ ]{4,}$/.test(street) || !street.split(' ').every((w: string) => w.length < 4 || /[άέήίόύώΐΰΆΈΉΊΌΎΏ]/.test(w)) || /^(Πλατεία|Παράδρομος) /.test(street) || (south && !at)) continue; // names that no voice reads right, and those that need another word before them
    const text = named(asksDoor(street, no, at));
    doors.set(text, doors.has(text) ? null : { text, big: nav.edges[e].cls < 4, south }); // two of the same name: nobody would know which
  }
  const all = [...doors.values()].filter((d) => d !== null).map((d) => [by(d.text), d] as const).sort((a, b) => a[0] - b[0]).map((r) => r[1]), some = new Map<string, string>();
  for (const south of [false, true]) {
    const here = all.filter((d) => d.south === south), [big, every] = DOORS[south ? 'south' : 'centre'];
    for (const [v, who] of VOICES.entries()) {
      const mine = here.filter((_, i) => i % VOICES.length === v), first = mine.filter((d) => d.big).slice(0, big);
      for (const d of [...first, ...mine.filter((d) => !first.includes(d)).slice(0, every - big)]) some.set(d.text, who);
    }
  }
  return [...names.values(), ...[...some].map(([text, who]) => line(text, aloud(text), [who]))];
}
