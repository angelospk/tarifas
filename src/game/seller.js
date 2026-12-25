// The street seller at a red light: what he has, what he says and when he may come. How he walks up to the cab is in street/seller.js.
import { quiet } from './carols.js';
import { HIS } from './cast.js';

export const WARES = ['tree', 'magnet', 'dog'];
export const VOICES = HIS;
/** What he says. her: to a woman at the wheel. */
export const SAY = {
  tree: ['Δεντράκι; Τρία ευρώ. Μυρίζει πεύκο, έτσι γράφει.'],
  magnet: ['Μαγνητάκι; «Μην τρέχεις, μπαμπά». Πέντε ευρώ, κι ας μην έχετε παιδιά.'],
  her: ['Μαγνητάκι; «Μην τρέχεις, μαμά». Πέντε ευρώ, κι ας μην έχετε παιδιά.'],
  dog: ['Σκυλάκι; Δέκα ευρώ. Να έχει παρέα αυτό που έχετε πίσω.'], // every cab has one under the rear window, see cab/back.js
  tree_sold: ['Να το χαίρεστε. Μην το βγάλετε όλο από το σακουλάκι.'],
  magnet_sold: ['Καλούς δρόμους. Και σιγά, όπως λέει.'],
  dog_sold: ['Δεν μαλώνουν. Συμφωνούν σε όλα.'],
  no: ['Εντάξει. Εδώ θα είμαι, στο κόκκινο.', 'Δεν πειράζει. Το κόκκινο ξανανάβει.'],
  left: ['Καλά. Στο επόμενο κόκκινο.'],
};

const APART = 5 * 60, SOON = 60; // seconds between two visits, and from the start of a shift to the first
const PATIENT = 5; // refusals: he comes less and less often, but no less than after so many

/** Whether he may come now, or why not. ware: what he would offer, since: seconds since he was last there, refused: how often the driver said no. The rest as in carols.js. */
export function may({ ware, since, refused, ...now }) {
  if (!ware) return 'nothing to sell';
  if (now.hour < 7.5 || now.hour > 23) return 'asleep';
  if (now.rain > 0.3) return 'rain';
  if (since < APART * (1 + Math.min(refused, PATIENT)) || now.shift < SOON) return 'too soon';
  return quiet(now);
}
