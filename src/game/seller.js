// The street seller at a red light: what he has, what he says and when he may come. How he walks up to the cab is in street/seller.js.
import { quiet, RED } from './carols.js';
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

const APART = 8 * 60, SOON = 60; // seconds between two times that he asks, and from the start of a shift to the first
const PATIENT = 3; // refusals: he comes less often, but no less than after so many

/** Whether he may come now, or why not. ware: what he would offer, since: seconds since he last asked, refused: how often the driver said no, red: whether the light stays red until he is there. The rest as in carols.js. */
export function may({ ware, since, refused, red, ...now }) {
  if (!ware) return 'nothing to sell';
  if (now.hour < 7.5 || now.hour > 23) return 'asleep';
  if (now.rain > 0.3) return 'rain';
  if (since < APART * (1 + Math.min(refused, PATIENT) / 2) || now.shift < SOON) return 'too soon';
  return quiet(now, RED) || (red ? '' : 'green');
}
