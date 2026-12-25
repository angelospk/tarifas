// The textures that are painted at start-up, and not downloaded. paint.js paints them away from the page: here they are as they will be, at once and still without a dot in them.
import * as THREE from 'three';
import { LIGHT, SMALL } from '../level.js';
import { NEW } from '../look.js';
import { ask } from './painter.js';
import { photographed, spent } from './photo.js';

export const SURF = { asphalt: 0, walk: 1, ped: 2, grass: 3, forest: 4, pitch: 5, water: 6, rock: 7, ground: 8, kerb: 9 };
export const SURF_SCALE = [5, 4, 4, 6, 6, 5, 9, 9, 7, 2]; // metres per repeat

/** Where the shops begin among the fronts of the houses (FRONTS in paint.js): they have no other picture. */
export const SHOP = 24;

function wrapped(t, srgb, anisotropy) {
  t.format = THREE.RGBAFormat;
  t.type = THREE.UnsignedByteType;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  return t;
}
/** The dots are here: from now on the card can have them, and then they go. */
function put(t, { data, size, layers }) {
  t.image = { data, width: size, height: size, ...(t.isDataArrayTexture && { depth: layers }) };
  t.onUpdate = () => ((t.image.data = null), (t.onUpdate = null));
  t.needsUpdate = true;
}
const sheets = (srgb, anisotropy = 8) => wrapped(new THREE.DataArrayTexture(null, 1, 1, 1), srgb, anisotropy);

/** All of them. noise: when that one has its dots, and full: when all have. dots: those of the ground, for the photographs to fill their gaps with (photo.js). Nobody should keep them: they are twenty megabytes. */
export function painted() {
  const noise = wrapped(new THREE.DataTexture(null, 1, 1), false, 1), grains = NEW && sheets(false, 4);
  const facade = { map: sheets(true), mat: sheets(false) }, props = sheets(true), surface = { map: sheets(true), mat: sheets(false) };
  const both = (to) => (d) => (put(to.map, d.map), put(to.mat, d.mat));
  const first = ask('noise').then((d) => put(noise, d));
  const dots = ask('surfaces', Array.from(SURF_SCALE, (_, l) => NEW && photographed(l)));
  const all = [first, NEW ? dots : dots.then(both(surface)), grains && ask('grain').then((d) => put(grains, d)), ask('facades', SMALL).then(both(facade)), ask('props', !SMALL, LIGHT).then((d) => put(props, d))];
  return { noise: Object.assign(noise, { there: first }), grains, facade, surface, props, dots, full: Promise.all(all) };
}

/** The same row of numbers every time, 0 to 1. */
function lattice(seed) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

/** Leaf clusters for trees: 0 nerantzia (bitter orange), 1 broadleaf, 2 pine. A corner is kept white for bark-less bits such as fruit. */
export function leafTexture(sort) {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d', { willReadFrequently: true }), r = lattice(53 + sort * 8);
  g.scale(2, 2);
  const blade = (len, wide, hue) => {
    // pointed leaf with a pale midrib and one side in shade
    const L = 0.6 + 0.4 * r(), c = hue.map((v) => v * L);
    const half = (sgn, k) => {
      g.fillStyle = `rgb(${c.map((v) => Math.round(Math.min(255, v * k))).join()})`;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.42, sgn * wide, len, 0);
      g.fill();
    };
    half(1, 1.12);
    half(-1, 0.72);
    g.strokeStyle = `rgba(${c.map((v) => Math.round(Math.min(255, v * 1.6))).join()},.8)`;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.94, 0);
    g.stroke();
  };
  if (sort === 2) {
    for (let i = 0; i < 700; i++) {
      const a = r() * 6.28, d = Math.pow(r(), 0.6) * 190, lit = 0.5 + 0.5 * r();
      g.save();
      g.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d);
      g.rotate(r() * 6.28);
      g.strokeStyle = `rgb(${Math.round(86 * lit)},${Math.round(116 * lit)},${Math.round(58 * lit)})`;
      g.lineWidth = 1.7;
      g.beginPath();
      for (let k = -5; k <= 5; k++) g.moveTo(0, 0), g.lineTo(34 - Math.abs(k), k * 4.4);
      g.stroke();
      g.restore();
    }
  } else {
    // sprigs: a twig with leaves on both sides, dark ones first
    const count = sort ? 46 : 40;
    for (let i = 0; i < count; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 150, depth = i / count;
      g.save();
      g.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d);
      g.rotate(a + (r() - 0.5) * 2.2);
      const n = 7 + Math.floor(r() * 4), young = depth > 0.7 && r() < 0.4;
      const hue = sort ? (young ? [132, 160, 70] : [84, 118, 48]) : young ? [112, 146, 44] : [44 + 24 * depth, 82 + 30 * depth, 30 + 8 * depth];
      g.strokeStyle = 'rgb(70,72,40)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-26, 0);
      g.lineTo(34, 0);
      g.stroke();
      for (let k = 0; k < n; k++) {
        g.save();
        g.translate(-24 + (k / n) * 60, 0);
        g.rotate((k % 2 ? 1 : -1) * (0.55 + r() * 0.7));
        blade(sort ? 26 + r() * 14 : 32 + r() * 16, sort ? 13 : 12.5, hue);
        g.restore();
      }
      g.restore();
      if (!sort && r() < 0.16) {
        const x = 256 + Math.cos(a) * d * 0.9, y = 256 + Math.sin(a) * d * 0.9;
        const gr = g.createRadialGradient(x - 5, y - 6, 2, x, y, 17);
        gr.addColorStop(0, 'rgb(255,190,84)');
        gr.addColorStop(0.45, 'rgb(246,136,20)');
        gr.addColorStop(1, 'rgb(170,72,6)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, 16, 0, 7);
        g.fill();
      }
    }
  }
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 44, 44);
  const t = spent(new THREE.CanvasTexture(g.canvas));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
