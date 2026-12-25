// Now and then a passenger owns a workshop, hears what is wrong with the cab and offers to put it right: brakes that hold better, or tyres for the rain. Whoever says yes
// pays when they get there, and drives with it from then on (cab/drive.js). They only offer what the driver can pay.
import { bought, NAMES } from './bought.js';
import { plain } from './refuse.js';

export const PARTS = ['brakes', 'tyres'];
const RIDES = 4, OFTEN = 0.5; // rides of this browser before the first of them, and how many passengers they are from then on, while there is something to offer
const APART = 12 * 60, PATIENT = 3; // seconds from one to the next, and longer for each no, but no longer than after so many
const SOONEST = 14, LATEST = 40, LAST = 75, NEAR = 260; // seconds into the ride when they speak up at the earliest, without any braking, and when they let it be; metres before the end where it is too late for it
const HEARS = 40; // seconds for which a yes or a no is one to that
const HARD = -4.5; // m/s² of braking that one feels in the back

/** What they say: [Greek, English] as everywhere, though no tourist owns a workshop here. wet: on a wet road. */
export const OFFER = {
  brakes: ['Τρίζουν τα φρένα σας. Έχω συνεργείο. Σαράντα ευρώ και στρώνουν.', 'Your brakes squeal. I own a workshop. Forty euros and they are fine.'],
  tyres: ['Τα λάστιχά σας είναι για καλοκαίρι. Έχω συνεργείο. Εξήντα ευρώ και σας βάζω βροχής.', 'You have summer tyres. I own a workshop. Sixty euros and I put on some for the rain.'],
  wet: ['Γλιστράτε. Έχω συνεργείο. Εξήντα ευρώ και σας βάζω λάστιχα βροχής.', "You're sliding. I own a workshop. Sixty euros and I put on tyres for the rain."],
};
export const ANSWERS = {
  yes: ['Εντάξει, κάντε τα.', 'All right, do it.'],
  no: ['Άλλη φορά.', 'Another time.'],
};
export const REPLY = {
  yes: ['Τα εργαλεία τα έχω μαζί. Φτάνουμε και σας τα φτιάχνω.', 'I have my tools with me. We get there and I do it.'],
  no: ['Όπως θέλετε. Κρατάτε αποστάσεις.', 'As you like. Keep your distance.'],
};
/** As they get out: it is done. */
export const DONE = {
  brakes: ['Έτοιμα τα φρένα. Πατάτε ελαφρά, τώρα πιάνουν.', 'The brakes are done. Go easy on them, now they bite.'],
  tyres: ['Έτοιμα τα λάστιχα. Τώρα ας βρέξει.', 'The tyres are done. Now let it rain.'],
};
/** All of it that is said aloud, for whoever records it. */
export const LINES = [...Object.values(OFFER), ...Object.values(REPLY), ...Object.values(DONE)];

/** Who they are, for those who talk to them: one for each voice. As PEOPLE in tales.js. */
export const OWNERS = [
  { is: 'stavros', name: 'Μάριος', about: 'a young mechanic with a small workshop of his own, on foot because his own car is being repaired, calm, listens to engines more than to people',
    facts: ['took over the workshop from his uncle, with the uncle still in it', 'sings along with drills, and only then', 'his own car has been waiting for a part for two months', 'can tell a car by its horn', 'a customer pays him in tomatoes'] },
  { is: 'miltiadis', name: 'κύριος Θόδωρος', about: 'an elderly mechanic who has had the same workshop for forty years, blunt, thinks that nobody looks after a car any more',
    facts: ['closes at four and tells nobody why', 'has a calendar on the wall from 1994 because he likes the picture', 'three taxi drivers owe him money and all three wave at him', 'never drives, he says he knows too much', 'keeps every spare part, just in case'] },
  { is: 'anna', name: 'Ρένα', about: 'a young mechanic with a workshop of her own, quick and practical, used to people asking her where the mechanic is',
    facts: ['learnt it on the moped of her brother, without telling him', 'eats her lunch in whichever car has the best seats', 'has a customer who only trusts her with the horn', 'hears a loose bolt from the other side of the street', 'her hands never get quite clean before a wedding'] },
  { is: 'chrysa', name: 'κυρία Φωτεινή', about: 'an elderly woman who has run a workshop since her husband retired from it, and runs it better, dry, sure of herself',
    facts: ['her husband brings the coffee now', 'can guess the mileage from how a door closes', 'has never lost a screw, she says', 'writes every bill by hand, in capitals', 'sends the inspector away with a slice of cake'] },
];

