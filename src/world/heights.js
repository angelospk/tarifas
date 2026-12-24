// The ground of a whole sheet of the map, in steps (inSteps in ../breathe.js): each of these in one go would hold up the picture on a phone.

/** Heights in metres from those in the file, which are tenths. */
export function* metres(tenths) {
  const out = new Float32Array(tenths.length);
  for (let k = 0; k < out.length; k++) {
    out[k] = tenths[k] / 10;
    if (k % 50000 === 49999) yield;
  }
  return out;
}

/** What BufferGeometry.computeVertexNormals does, for one set of points and several lists of triangles between them. */
export function* normals(at, lists) {
  const out = new Float32Array(at.length);
  for (const list of lists) {
    for (let k = 0; k < list.length; k += 3) {
      const a = list[k] * 3, b = list[k + 1] * 3, c = list[k + 2] * 3;
      const x1 = at[c] - at[b], y1 = at[c + 1] - at[b + 1], z1 = at[c + 2] - at[b + 2];
      const x2 = at[a] - at[b], y2 = at[a + 1] - at[b + 1], z2 = at[a + 2] - at[b + 2];
      const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2;
      for (const v of [a, b, c]) (out[v] += x), (out[v + 1] += y), (out[v + 2] += z);
    }
    yield;
  }
  for (let v = 0; v < out.length; v += 3) {
    const l = Math.hypot(out[v], out[v + 1], out[v + 2]) || 1;
    (out[v] /= l), (out[v + 1] /= l), (out[v + 2] /= l);
    if (v % 60000 === 0) yield;
  }
  return out;
}
