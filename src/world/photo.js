// Photographed surfaces (CC0, from ambientCG and Poly Haven), packed by tools/photo-pack.py into the same
// layered layout as the painted ones: colour in one array; normal xy, roughness and height in the other.
import * as THREE from 'three';
import { LEVEL, LEVELS } from '../level.js';
import { load, whole } from '../files.js';
import { ask } from './painter.js';

const { tile, walls, sheet: MOST = Infinity } = LEVELS[LEVEL];
/** Megabits a second, by what the page itself has come with: less than the line gives, as that much is hardly enough to get up to speed. Infinity if it came from the browser's own store. */
export const MBPS = (() => {
  const all = (globalThis.performance?.getEntriesByType?.('resource') || []).filter((e) => e.transferSize > 0 && /\.js/.test(e.name)), sum = (f) => all.reduce((n, e) => n + f(e), 0);
  const bytes = sum((e) => e.transferSize), ms = Math.max(...all.map((e) => e.responseEnd)) - Math.min(...all.map((e) => e.startTime));
  return bytes > 3e5 && ms > 0 ? (bytes * 8) / 1000 / ms : Infinity;
})();
/** Pixels across. All of them are sixteen megabytes, and the small ones four: on a slow line that is the difference between a street and a closed tab. */
const N = tile ?? (MBPS < 7 ? 512 : 1024);
const GROUND = ['asphalt', 'walk', 'ped', 'grass', 'forest', null, null, 'rock', 'plain', 'kerb', 'asphalt_cracked', 'asphalt_worn'];
const WALL = ['roughcast', 'stucco', 'plaster_cracked', 'plaster_mottled', 'weathered', 'ruined', 'concrete', 'marble_slabs', 'marble', 'travertine', 'granite', 'shutter', 'wood', 'tiles', 'roof'];
/** What some houses are faced with (tools/walls.py). They follow the others in the same picture, and cost a computer sixty megabytes of its card: only the strong ones have them. */
export const FACED = walls && N > 512;
const FACES = FACED ? [
  ['mosaic', 1.1, new URL('./walls/mosaic.avif', import.meta.url), new URL('./walls/mosaic_m.avif', import.meta.url)],
  ['brick', 1, new URL('./walls/brick.avif', import.meta.url), new URL('./walls/brick_m.avif', import.meta.url)],
  ['brick_pale', 2, new URL('./walls/brick_pale.avif', import.meta.url), new URL('./walls/brick_pale_m.avif', import.meta.url)],
  ['panels', 2.6, new URL('./walls/panels.avif', import.meta.url), new URL('./walls/panels_m.avif', import.meta.url)],
  ['terrazzo', 1.6, new URL('./walls/terrazzo.avif', import.meta.url), new URL('./walls/terrazzo_m.avif', import.meta.url)],
  ['render', 1.8, new URL('./walls/render.avif', import.meta.url), new URL('./walls/render_m.avif', import.meta.url)],
] : [];
/** Metres covered by one photograph. */
export const GROUND_SIZE = [2.2, 2.4, 2.0, 2.0, 3.2, 5, 9, 4.3, 2.6, 1.1, 3.0, 2.4];
export const WALL_SIZE = [2.4, 2.0, 2.6, 2.6, 3.0, 2.4, 2.7, 1.9, 1.5, 1.3, 0.9, 2.0, 1.0, 2.5, 3.0, ...FACES.map((f) => f[1])];

const address = (name) => (N > 512 ? `photo/${name}.jpg` : `photo/512/${name}.avif`); // JPEG is larger, but AVIF takes several times as long to open: at this size that hardly shows
const heights = (kind, names) => Array.from({ length: Math.ceil(names.length / 3) }, (_, i) => `${kind}_h${i}`);
/** What there is to download, for files.js. */
export const PHOTOS = [...['decals', 'leaf0', 'leaf1', 'clouds'].map((n) => `photo/${n}.avif`), ...[['g', GROUND], ['w', WALL]].flatMap(([kind, names]) => [...names.filter(Boolean).flatMap((n) => [`${kind}_${n}`, `${kind}_${n}_m`]), ...heights(kind, names)]).map(address)];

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

/** A file, not opened yet: the worker does that. */
const blob = (name) => load(address(name), 'blob');
/** The two pictures as they will be, and `full`: when everything is in them. Until then there is nothing to draw with, but all the rest can be made.
    gaps: the dots of what is painted, for the layers that have no photograph. */
function stack(kind, names, gaps, faces = []) {
  const L = names.length + faces.length, map = layers(L, true), mat = layers(L, false);
  const shots = names.map((n) => n && Promise.all([blob(`${kind}_${n}`), blob(`${kind}_${n}_m`)])), high = heights(kind, names).map(blob);
  // what some houses are faced with. Without it they are simply painted
  const faced = faces.map(([, , ...urls]) => Promise.all(urls.map((u) => whole(u.href))).catch(() => null));
  const full = Promise.all([gaps, ...[shots, high, faced].map((l) => Promise.all(l))]).then(([painted, ...files]) => ask('photos', N, painted, ...files)).then((d) => {
    for (const [t, data] of [[map, d.map], [mat, d.mat]]) Object.assign(t.image, { data }), (t.needsUpdate = true);
  });
  return { map, mat, full };
}

function layers(L, srgb) {
  const t = new THREE.DataArrayTexture(null, N, N, L);
  t.format = THREE.RGBAFormat;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.onUpdate = () => ((t.image.data = null), (t.onUpdate = null)); // the card has it now
  return t;
}

/** Everything the photographed look needs. full: when it has all arrived. painted: the dots of the painted ground, on their way. */
export function loadPhotos(painted) {
  const { full: a, ...ground } = stack('g', GROUND, painted), { full: b, ...wall } = stack('w', WALL, null, FACES);
  return { ground, wall, full: Promise.all([a, b]) };
}

/** The browser lets go of a picture now, and not some day. */
export function empty(image) {
  if (image.close) image.close();
  else image.width = image.height = 0;
}
/** Nobody draws on this picture any more: once the card has it, the browser's own copy can go. Phones count that against the page as well. */
export function spent(t) {
  t.onUpdate = () => ((t.onUpdate = null), empty(t.image));
  return t;
}

async function picture(name, colour) {
  const b = await createImageBitmap(await load(`photo/${name}.avif`, 'blob'), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const t = new THREE.Texture(fit(b));
  t.flipY = false;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return spent(t);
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
