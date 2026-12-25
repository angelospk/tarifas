/** Something to paint on: beside the page, or on the page itself in a browser that has no canvas for workers. */
export function easel(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}
