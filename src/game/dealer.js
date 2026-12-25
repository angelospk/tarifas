// Once in a while a passenger has a GPS to sell, new and in its box, and nobody asks from where. It is the dearest thing in the game: 150 €, an evening's work and more. Whoever cannot pay it yet
// hears of it once, so that there is something to save for. Paid on the spot, and it is on the windscreen before they have finished talking (gps.js). How they bring it up: workshop.js.
import { bought, PRICES } from './bought.js';

const RIDES = 5, OFTEN = 0.5; // rides of this browser before the first of them, and how many passengers they are from then on, while it can be paid
const APART = 10 * 60, PATIENT = 4; // seconds from one to the next, and longer for each no, but no longer than after so many
const HEARD = 0.3, FROM = 40, DAY = 20 * 3600; // how many only mention it to whoever has at least so many euros, and seconds until somebody does so again

/** [Greek, English] as everywhere, though no tourist sells one. again: to whoever has refused it before, soon: who has not enough. */
export const OFFER = {
  gps: ['Έχω ένα GPS στο κουτί του. Από πού, μη με ρωτήσετε. Εκατόν πενήντα ευρώ.', "I have a GPS, still in its box. Don't ask me where from. A hundred and fifty euros."],
  again: ['Το GPS το έχω ακόμα. Εκατόν πενήντα ευρώ, όσα και πριν.', 'I still have the GPS. A hundred and fifty euros, the same as before.'],
  soon: ['Πουλάω ένα GPS, εκατόν πενήντα ευρώ. Μαζέψτε τα και θα σας βρω εγώ.', 'I sell a GPS, a hundred and fifty euros. Save up, and I will find you.'],
};
export const ANSWERS = {
  yes: [`Το παίρνω, ${PRICES.gps} €`, `I'll take it, ${PRICES.gps} €`],
  no: ['Ξέρω τον δρόμο.', 'I know the way.'],
};
export const REPLY = {
  yes: ['Το κόλλησα στο τζάμι. Απόδειξη δεν έχω, φορτιστή έχω.', 'It is on the windscreen. I have no receipt, but I have the charger.'],
  no: ['Όλοι έτσι λένε, μέχρι να πάνε στο Περιστέρι.', 'They all say so, until they go to Peristeri.'],
};
/** As they get out: what else it can do. */
export const DONE = ['Χωρίς πελάτη, του δείχνετε εσείς στον χάρτη πού να σας πάει.', 'Without a passenger, you show it on the map where to take you.'];
export const TAKE = /(^| )(παιρνω|παρω|κολλ\S*|δωσ\S*|φερ\S*|αγορα\S*)( |$)/; // that is a yes as well
/** All of it that is said aloud, for whoever records it. */
export const LINES = [...Object.values(OFFER), ...Object.values(REPLY), DONE];

/** Who they are, for those who talk to them: one for each voice. As PEOPLE in tales.js. */
export const DEALERS = [
  { is: 'stavros', name: 'Τάκης', about: 'sells things out of a sports bag round Monastiraki: phones, watches, today a GPS. Friendly, always about to leave, never says where anything comes from',
    facts: ['says that all of it fell off a lorry, and then that he is joking', 'gives a guarantee until the corner', 'has three phones and answers none of them', 'knows the way everywhere and sells GPS', 'once sold a man his own umbrella'] },
  { is: 'miltiadis', name: 'κύριος Λευτέρης', about: 'an elderly dealer in everything second hand from the flea market in Monastiraki, slow and dignified, speaks of a cheap GPS as if it were an antique',
    facts: ['calls everything he sells a rare piece', 'had a shop until the rent went up, now the shop is his bag', 'does not haggle, it tires him', 'has never used a GPS, he asks at kiosks', 'keeps his money in a book about Byzantium'] },
  { is: 'anna', name: 'Βίκυ', about: 'sells gadgets that arrive in large boxes from a cousin in Rotterdam, quick, businesslike, talks in special offers',
    facts: ['her cousin has never explained what he does', 'sold twelve air fryers in her own block of flats', 'calls it a start-up when her mother asks', 'gets lost in Kypseli every time, without a GPS', 'takes cards as well, she says, but the machine is always charging'] },
  { is: 'chrysa', name: 'κυρία Σούλα', about: 'an elderly lady who sells what her nephew leaves in her flat, polite, unhurried, impossible to refuse',
    facts: ['the nephew is in import, more she does not ask', 'offers a biscuit with every purchase', 'has a price list written behind an icon', 'thinks that the woman in the GPS is a real person and pities her', 'was a cashier for thirty years and counts faster than anybody'] },
];

/** What a passenger who has just got in has for the driver, or undefined: { part, soon: they only mention it }. luck: from 0 to 1. */
export function sells({ money, done, now, tourist, luck }, has = bought) {
  if (tourist || done < RIDES || has.has.has('gps')) return undefined;
  if (money < PRICES.gps) return money >= FROM && luck < HEARD && has.since('gps', now) > DAY ? { part: 'gps', soon: true } : undefined;
  return luck < OFTEN && has.since('dealer', now) > APART * (1 + Math.min(has.refused(['gps']), PATIENT)) ? { part: 'gps' } : undefined;
}
