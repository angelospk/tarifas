// Photographed surfaces (CC0, from ambientCG and Poly Haven), packed by tools/photo-pack.py into the same
// layered layout as the painted ones: colour in one array; normal xy, roughness and height in the other.
import * as THREE from 'three';
import { LEVEL, LEVELS, SMALL } from '../level.js';
import { load } from '../files.js';
import { breathe } from '../breathe.js';

const { tile: N = 1024, sheet: MOST = Infinity } = LEVELS[LEVEL];
const GROUND = ['asphalt', 'walk', 'ped', 'grass', 'forest', null, null, 'rock', 'plain', 'kerb', 'asphalt_cracked', 'asphalt_worn'];
const WALL = ['roughcast', 'stucco', 'plaster_cracked', 'plaster_mottled', 'weathered', 'ruined', 'concrete', 'marble_slabs', 'marble', 'travertine', 'granite', 'shutter', 'wood', 'tiles', 'roof'];
/** Metres covered by one photograph. */
export const GROUND_SIZE = [2.2, 2.4, 2.0, 2.0, 3.2, 5, 9, 4.3, 2.6, 1.1, 3.0, 2.4];
export const WALL_SIZE = [2.4, 2.0, 2.6, 2.6, 3.0, 2.4, 2.7, 1.9, 1.5, 1.3, 0.9, 2.0, 1.0, 2.5, 3.0];

async function pixels(name) {
  const r = await load(`photo/${SMALL ? '512/' : ''}${name}.jpg`, 'blob'); // JPEG: larger than AVIF, but opened several times faster
  const b = await createImageBitmap(r, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const g = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true });
  await breathe();
  g.drawImage(b, 0, 0, N, N);
  b.close();
  return new Uint32Array(g.getImageData(0, 0, N, N).data.buffer);
}

/** A picture no wider than this machine should have to keep. */
export function fit(image) {
  if (image.width <= MOST) return image;
  const c = document.createElement('canvas');
  c.width = MOST;
  c.height = Math.round((image.height * MOST) / image.width);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(image, 0, 0, c.width, c.height);
  image.close?.();
  return c;
}

/** Ground layers that come as photographs. */
export const photographed = (l) => !!GROUND[l];

async function stack(kind, names, painted) {
  const S = N * N, L = names.length;
  const col = new Uint32Array(S * L), mat = new Uint32Array(S * L);
  await Promise.all(names.map(async (n, l) => {
    if (n) {
      const [c, m] = await Promise.all([pixels(`${kind}_${n}`), pixels(`${kind}_${n}_m`)]);
      return col.set(c, l * S), mat.set(m, l * S);
    }
    // layers without a photograph keep the painted picture, enlarged
    const P = 512, k = P * P, z = N / P;
    const c = new Uint32Array(painted.map.image.data.buffer, l * k * 4, k), m = new Uint32Array(painted.mat.image.data.buffer, l * k * 4, k);
    for (let y = 0; y < N; y++, await breathe()) for (let x = 0; x < N; x++) (col[l * S + y * N + x] = c[Math.floor(y / z) * P + Math.floor(x / z)]), (mat[l * S + y * N + x] = m[Math.floor(y / z) * P + Math.floor(x / z)]);
  }));
  // heights come three to a picture and go into alpha
  await Promise.all(Array.from({ length: Math.ceil(L / 3) }, async (_, i) => {
    const h = await pixels(`${kind}_h${i}`);
    for (let q = 0; q < 3; q++, await breathe()) {
      const l = i * 3 + q;
      if (l < L && names[l]) for (let k = 0, o = l * S; k < S; k++, o++) mat[o] = (mat[o] & 0xffffff) | (((h[k] >> (8 * q)) & 255) << 24);
    }
  }));
  return { map: layers(col, L, true), mat: layers(mat, L, false) };
}

function layers(data, L, srgb) {
  const t = new THREE.DataArrayTexture(new Uint8Array(data.buffer), N, N, L);
  t.format = THREE.RGBAFormat;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  t.onUpdate = () => ((t.image.data = null), (t.onUpdate = null)); // the card has it now
  return t;
}

/** Everything the photographed look needs, or null for the painted look. */
export async function loadPhotos(painted) {
  const [ground, wall] = await Promise.all([stack('g', GROUND, painted), stack('w', WALL)]);
  return { ground, wall };
}

async function picture(name, colour) {
  const b = await createImageBitmap(await load(`photo/${name}.avif`, 'blob'), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const t = new THREE.Texture(fit(b));
  t.flipY = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Clouds from a photographed sky: r how solid, g how bright (square root). One turn across, horizon to zenith. */
export async function cloudPhoto() {
  const t = await picture('clouds', false);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Graffiti, posters, stains and litter: 8 x 8 cells, counted from the top left (tools/photo-decals.py). */
export const streetSheet = () => picture('decals', true);

/** Sprays of photographed leaves: 0 bitter orange, 1 broad-leaved trees (tools/photo-leaves.py). */
export const leafPhotos = () => Promise.all([picture('leaf0', true), picture('leaf1', true)]);
