// The simplest of all people, for the many of a march who are further away: which corners of the far figure (src/actors/figure.js) are left.
// Writes src/actors/throng.js. Run it again when figure.js changes: npx tsx tools/throng.mjs
import { writeFileSync } from 'node:fs';
import { far } from '../src/actors/body.js';
import { ready, thinner } from '../src/world/thin.js';

await ready;
const g = far(), { position, normal, slot, limb } = g.attributes, all = Array.from(g.index.array);
const kept = all.filter((_, i) => ![5, 6].includes(slot.getX(all[i - (i % 3)]))); // nobody there opens an umbrella
const [left] = thinner({ position, normal, slot, limb }, kept, [0.045], { normal: 1.2, slot: 0.4, limb: 0.4 });
writeFileSync(new URL('../src/actors/throng.js', import.meta.url), `// Made by tools/throng.mjs: do not edit.
/** Corners of the far figure that are enough for those in the middle of a crowd. */
export const LEFT = '${Buffer.from(Uint16Array.from(left).buffer).toString('base64')}';
`);
console.log(all.length / 3, 'triangles,', left.length / 3, 'left');