/** What a passenger who has just got in could offer, or undefined. good: the cab brakes as well as it could already, luck: from 0 to 1. */
export function could({ money, done, now, tourist, good, luck }, has = bought) {
  if (tourist || done < RIDES || luck > OFTEN || has.since('mechanic', now) < APART * (1 + Math.min(has.refused(PARTS), PATIENT))) return undefined;
  return has.next(good ? ['tyres'] : PARTS, money);
}

const YES = /^(ναι|αμε|(ε)?νταξει|οκ|οκει|ok|okay|yes|yeah|sure|φυσικα|βεβαι\S*|αντε|καλα|ωραια|τελεια|συμφων\S*|καν\S*|φτιαξ\S*|φτιαχ\S*|βαλ\S*|αλλαξ\S*|παμε|ελα|γιατι οχι|(το|τα|τισ) θελω)( |$)/, NO = /(^| )(οχι|μπα|δεν|δε|μη|μην|αλλη φορα|αστ[οα]|ασ[ετ]\S*|αφησ\S*|ακριβ\S*|no|nope|not)( |$)|^ευχαριστω/;
/** What the driver makes of it, in their own words: true, false, or undefined if it is neither. */
export function agrees(text) {
  const t = plain(text);
  if (!t || t.split(' ').length > 8 || /[;?]\s*$/.test(text) || /(^| )(αν|αλλα|if|but)( |$)/.test(t)) return undefined;
  return YES.test(t) && !NO.test(t.replace(/^γιατι οχι/, '')) ? true : NO.test(t) ? false : undefined;
}

/** Whether a passenger may bring something up now: nobody speaks or is about to, and nothing else is going on. */
export const open = (f, R) => f.hush <= -1 && !(f.asking || f.queue.length || f.turning || f.refusal.step || R.quits || R.out || R.waiting || f.talk.busy || f.g.onair?.soon);

/** Part of Fares: asks once in a ride. R.repair: { part, at: when they asked, yes }. */
export class Workshop {
  constructor(fares) {
    this.f = fares;
  }
  /** Somebody has got in: is it one of them? */
  board(R) {
    const { f } = this, { clock, car } = f.g, part = could({ money: f.money, done: f.done, now: clock.now, tourist: R.tourist, good: car.tune.brake > 1, luck: Math.random() });
    if (part) R.repair = { part };
  }
  /** Whether this passenger still has that to say: small talk comes after it. d: metres to the destination. */
  waits(R, d) {
    return !!R.repair && !R.repair.at && d > NEAR && R.t < LAST;
  }
  update(R, d) {
    if (!this.waits(R, d)) return;
    const { f } = this, { car, weather } = f.g;
    if (car.accel < HARD && R.t > SOONEST - 6) R.repair.felt = true; // now they have a reason
    if (R.t < (R.repair.felt ? SOONEST : LATEST) || !open(f, R)) return;
    this.offer(R, weather.wet > 0.4);
  }
  offer(R, wet) {
    const { f } = this, { part } = R.repair;
    R.repair.at = R.t;
    bought.call('mechanic', f.g.clock.now);
    f.say(...OFFER[part === 'tyres' && wet ? 'wet' : part]);
    R.ask = [true, false].map((yes) => [ANSWERS[yes ? 'yes' : 'no'], [REPLY[yes ? 'yes' : 'no']], 0, () => this.agreed(R, yes)]);
    R.openAt = Math.max(R.openAt || 0, R.t + 25); // no other subject right after it
  }
  /** The driver has said something: was it the answer? Whoever talks to their passengers does not look for a button. */
  hears(R, text) {
    const { at, yes } = R.repair || {}, says = at && yes === undefined && R.t - at < HEARS ? agrees(text) : undefined;
    if (says === undefined) return false;
    this.f.say(...REPLY[says ? 'yes' : 'no']);
    this.agreed(R, says, 'voice');
    return true;
  }
  agreed(R, yes, by) {
    const { part } = R.repair;
    R.repair.yes = yes;
    if (!yes) bought.no(part);
    this.f.g.record.note('mechanic', { part, yes, ...(by && { by }) });
  }
  /** They are there, and have paid: now it is done. What they say then, or null. */
  arrive(R) {
    const { f } = this, { part, yes } = R.repair || {};
    if (!yes || !f.buy(part, NAMES[part])) return null;
    f.g.record.note('repaired', { part });
    return DONE[part];
  }
  /** They have got out. */
  end(R) {
    if (R.repair?.at && R.repair.yes === undefined) this.f.g.record.note('mechanic', { part: R.repair.part, yes: false, late: true });
  }
}
