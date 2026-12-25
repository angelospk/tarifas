// He who washes windscreens at a red light: he has begun before he asks, and finishes whatever the answer is. Only the euro depends on it. When he may come, what he says and how his hand goes.
// How he walks up to the cab is in street/washer.js, and the foam on the glass in cab/soap.js.
import { quiet } from './carols.js';
import { HIS } from './cast.js';

export const COIN = 1;
export const VOICES = HIS;
export const SAY = {
  ask: ['Να το καθαρίσω;'], // most of it is under foam by then
  more: ['Πάλι λέρωσε.'], // to somebody whose windscreen he has washed before
  no: ['Σωστά. Μισό λεπτό να τελειώσω.', 'Μάλιστα. Να βγάλω μόνο τους αφρούς.'], // and goes on
  yes: ['Ευχαριστώ. Τώρα φαίνεται και το κόκκινο.'],
  after: ['Έτοιμο αυτό που δεν θέλατε.'],
  late: ['Έτοιμο. Σκεφτείτε το και μου λέτε.'],
  green: ['Πράσινο είναι. Τι περιμένετε;'], // nobody could see it through the foam
  left: ['Τα υπόλοιπα στο επόμενο κόκκινο.'],
};
/** What the driver can say to him: the yes and the no. */
export const ANSWERS = [`Αφού αρχίσατε, ${COIN} €`, 'Όχι, ευχαριστώ'];

const APART = 7 * 60, SOON = 60; // seconds between two visits, and from the start of a shift to the first
const CALM = { ride: 8, left: 90, hailer: 25 }; // see carols.js: he needs less than the others do, because he does not wait until anybody has time for him
const PATIENT = 3; // refusals: he comes less often, but no less than after so many

/** Whether he may come now, or why not. since: seconds since he was last there, refused: how often the driver said no, red: whether the cab will still be waiting when he is done. The rest as in carols.js. */
export function may({ money, since, refused, red, ...now }) {
  if (money < COIN) return 'no money';
  if (now.hour < 7.5 || now.hour > 23) return 'asleep';
  if (now.rain > 0.05) return 'rain does it';
  if (since < APART * (1 + Math.min(refused, PATIENT) / 2) || now.shift < SOON) return 'too soon';
  return quiet(now, CALM) || (red ? '' : 'green');
}

/** Where his tool is, in metres on the glass as its shader counts them (cab/glass.js), from the driver's lower corner: [seconds, across, up, what it does on the way there].
 *  First the sponge, up and down from the driver's side to the other one, then the rubber, each time from the top to the bottom. The first strip that is clear again is the one before the driver's eyes. */
const WAY = [
  [0, 0.22, 0.05, 'soap'], [0.42, 0.24, 0.72, 'soap'], [0.56, 0.54, 0.72, 'soap'], [0.96, 0.52, 0.06, 'soap'], [1.1, 0.84, 0.06, 'soap'], [1.5, 0.82, 0.72, 'soap'], [1.64, 1.13, 0.72, 'soap'], [2.04, 1.15, 0.05, 'soap'],
  [2.5, 0.24, 0.78, 'air'], [3.15, 0.22, 0.015, 'wipe'], [4.05, 0.23, 0.05, 'rest'],
  [4.35, 0.55, 0.78, 'air'], [4.88, 0.53, 0.015, 'wipe'], [5.14, 0.85, 0.78, 'air'], [5.67, 0.84, 0.015, 'wipe'], [5.93, 1.15, 0.78, 'air'], [6.46, 1.15, 0.015, 'wipe'],
];
/** When he asks, and when he is done. */
export const ASKS = 3.25, DONE = WAY.at(-1)[0];
/** t seconds after he began: { x, y, off: how far from the glass, from 0 to 1, does: 'soap', 'wipe', or something else on the way to the next strip }. */
export function hand(t) {
  const k = WAY.findIndex(([at]) => at > t);
  if (k < 0) return { x: WAY.at(-1)[1], y: WAY.at(-1)[2], off: 0, does: 'rest' };
  const [t0, x0, y0] = WAY[Math.max(k - 1, 0)], [t1, x1, y1, does] = WAY[k], u = t1 > t0 ? Math.max(0, (t - t0) / (t1 - t0)) : 1, e = does === 'soap' ? u : u * u * (3 - 2 * u);
  return { x: x0 + (x1 - x0) * e, y: y0 + (y1 - y0) * e, off: does === 'air' ? Math.sin(Math.PI * u) : 0, does };
}
