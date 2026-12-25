// Opens the photographs of photo.js and lays them one over the other, away from the page: at full size that is a hundred megabytes of dots.
import { breathe } from '../breathe.js';
import { easel } from './easel.js';

async function dots(blob, N) {
  const b = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const g = easel(N, N).getContext('2d', { willReadFrequently: true });
  await breathe();
  g.drawImage(b, 0, 0, N, N);
  b.close();
  return new Uint32Array(g.getImageData(0, 0, N, N).data.buffer);
}

/** N: pixels across. shots: for each layer its colour and its relief, or nothing: then it keeps what is painted, enlarged. high: the heights, three layers to a picture. faces: more layers, or null for one that did not come. */
export async function photos(N, painted, shots, high, faces) {
  const S = N * N, L = shots.length, all = L + faces.length, col = new Uint32Array(S * all), mat = new Uint32Array(S * all);
  await Promise.all([
    ...shots.map(async (files, l) => {
      if (files) {
        const [c, m] = await Promise.all(files.map((f) => dots(f, N)));
        return col.set(c, l * S), mat.set(m, l * S);
      }
      if (!painted) return;
      const P = painted.map.size, k = P * P, z = N / P;
      const c = new Uint32Array(painted.map.data.buffer, l * k * 4, k), m = new Uint32Array(painted.mat.data.buffer, l * k * 4, k);
      for (let y = 0; y < N; y++, await breathe()) for (let x = 0; x < N; x++) {
        const from = Math.floor(y / z) * P + Math.floor(x / z), to = l * S + y * N + x;
        (col[to] = c[from]), (mat[to] = m[from]);
      }
    }),
    ...faces.map(async (files, i) => {
      const l = L + i;
      try {
        const [c, m] = await Promise.all(files.map((f) => dots(f, N)));
        col.set(c, l * S), mat.set(m, l * S);
      } catch {
        col.fill(0xffbcbcbc, l * S, (l + 1) * S), mat.fill(0xffd88080, l * S, (l + 1) * S);
      }
    }),
  ]);
  await Promise.all(high.map(async (file, i) => {
    const h = await dots(file, N);
    for (let q = 0; q < 3; q++, await breathe()) {
      const l = i * 3 + q;
      if (shots[l]) for (let k = 0, o = l * S; k < S; k++, o++) mat[o] = (mat[o] & 0xffffff) | (((h[k] >> (8 * q)) & 255) << 24);
    }
  }));
  return { map: new Uint8Array(col.buffer), mat: new Uint8Array(mat.buffer) };
}
