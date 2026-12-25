// Cabs on the small map of the game's Athens, for the front page, for whoever waits and for /admin. There are two pictures of it, both made by tools/small-map.mjs:
// public/icons/athens.svg is the centre, and public/icons/south.svg all the way to Piraeus and Glyfada, for as long as the southern suburbs are open.

/** The square that each of them shows, in metres from Syntagma. */
export const BOX = { x: -5200, z: -7200, size: 11100 }, WIDE = { x: -13950, z: -7300, size: 22600 };

/** Where to put the dots, in percent of the picture. south: of the one with the southern suburbs. Cabs too close to tell apart share a dot, with their number: everybody sets off from Syntagma. */
export function dots(cabs, south = false, near = 6) {
  const out = [], box = south ? WIDE : BOX, share = (m) => Math.min(99, Math.max(1, (m / box.size) * 100));
  for (const [x, z] of cabs) {
    const dot = { x: share(x - box.x), y: share(z - box.z), n: 1 };
    // a shared dot moves to the middle of its cabs, and may meet another one there
    for (let k; (k = out.findIndex((o) => Math.hypot(o.x - dot.x, o.y - dot.y) < near)) >= 0; ) {
      const [o] = out.splice(k, 1), n = o.n + dot.n;
      dot.x = (o.x * o.n + dot.x * dot.n) / n;
      dot.y = (o.y * o.n + dot.y * dot.n) / n;
      dot.n = n;
    }
    out.push(dot);
  }
  return out;
}
/** Puts them on the map of a page of the game. Which picture it is, is up to the style sheet. */
export function put(map, cabs) {
  map.innerHTML = dots(cabs, 'south' in document.documentElement.dataset).map((d) => `<i style="left:${d.x}%;top:${d.y}%">${d.n > 1 ? d.n : ''}</i>`).join('');
}
