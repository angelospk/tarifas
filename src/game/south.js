// Where the southern suburbs begin, Piraeus to Glyfada. Further north everything is as it is without them.
const WEST = -4170, NORTH = 750, EDGE = 2930; // metres: from here on something is different when they are there (sheets.test.js)
/** Metres from a place to the southern suburbs, 0 inside them. */
export const away = ({ x, z }) => Math.min(Math.hypot(Math.max(0, x - WEST), Math.max(0, NORTH - z)), Math.max(0, EDGE - z));
/** How far a place is from the border, on either side of it. */
export const border = (p) => away(p) || Math.hypot(Math.max(0, WEST - p.x), Math.max(0, p.z - EDGE));
