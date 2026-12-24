// The bridges and underpasses of the centre are ready (tools/levels.mjs), but the owner has not seen them yet: until then the streets there cross in the plane, as ever.
// Set to true to have them, on every page and in the city.
import { LIFTS as ALL, PIECES as MADE } from './lifts.js';

const OPEN = false;
export const LIFTS = OPEN ? ALL : [], PIECES = OPEN ? MADE : '';
