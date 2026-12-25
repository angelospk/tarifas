// The streets, by name, in directions: the turns that come up most are recorded whole, «Δεξιά στη Σταδίου», in every voice. Of the others only the turn is heard, and the name is read.
import { voices } from '../src/game/cast.js';
import { type Line, recordings, ways } from './spoken';
import MADE from './turns-made.json'; // which recordings came with the game, and their seconds: public/spoken, tools/street-voices.ts
import RING from './turns-ring.json'; // what comes on top round the places where shifts start
import SOUTH from './turns-south.json'; // and in the southern suburbs
import TURNS from './turns.json'; // the most common first: tools/turns.mjs

/** What a voice would misread. The map writes some names without their accent or with one too far to the left, and nobody says a number as it stands on the sign. */
const SAID: [RegExp, string][] = [
  [/25ης/, 'Εικοστής Πέμπτης'], [/34ου/, 'Τριακοστού Τετάρτου'], [/3ης/, 'Τρίτης'], [/28ης/, 'Εικοστής Ογδόης'], [/ Α['΄]/, ' Πρώτου'], [/ Β['΄]/, ' Δευτέρου'], [/&/, 'και'], [/ - /, ' '], [/Καρυάτιδων/, 'Καρυατίδων'], [/Πλούταρχου/, 'Πλουτάρχου'], [/Ντανζε/, 'Ντανζέ'], [/Χέυδεν/, 'Χέιδεν'],
  [/Αλέξανδρου/, 'Αλεξάνδρου'], [/Αδαμάντιου/, 'Αδαμαντίου'], [/Τιμoλέοντος/, 'Τιμολέοντος'], // with a Latin o on the map
], SAID_EN: [RegExp, string][] = [
  [/ II(?=[.,])/, ' the Second'], [/ I(?=[.,])/, ' the First'], [/34ou/, 'Thirty-fourth'], [/25th/, 'Twenty-fifth'], [/&/, 'and'], [/ - /, ' '], [/Mpotsari/, 'Botsari'], [/Aisxilou/, 'Aischylou'], [/Evaggel/, 'Evangel'], [/Afentoouli/, 'Afentouli'], [/Flemingk/, 'Fleming'], [/Papadopoulos Chr\./, 'Papadopoulou.'],
];
export const aloud = (text: string, tourist = false) => (tourist ? SAID_EN : SAID).reduce((t, [from, to]) => t.replace(from, to), text);
const line = (text: string, tourist: boolean): Line => {
  const read = aloud(text, tourist);
  return { el: tourist ? '' : text, en: tourist ? text : '', tourist, old: false, ...(read !== text && { aloud: read }) };
};
const lines = (turns: string[][]) => turns.flatMap(([el, en]) => [line(el, false), line(en, true)]);
/** In another order on every server: while two of them are up, after an update, they do not pay for the same one. */
export const STREETS: Line[] = lines(TURNS).map((l) => [Math.random(), l] as const).sort((a, b) => a[0] - b[0]).map((r) => r[1]);
/** Nobody records these on the server: whoever adds to them brings the recordings along. */
export const SOUTHERN: Line[] = [...new Map(lines([...SOUTH, ...RING]).map((l) => [l.el || l.en, l])).values()].filter((l) => !STREETS.some((s) => s.el === l.el && s.en === l.en));
/** The same turn without the name, for when that comes too late. Of «Συνεχίζει η Σταδίου» nothing would be left. */
const plain = (text: string) => text.toLowerCase().match(/^(.+?) (στ[ηο]ν?|onto|along) /)?.[1] || '';

type Heard = [words: string, plain: string, recording: string, secs: number];
/** What a voice has recorded of them: words, words without the name, recording, seconds. */
export async function streets(who: string): Promise<Heard[]> {
  const mine = STREETS.filter((l) => voices(l).includes(who)).map((l) => ({ ...l, by: [who] })), made = await recordings(mine), secs: Record<string, number> = MADE;
  return [
    ...mine.flatMap((l, i) => (made[i][who] ? [[l.el || l.en, plain(l.el || l.en), ...made[i][who]] as Heard] : [])),
    ...SOUTHERN.flatMap(ways).flatMap((w): Heard[] => (w.who === who && secs[w.id] ? [[w.text, plain(w.text), w.id + '.mp3', secs[w.id]]] : [])),
  ];
}
