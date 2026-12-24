// Who is on duty round the National Garden, where and when. No picture in here: that is in guards.js.
const OUT = Math.PI + 0.14, IN = 0.14; // out of the gates on the east side, and in from the pavement opposite
/** Where they stand: [who, x, z, heading, what they carry, or wear on the head]. The crews are there from the morning news to the late one. */
export const STAFF = [
  ['police', 485.7, 197.4, OUT, 'copcap'], ['police', 481.6, 241.8, OUT, 'copcap'], ['police', 470.2, 228, IN, 'copcap'], ['police', 465, 338.6, OUT, 'copcap'],
  ['soldier', 480.6, 262.2, OUT, 'beret'],
  ['press', 470.1, 219, IN, 'lens', 'hold'], ['press', 472.4, 219.7, OUT, 'mike', 'hold'], ['press', 468.8, 217.2, 0.5, 'phone', 'hold'],
  ['press', 471.4, 211, IN + 0.1, 'lens', 'hold'], ['press', 470, 213, 1.2, null, null], ['press', 469.6, 208.6, 0.2, 'zoom', 'hold'],
];
export const NEWS = [7.4, 23.6]; // from when until when there is somebody to broadcast to
export const STEPS = [[469.6, 210.1, 0.5]]; // what a photographer climbs on to see over the hedge
