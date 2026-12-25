// In a file of its own, because the page asks this and must not load where all the rails are (dividers.js): that is for the workers.
/** Is one of these rails (as in city.js) between two places? */
export function between(all, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  for (const [cx, cz, ex, ez] of all.query(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz))) {
    const side = (px, pz) => dx * (pz - az) - dz * (px - ax), over = (px, pz) => (ex - cx) * (pz - cz) - (ez - cz) * (px - cx);
    if (side(cx, cz) * side(ex, ez) < 0 && over(ax, az) * over(bx, bz) < 0) return true;
  }
  return false;
}
