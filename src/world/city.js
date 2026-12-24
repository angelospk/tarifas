// Streams 250 m chunks of Athens around the player.
import * as THREE from 'three';
import { casts, CLOSE, MIDDLE, WIDE } from './rings.js';
import { X0, Z0, CHUNK, CELL, CENTRE, SOUTH, WHOLE, central, makeHeight, Hash, TINTS } from '../../tools/geo.mjs';
import { treeKinds, lampGeometry, bracketGeometry, signalGeometry, distantScooter, tombGeometry } from './props.js';
import { scooterGeometry } from './scooters.js';
import { U, lamplight } from './materials.js';
import { LampLight } from './lamplight.js';
import { Lod, STRIDE } from './lod.js';
import { NEW } from '../look.js';
import { LEAN, SMALL } from '../level.js';
import { ambient } from './ambient.js';
import { arriving, load, whole } from '../files.js';
import { breathe, inSteps } from '../breathe.js';
import { metres, normals } from './heights.js';
import { fit } from './photo.js';
import { FAR } from './gone.js';
import { LOW } from './known.js';
import { fence } from './landmarks.js';
import { Boats } from './boats.js';
import { mirrored } from './round.js';

/** Who builds the pieces. They are asked for as soon as the page runs, before the files: only the browser can fetch them, and where a connection falls silent it goes on waiting
    for half a minute, while files.js takes another one. */
const hands = Array.from({ length: Math.min(4, Math.max(2, (navigator.hardwareConcurrency || 4) - 4)) }, () => {
  const h = {};
  try {
    h.W = new Worker(new URL('./chunk.worker.js', import.meta.url), { type: 'module' });
    h.W.onerror = (e) => (h.why = e.message || 'did not load');
  } catch (e) {
    h.why = e.message;
  }
  return h;
});

const attr = (a, n, norm = false) => new THREE.BufferAttribute(a, n, norm);
/** The same, for what nobody reads again once the graphics card has it. */
const gone = (...a) => attr(...a).onUpload(function () { this.array = null; });

/** Squares of the whole map, both sheets of it, as the shaders ask for them. */
const spot = (i, j) => (j - WHOLE.j0) * WHOLE.ni + i - WHOLE.i0;
const IN = `- vec2(${WHOLE.x0}., ${WHOLE.z0}.)) / vec2(${WHOLE.ni * CHUNK}., ${WHOLE.nj * CHUNK}.)`;
const OPEN_SEA = 7; // in cover.bin

export class City {
  constructor(scene, mats, quality) {
    this.scene = scene;
    this.m = mats;
    this.q = quality;
    this.chunks = new Map();
    this.ready = [];
    this.trees = treeKinds(!this.q.close); // four times the triangles for round fruit
    this.lamp = lampGeometry();
    this.bracket = bracketGeometry();
    this.signal = signalGeometry();
    this.scooter = distantScooter();
    const close = this.q.close || 62;
    this.treeLods = this.trees.map((t) => new Lod(scene, [[t.near, close, 420]], this.m.leaves[t.leaf], {}, this.m.leafShades[t.leaf]));
    U.crown.value.set(0, 0, close * 0.4, close - STRIDE - 0.5); // whoever changes models has the form from afar already, and nobody sees it
    // one in three is an Italian one, but not on weak cards: they would have to draw twice
    const near = this.q.near || 42, kinds = LEAN ? [['CITY']] : [['CITY', (n) => n % 3], ['ROUND', (n) => n % 3 === 0]];
    this.scooterLod = new Lod(scene, [false, true].flatMap((lite) => kinds.map(([kind, fits]) => [scooterGeometry({ kind, lite }), lite ? near * 2.2 : near + 6, lite ? 260 : 160, fits])), this.m.gloss, { color: 3 });
    this.tombs = [0, 1, 2, 3].map((k) => tombGeometry(k, true));
    this.tombLods = [0, 1].map((k) => new Lod(scene, [[tombGeometry(k), (this.q.near || 42) + 6, 260]], this.m.stone));
    this.lods = [...this.treeLods, this.scooterLod, ...this.tombLods];
    this.built = 0; // pieces put in their place so far
    this.version = 0; // bumped whenever street lights come or go
    this.wireMat = new THREE.LineBasicMaterial({ color: 0x17181a, transparent: true, opacity: 0.8 });
    this.signals = new Map(); // chunk key -> list
    this.mask = new Uint8Array(WHOLE.ni * WHOLE.nj);
    this.maskTex = new THREE.DataTexture(this.mask, WHOLE.ni, WHOLE.nj, THREE.RedFormat);
    this.lampHead = new THREE.MeshBasicMaterial({ color: 0xffd6a0 });
  }

  async init() {
    const get = (f, as) => load('map/' + f, as);
    // the houses of all the city beyond the streets: the largest file of them, and one can drive before it is here
    const far = Promise.all([get('far.bin'), get('far.json', 'json')]);
    far.catch(() => {});
    const [hb, index, cover, back] = await Promise.all([get('height.bin'), get('index.json', 'json'), get('cover.bin'), get('backdrop.bin')]);
    this.grid = Float32Array.from(new Int16Array(hb), (h) => h / 10);
    const here = makeHeight(this.grid);
    this.H = (x, z) => (!this.south || central(x, z) ? here(x, z) : this.south.H(x, z));
    this.exists = new Map(index.map(([i, j]) => [i + '_' + j, 'map'])); // and which sheet has it
    this.first = { type: 'init', height: hb, look: NEW, squares: this.q.squares, fine: !SMALL, letters: true };
    this.workers = [];
    for (const h of hands) this.hire(h);
    // for the shop signs. Without them there are signs too, so nobody hears of it if they do not come
    whole(new URL('./fonts/signs.bin', import.meta.url).href).then((b) => b.arrayBuffer()).catch(() => null).then((data) => { this.letters = { type: 'letters', data }; for (const w of this.workers) w.say(this.letters); });
    await breathe();
    await this.addTerrain(new Uint8Array(cover), this.grid, CENTRE);
    this.addBackdrop(new Int16Array(back));
    await breathe();
    const fill = this.addSkyline();
    this.fill = async (data, groups, ...where) => this.skyline.push(...(await fill(data, groups, ...where))) && (this.sx = undefined); // how much of it is seen from here
    far.then(([data, groups]) => {
      data = new Int16Array(data);
      for (const k of FAR) data[k * 8 + 6] = -9000; // famous buildings stand there now
      for (let i = 0, k = 0; i < LOW.length; i += 2) data[(k += LOW[i]) * 8 + 5] = LOW[i + 1] * 10;
      return this.fill(data, groups);
    }).catch((e) => this.onMissed?.(e.message));
  }

  // ---------------------------------------------------------------- the southern suburbs, see ../south.js
  /** The files of the south are here: its hills, its houses far away, and where its pieces are. */
  async join({ height, index, cover, far, groups, landmarks, boats }) {
    const grid = await inSteps(metres(new Int16Array(height)));
    const south = { grid, H: makeHeight(grid, SOUTH), meshes: [], landmarks: [], was: [], message: { type: 'south', height } };
    for (const w of this.workers) w.say(south.message);
    this.south = south;
    for (const [i, j] of index) this.sheet(i + '_' + j, 'south');
    await breathe();
    const had = this.scene.children.length;
    await this.addTerrain(new Uint8Array(cover), grid, SOUTH);
    await this.fill(new Int16Array(far), groups, SOUTH);
    this.addSea();
    south.meshes.push(...this.scene.children.slice(had).filter((o) => o.userData.south));
    this.sink(true);
    await this.landmarks.raise(landmarks, south.landmarks);
    south.walls = fence(south.landmarks, new Hash(12));
    south.boats = new Boats(this.scene, this.m, boats);
    this.sx = undefined; // which of them are seen from here
  }
  part() {
    const { south } = this;
    if (!south) return;
    this.south = null;
    for (const w of this.workers) w.say({ type: 'south' });
    for (const [k, was] of south.was) this.sheet(k, was);
    for (const m of south.meshes) this.scene.remove(m), m.geometry.dispose();
    this.skyline = this.skyline.filter((s) => !south.meshes.some((m) => m.geometry === s.g));
    this.landmarks.drop(south.landmarks);
    south.boats?.drop();
    this.sink(false);
  }
  /** From now on another sheet has this piece, or none. */
  sheet(k, from) {
    const was = this.exists.get(k), c = this.chunks.get(k);
    if (this.south) this.south.was.push([k, was]);
    from ? this.exists.set(k, from) : this.exists.delete(k);
    if (!c || was === from) return;
    if (c.base === 'on') this.unload(k, c);
    else this.chunks.delete(k); // what is on its way is for nobody
  }

  // ---------------------------------------------------------------- who builds the pieces
  hire({ W, why }) {
    const w = { W, asked: new Map(), most: 3 };
    this.workers.push(w);
    if (why) return this.fire(w, why);
    W.onmessage = (e) => this.hear(w, e.data);
    W.onerror = (e) => (w.up ? this.onMissed?.(`worker: ${e.message}`) : this.fire(w, e.message || 'did not load'));
    w.say = (m) => W.postMessage(m);
    w.say(this.first);
    // the page may have been busy all this time, with the answer waiting: one more moment
    setTimeout(() => setTimeout(() => w.up || this.fire(w, 'silent'), 1000), 20e3);
  }
  /** It never started: some blockers do not let a page have workers. What it was asked for goes to the others, and if there are none the page builds the city by itself. That is slower, but there is a city. */
  fire(w, why) {
    if (!this.workers.includes(w)) return;
    this.workers.splice(this.workers.indexOf(w), 1);
    w.W?.terminate();
    this.onMissed?.(`worker: ${why}`);
    for (const a of w.asked.values()) this.again(a);
    if (!this.workers.length) this.self ??= this.alone();
  }
  async alone() {
    try {
      const { work } = await import('./chunk.worker.js'), w = { asked: new Map(), most: 1 };
      w.say = (m) => setTimeout(() => work(m, (a) => this.hear(w, a)));
      w.say(this.first);
      if (this.south) w.say(this.south.message);
      if (this.letters) w.say(this.letters);
      this.workers.push(w);
    } catch (e) {
      this.onMissed?.(`no workers: ${e.message}`);
    }
  }
  hear(w, m) {
    if (m.up) return (w.up = true);
    w.asked.delete(m.type + m.i + '_' + m.j);
    if (m.from !== this.exists.get(m.i + '_' + m.j)) return; // from the other sheet
    if (m.error) this.missed(m);
    else this.ready.push(m);
  }

  normal(x, z, out) {
    const e = CELL / 2, H = this.H;
    return out.set(H(x - e, z) - H(x + e, z), CELL, H(x, z - e) - H(x, z + e)).normalize();
  }

  // ---------------------------------------------------------------- far scenery
  async addTerrain(cover, grid, { x0, z0, nx, nz }) {
    const n = nx * nz, south = grid !== this.grid;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const pal = { 0: 0x8d8678, 1: 0x6d7348, 2: 0x59643a, 3: 0x6f7a55, 4: 0x3d5a63, 5: 0x948b7a, 6: 0x737a55, 8: 0x8c7f66, 9: 0x7a7a52, [OPEN_SEA]: 0xa79c86 };
    const c = new THREE.Color();
    for (let j = 0, k = 0; j < nz; j++, await breathe())
      for (let i = 0; i < nx; i++, k++) {
        pos.set([x0 + i * CELL, cover[k] === OPEN_SEA ? Math.min(grid[k], -3) : grid[k] - 0.55, z0 + j * CELL], k * 3);
        c.set(pal[cover[k]] ?? pal[0]).toArray(col, k * 3);
      }
    // in blocks, so that only what lies ahead is drawn
    const B = 50, blocks = [];
    for (let v = 0; v < nz - 1; v += B, await breathe())
      for (let u = 0; u < nx - 1; u += B) {
        const nu = Math.min(B, nx - 1 - u), nv = Math.min(B, nz - 1 - v);
        let q = 0, lo = 1e9, hi = -1e9, sea = 0;
        for (let j = v; j <= v + nv; j++) for (let i = u; i <= u + nu; i++) (lo = Math.min(lo, grid[j * nx + i])), (hi = Math.max(hi, grid[j * nx + i])), (sea += cover[j * nx + i] === OPEN_SEA);
        const s = LEAN && hi - lo < 60 && !sea && !(nu % 2 || nv % 2) ? 2 : 1, idx = new Uint32Array((nu * nv * 6) / s ** 2); // every second point will do where there is no hill
        for (let j = v; j < v + nv; j += s)
          for (let i = u; i < u + nu; i += s) {
            const a = j * nx + i, b = a + s, d = a + s * nx;
            // nobody sees the bottom of the sea, nor the south under the centre
            if (south && ((sea && [a, b, d, d + s].every((k) => cover[k] === OPEN_SEA)) || (central(x0 + i * CELL, z0 + j * CELL) && central(x0 + (i + s) * CELL, z0 + (j + s) * CELL)))) continue;
            idx.set([a, d, b, b, d, d + s], q), (q += 6);
          }
        if (q) blocks.push(q < idx.length ? idx.slice(0, q) : idx);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', attr(pos, 3));
    g.setAttribute('color', attr(col, 3));
    await breathe();
    if (south) await this.trim(g, blocks); // half of its points are in the sea
    g.setAttribute('normal', attr(await inSteps(normals(g.attributes.position.array, blocks)), 3));
    // under the chunks that are there it sinks, or one would see it in the stairs of the metro
    const mat = (this.near ??= this.m.lit('terrain-near', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), (s) => {
      s.uniforms.tMask = { value: this.maskTex };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMask;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 at = position.xz;
        transformed.y -= 8. * min(min(texture2D(tMask, (at + 1. ${IN}).r, texture2D(tMask, (at - 1. ${IN}).r), min(texture2D(tMask, (at + vec2(1., -1.) ${IN}).r, texture2D(tMask, (at + vec2(-1., 1.) ${IN}).r));`);
    })), v = new THREE.Vector3(), span = new THREE.Box3();
    for (const idx of blocks) {
      const part = new THREE.BufferGeometry();
      for (const n of ['position', 'color', 'normal']) part.setAttribute(n, g.attributes[n]);
      part.setIndex(attr(idx, 1));
      span.makeEmpty();
      for (const i of idx) span.expandByPoint(v.fromBufferAttribute(g.attributes.position, i));
      part.boundingSphere = span.getBoundingSphere(new THREE.Sphere());
      const m = new THREE.Mesh(part, mat);
      m.receiveShadow = true;
      m.userData.south = south;
      this.scene.add(m);
      await breathe();
    }
  }

  /** One sheet of water from here to the horizon, under all of the land. The ground's shader knows it by its height, so it costs no other. */
  addSea() {
    const at = [0, 20, 60, 160, 400, 1000, 3000, 9000, 40000], line = [...at.slice(1).reverse().map((v) => -v), ...at], n = line.length, g = new THREE.BufferGeometry(), idx = [];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    g.setAttribute('position', attr(Float32Array.from({ length: n * n * 3 }, (_, k) => [line[Math.floor(k / 3) % n], 0, line[Math.floor(k / 3 / n)]][k % 3]), 3));
    g.setAttribute('normal', attr(Int8Array.from({ length: n * n * 4 }, (_, k) => (k % 4 === 1 ? 127 : 0)), 4, true));
    g.setAttribute('layer', attr(new Uint8Array(n * n).fill(6), 1));
    if (NEW) g.setAttribute('turn', attr(new Uint8Array(n * n), 1, true));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, this.m.ground);
    m.frustumCulled = false;
    m.renderOrder = 1; // after the land that hides most of it
    m.receiveShadow = true;
    m.userData.south = true;
    this.scene.add((this.south.sea = m));
  }

  /** Leaves only the points that somebody uses. */
  async trim(g, blocks) {
    const to = new Int32Array(g.attributes.position.count).fill(-1), used = [];
    for (const idx of blocks) for (let k = 0; k < idx.length; k++) idx[k] = to[idx[k]] < 0 ? (to[idx[k]] = used.push(idx[k]) - 1) : to[idx[k]];
    await breathe();
    for (const n of ['position', 'color']) {
      const was = g.attributes[n].array, now = new Float32Array(used.length * 3);
      used.forEach((v, k) => { for (let q = 0; q < 3; q++) now[k * 3 + q] = was[v * 3 + q]; });
      g.setAttribute(n, attr(now, 3));
      await breathe();
    }
  }

  addBackdrop(h) {
    const n = 121, step = 500, half = ((n - 1) / 2) * step;
    const pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3);
    const c = new THREE.Color();
    const x1 = X0 + (CENTRE.nx - 1) * CELL, z1 = Z0 + (CENTRE.nz - 1) * CELL;
    for (let j = 0, k = 0; j < n; j++)
      for (let i = 0; i < n; i++, k++) {
        const x = i * step - half, z = j * step - half;
        const inside = x > X0 - 200 && x < x1 + 200 && z > Z0 - 200 && z < z1 + 200;
        const y = inside ? this.H(x, z) - 45 : h[k];
        pos.set([x, h[k] <= 0 && !inside ? -2 : y, z], k * 3);
        c.set(h[k] <= 0 ? 0x2d5a76 : h[k] < 190 ? 0x9a9384 : h[k] < 420 ? 0x7d7b5c : 0x77705f).toArray(col, k * 3);
      }
    const idx = [];
    for (let j = 0; j < n - 1; j++)
      for (let i = 0; i < n - 1; i++) {
        const a = j * n + i;
        idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', attr(pos, 3));
    g.setAttribute('color', attr(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.scene.add(new THREE.Mesh(g, this.m.lit('terrain', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))));
    /** Where the south has its own hills these go down, and come up again when it is gone. */
    this.sink = (down) => {
      const at = g.attributes.position, { x0, z0, nx, nz } = SOUTH;
      this.rough ??= at.array.slice();
      for (let k = 0; k < n * n; k++) {
        const x = at.getX(k), z = at.getZ(k), in_ = x > x0 && x < x0 + (nx - 1) * CELL && z > z0 && z < z0 + (nz - 1) * CELL;
        if (in_ && !central(x, z)) at.setY(k, down ? Math.min(this.H(x, z), 0) - 45 : this.rough[k * 3 + 1]);
      }
      at.needsUpdate = true;
    };
  }

  /** What comes back puts them there. Until then one lies under the ground, so that their shader is ready with the others. */
  addSkyline() {
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mat = this.m.lit('skyline', new THREE.MeshStandardMaterial({ roughness: 0.85 }), (s) => {
      s.uniforms.tMask = { value: this.maskTex };
      s.uniforms.uTints = { value: TINTS.map((t) => new THREE.Color(t)) };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 iA; attribute vec4 iB; uniform sampler2D tMask; uniform vec3 uTints[${TINTS.length}];
          varying vec3 vC; varying vec3 vL; varying vec3 vNo; varying float vS;`)
        .replace('#include <beginnormal_vertex>', `
          float ca = cos(iB.x * .001), sa = sin(iB.x * .001);
          vec3 objectNormal = vec3(normal.x * ca - normal.z * sa, normal.y, normal.x * sa + normal.z * ca);`)
        .replace('#include <begin_vertex>', `
          vec2 ctr = iA.xy * .2; vec2 sz = iA.zw * .1;
          vec2 ch = (ctr ${IN};
          float gone = texture2D(tMask, ch).r > .5 ? 0. : 1.;
          vec2 q = position.xz * sz;
          vec3 transformed = vec3(ctr.x + q.x * ca - q.y * sa, iB.z * .1 - .5 + position.y * iB.y * .1, ctr.y + q.x * sa + q.y * ca) * vec3(1., 1., 1.);
          if (gone < .5) transformed = vec3(0., -900., 0.);
          vC = uTints[int(iB.w + .5)]; vNo = normal; vS = fract(ctr.x * .137 + ctr.y * .071);
          vL = vec3(position.x * sz.x + position.z * sz.y, position.y * iB.y * .1, 0.);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uNight; varying vec3 vC; varying vec3 vL; varying vec3 vNo; varying float vS;')
        .replace('#include <map_fragment>', `
          vec2 w = vec2(vL.x / 3.1, vL.y / 3.1);
          float win = step(.28, fract(w.x)) * step(fract(w.x), .74) * step(.2, fract(w.y)) * step(fract(w.y), .78);
          float side = 1. - step(.5, vNo.y);
          float fade = clamp(1.6 - max(fwidth(w.x), fwidth(w.y)) * 2.2, 0., 1.);
          diffuseColor.rgb = vC * mix(.62 + vS * .15, mix(.74, mix(.95, .36, win), fade), side);
          float on = step(.66, fract(sin(dot(floor(w) + vS * 91., vec2(12.98, 78.23))) * 43758.5));`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1., .68, .36) * uNight * side * mix(.09, win * on * .85, fade);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .25, side * win * fade);');
    });
    const sides = box.index.array.filter((_, i) => i < 18 || i > 23); // nobody sees the bottoms
    const shape = (A, B) => {
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex(new THREE.BufferAttribute(sides, 1));
      g.setAttribute('position', box.attributes.position);
      g.setAttribute('normal', box.attributes.normal);
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
      g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
      return g;
    };
    this.skyline = [];
    const one = new THREE.Mesh(shape(new Float32Array(4), new Float32Array([0, 1, -9000, 0])), mat);
    one.geometry.instanceCount = 1;
    one.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -900, 0), 1);
    this.scene.add(one);
    /** at: where the places are counted from, and how many steps to the metre; for the centre as the shader has it. */
    return async (data, groups, { at: [ax, az, step] = [0, 0, 5] } = {}) => {
      const all = [];
      for (const [start, count] of groups) {
        await breathe();
        // the largest first, so that far away the small ones can be left out
        const size = (k) => data[k * 8 + 2] * data[k * 8 + 3] * data[k * 8 + 5] ** 2, order = Array.from({ length: count }, (_, k) => start + k).sort((a, b) => size(b) - size(a));
        const A = new Float32Array(count * 4), B = new Float32Array(count * 4);
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < count; k++) {
          const o = order[k] * 8;
          for (let i = 0; i < 4; i++) (A[k * 4 + i] = data[o + i]), (B[k * 4 + i] = data[o + 4 + i]);
          const x = ax + data[o] / step, z = az + data[o + 1] / step;
          (A[k * 4] = x * 5), (A[k * 4 + 1] = z * 5);
          (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
        }
        const g = shape(A, B);
        g.instanceCount = count;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, this.H(cx, cz), cz), Math.hypot(x1 - x0, z1 - z0) / 2 + 120);
        const m = new THREE.Mesh(g, mat);
        m.userData.south = step !== 5;
        this.scene.add(m);
        all.push({ g, count, x: cx, z: cz, r: Math.hypot(x1 - x0, z1 - z0) / 2 });
      }
      return all;
    };
  }

  // ---------------------------------------------------------------- streaming
  /** A piece did not come, after three tries: it is asked for again in a while. */
  missed({ i, j, type, error }) {
    console.error('chunk', i, j, error);
    this.onMissed?.(error);
    const c = this.chunks.get(i + '_' + j);
    setTimeout(() => this.again({ i, j, type, c }), 8000);
  }
  again({ i, j, type, c }) {
    const k = i + '_' + j;
    if (c && this.chunks.get(k) === c && c[type] === 'loading') type === 'base' ? this.chunks.delete(k) : (c.detail = undefined);
  }
  request(i, j, type, c) {
    const w = this.workers.reduce((a, b) => (a && a.asked.size <= b.asked.size ? a : b), null);
    if (!w || w.asked.size >= w.most) return false;
    w.asked.set(type + i + '_' + j, { i, j, type, c });
    c[type] = 'loading';
    w.say({ type, i, j, from: this.exists.get(i + '_' + j), way: arriving.way });
    return true;
  }

  update(x, z, dt, budget = 1) {
    const ci = Math.floor((x - X0) / CHUNK), cj = Math.floor((z - Z0) / CHUNK);
    const R = this.q.radius, D = this.q.detail;
    if (!(Math.hypot(x - this.sx, z - this.sz) < 40)) { // the first time as well, when there is no last place yet
      Object.assign(this, { sx: x, sz: z });
      const full = this.q.skyline || 2200;
      for (const s of this.skyline) {
        const share = Math.min(1, full / Math.max(1, Math.hypot(s.x - x, s.z - z) - s.r));
        s.g.instanceCount = Math.ceil(s.count * (LEAN ? Math.max(0.03, share ** 2) : Math.max(0.18, share)));
      }
      this.south?.boats?.update(x, z, Math.min(full, LEAN ? 400 : 900));
      // a palace goes with the houses round it; a tower, or what stands on a hill, is seen from everywhere; of the newer ones we know from how far (9999: everywhere)
      for (const m of this.landmarks?.list || []) { const { seen } = m.userData, d = Math.hypot(m.position.x - x, m.position.z - z); m.visible = seen ? d < (seen < 9999 ? Math.min(full, seen) : seen) : m.position.y > 140 || m.name === 'Χίλτον' || d < full; }
    }
    const dist = (i, j) => {
      const dx = Math.max(X0 + i * CHUNK - x, 0, x - X0 - (i + 1) * CHUNK), dz = Math.max(Z0 + j * CHUNK - z, 0, z - Z0 - (j + 1) * CHUNK);
      return Math.hypot(dx, dz);
    };
    const n = Math.ceil(R / CHUNK);
    const want = [];
    for (let i = ci - n; i <= ci + n; i++)
      for (let j = cj - n; j <= cj + n; j++) {
        const d = dist(i, j);
        const k = i + '_' + j;
        if (d > R || !this.exists.has(k)) continue;
        const c = this.chunks.get(k);
        if (!c) want.push([d, i, j, 'base', k]);
        else if (d < D && c.base === 'on' && !c.detail) want.push([d - 100, i, j, 'detail', k]);
      }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, i, j, type, k] of want) {
      let c = this.chunks.get(k);
      if (!c) c = { i, j, group: new THREE.Group(), own: [] };
      if (!this.request(i, j, type, c)) break;
      this.chunks.set(k, c);
    }
    this.lampHead.color.setRGB(0.55, 0.55, 0.52).lerp(this.hot ??= new THREE.Color().setRGB(11, 7.4, 4), U.night.value);
    this.dressing?.bulbs.color.setRGB(0.8, 0.79, 0.74).lerp(this.warm ??= new THREE.Color().setRGB(4.6, 3.5, 2.2), U.night.value);
    (U.crown.value.x = x), (U.crown.value.y = z);
    for (const l of this.lods) l.update(x, z);
    this.south?.sea?.position.set(Math.round(x), 0, Math.round(z));
    if (U.night.value > 0.01) lamplight.update(x, z, [...this.around(x, z, 150), { d: this.dressing }, { d: this.south }], this.version, this.H.bind(this));
    this.pending = want.length + this.ready.length + this.workers.reduce((s, w) => s + w.asked.size, 0);
    for (let b = 0; b < budget && this.ready.length; b++) this.mount(this.ready.shift());
    for (const [k, c] of this.chunks) {
      const d = dist(c.i, c.j);
      c.trunks?.forEach((m) => (m.visible = d < 380)); // further away a trunk is thinner than a pixel, and a bush not much more
      if (d > R + 200 && c.base === 'on' && c.detail !== 'loading') this.unload(k, c);
      else if (c.detail === 'on' && d > D + 130) this.dropDetail(k, c);
    }
  }

  mount({ i, j, type, r }) {
    this.built++;
    const k = i + '_' + j;
    const c = this.chunks.get(k);
    if (!c) return;
    const ox = X0 + i * CHUNK, oz = Z0 + j * CHUNK;
    if (type === 'base') {
      c.group.position.set(ox, 0, oz);
      this.scene.add(c.group);
      const mk = (geo, mat, cast) => {
        geo.computeBoundingSphere();
        const m = new THREE.Mesh(geo, mat);
        m.castShadow = cast;
        m.receiveShadow = true;
        c.group.add(m);
        c.own.push(geo);
        return m;
      };
      let g = new THREE.BufferGeometry();
      const ground = (s) => {
        g.setAttribute('position', attr(s.pos, 3));
        g.setAttribute('normal', attr(s.nrm, 4, true));
        g.setAttribute('layer', attr(s.lay, 1));
        if (NEW) g.setAttribute('turn', attr(s.turn, 1, true));
        g.setIndex(attr(s.idx, 1));
        return g;
      };
      if (NEW) ambient.put(i, j, r.rast);
      mirrored(mk(ground(r.surf), this.m.ground, false));
      if (r.decks) {
        // bridges and underpasses: made like the ground, but they throw a shadow
        g = new THREE.BufferGeometry();
        casts(mk(ground(r.decks), this.m.ground, true), CLOSE | MIDDLE);
        c.rails = new Hash(12);
        const { col } = r.decks;
        for (let q = 0; q < col.length; q += 6) {
          const [x0, z0, x1, z1, lo, hi] = col.subarray(q, q + 6);
          c.rails.insert(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), [x0, z0, x1, z1, hi, lo]);
        }
      }
      if (r.marks.idx.length) {
        g = new THREE.BufferGeometry();
        g.setAttribute('position', attr(r.marks.pos, 3));
        g.setAttribute('normal', attr(Float32Array.from(r.marks.pos, (_, q) => (q % 3 === 1 ? 1 : 0)), 3));
        g.setAttribute('kind', attr(r.marks.typ, 1));
        g.setIndex(attr(r.marks.idx, 1));
        mk(g, this.m.paint, false);
      }
      if (r.bld.idx.length) {
        g = new THREE.BufferGeometry();
        g.setAttribute('position', gone(r.bld.pos, 3));
        g.setAttribute('normal', gone(r.bld.nrm, 4, true));
        g.setAttribute('uv', gone(r.bld.uv, 2));
        g.setAttribute('info', gone(r.bld.info, 4));
        g.setAttribute('bal', gone(r.bld.bal, 4));
        g.setAttribute('tint', gone(r.bld.tint, 4, true));
        g.setIndex(gone(r.bld.idx, 1));
        mirrored(mk(g, this.m.building, true));
      }
      c.lod = [];
      r.trees.forEach((mat, kind) => {
        if (!mat.length) return;
        const t = this.trees[kind], n = mat.length / 16;
        for (const [geo, material] of [[t.far, this.m.leaves[t.leaf]], [t.wood, this.m.bark]]) {
          if (!geo) continue;
          const mesh = new THREE.InstancedMesh(geo, material, 0);
          mesh.instanceMatrix = new THREE.InstancedBufferAttribute(geo === t.far ? mat : mat.slice(), 16);
          mesh.count = n;
          mesh.computeBoundingSphere();
          casts(mesh, geo === t.far ? (t.wood ? MIDDLE | WIDE : 0) : CLOSE | MIDDLE).receiveShadow = true;
          if (geo === t.far) mesh.customDepthMaterial = this.m.leafShades[t.leaf];
          c.group.add(mesh);
          if (geo === t.far) c.lod.push(this.treeLods[kind].add(mesh, ox, oz));
          if (geo !== t.far || !t.wood) (c.trunks ??= []).push(mesh);
        }
      });
      r.tombs.forEach((mat, kind) => {
        if (!mat.length) return;
        const mesh = new THREE.InstancedMesh(this.tombs[kind], this.m.stone, 0);
        mesh.instanceMatrix = new THREE.InstancedBufferAttribute(mat, 16);
        mesh.count = mat.length / 16;
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        if (kind > 1) casts(mesh, CLOSE | MIDDLE); // the low ones only when they are near, from the shared pool
        else c.lod.push(this.tombLods[kind].add(mesh, ox, oz));
        c.group.add(mesh);
      });
      // collision data in 12 m cells
      c.walls = new Hash(12);
      const W = r.bld.col;
      for (let q = 0; q < W.length; q += 5) {
        const s = [W[q], W[q + 1], W[q + 2], W[q + 3], W[q + 4]];
        c.walls.insert(Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3]), s);
      }
      c.solid = r.solid;
      c.base = 'on';
      this.mask[spot(i, j)] = 255;
      this.maskTex.needsUpdate = true;
      return;
    }
    // ---- detail
    const d = (c.d = { group: new THREE.Group(), own: [], lod: [] });
    c.group.add(d.group);
    const P = r.props;
    if (P.idx.length) {
      const all = { position: attr(P.pos, 3), normal: attr(P.nrm, 4, true), uv: attr(P.uv, 2), layer: attr(P.lay, 1), tint: attr(P.col, 4, true) }, idx = attr(P.idx, 1);
      for (const [from, n, x, y, z, R] of P.cells) {
        const g = new THREE.BufferGeometry().setIndex(idx);
        for (const k in all) g.setAttribute(k, all[k]);
        g.setDrawRange(from, n);
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), R);
        const m = casts(new THREE.Mesh(g, this.m.prop), CLOSE | MIDDLE);
        m.receiveShadow = true;
        d.group.add(m);
        d.own.push(g);
      }
    }
    if (r.litter?.idx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', attr(r.litter.pos, 3));
      g.setAttribute('normal', attr(r.litter.nrm, 4, true));
      g.setAttribute('uv', attr(r.litter.uv, 2));
      g.setIndex(attr(r.litter.idx, 1));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, this.m.litter);
      m.receiveShadow = true;
      m.renderOrder = 1;
      d.group.add(m);
      d.own.push(g);
    }
    for (const S of [r.signs, r.stops]) if (S) {
      const t = new THREE.Texture(fit(S.image));
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      t.anisotropy = 8;
      t.needsUpdate = true;
      const g = new THREE.BufferGeometry();
      const uv = S.uv;
      for (let q = 1; q < uv.length; q += 2) uv[q] = 1 - uv[q]; // bitmaps upload unflipped
      g.setAttribute('position', attr(S.pos, 3));
      g.setAttribute('normal', attr(S.nrm, 4, true));
      g.setAttribute('uv', attr(uv, 2));
      g.setAttribute('glow', attr(S.glow, 1));
      g.setIndex(attr(S.idx, 1));
      const mat = this.m.sign(t);
      d.group.add(new THREE.Mesh(g, mat));
      d.own.push(g, t, { dispose: () => (this.m.csm.shaders.delete(mat), mat.dispose(), t.image.close?.()) });
    }
    if (r.scooters.length) {
      const n = r.scooters.length / 16, mesh = new THREE.InstancedMesh(this.scooter, this.m.gloss, 0), tint = new THREE.Color();
      mesh.instanceMatrix = new THREE.InstancedBufferAttribute(r.scooters, 16);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      const paints = [0xb7bcc0, 0x15171a, 0x8e1b20, 0x1f3f77, 0xe8e6df, 0x2c4a3c, 0x4b4f55, 0xc98a1d];
      for (let q = 0; q < n; q++) tint.set(paints[Math.abs(Math.floor(r.scooters[q * 16 + 12] * 7.3 + q * 3)) % paints.length]).toArray(mesh.instanceColor.array, q * 3);
      mesh.count = n;
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true; // near ones cast theirs from the shared pool
      d.group.add(mesh);
      d.lod.push(this.scooterLod.add(mesh, ox, oz, { color: mesh.instanceColor.array }));
    }
    if (r.wires.length) {
      const g = new THREE.BufferGeometry().setAttribute('position', attr(r.wires, 3));
      d.group.add(new THREE.LineSegments(g, this.wireMat));
      d.own.push(g);
    }
    if (this.parked) d.own.push(...this.parked(d, r.cars, ox, oz));
    for (const [at, lamp, shade] of [[r.lamps, this.lamp, true], [r.brackets, this.bracket, false]]) {
      if (!at.length) continue;
      const im = new THREE.InstancedBufferAttribute(at, 16);
      for (const [geo, mat, cast] of [[lamp.metal, this.m.metal, shade], [lamp.head, this.lampHead, false]]) {
        const mesh = new THREE.InstancedMesh(geo, mat, 0);
        mesh.instanceMatrix = im;
        mesh.count = at.length / 16;
        mesh.computeBoundingSphere();
        if (cast) casts(mesh, CLOSE | MIDDLE);
        d.group.add(mesh);
      }
    }
    if (r.signals.length) this.signals.set(k, r.signals.map((s) => [s[0] + ox, s[1], s[2] + oz, ...s.slice(3)]));
    d.glows = LampLight.ofChunk(r.lamps, r.glows, ox, oz);
    this.version++;
    d.solid = r.solid;
    d.spots = r.spots;
    c.detail = 'on';
  }

  dropDetail(k, c) {
    c.group.remove(c.d.group);
    c.d.group.traverse((o) => o.isInstancedMesh && o.dispose());
    for (const drop of c.d.lod) drop();
    for (const o of c.d.own) o.dispose();
    this.signals.delete(k);
    c.d = null;
    c.detail = null;
    this.version++;
  }

  unload(k, c) {
    ambient.drop(k);
    if (c.detail === 'on') this.dropDetail(k, c);
    c.group.traverse((o) => o.isInstancedMesh && o.dispose());
    this.scene.remove(c.group);
    for (const drop of c.lod) drop();
    for (const o of c.own) o.dispose();
    this.mask[spot(c.i, c.j)] = 0;
    this.maskTex.needsUpdate = true;
    this.chunks.delete(k);
  }

  /** Loaded chunks overlapping a circle. */
  around(x, z, r) {
    const found = []; // a list and not a generator: Safari loses track of those while it compiles them
    for (let i = Math.floor((x - r - 20 - X0) / CHUNK); i <= Math.floor((x + r + 20 - X0) / CHUNK); i++)
      for (let j = Math.floor((z - r - 20 - Z0) / CHUNK); j <= Math.floor((z + r + 20 - Z0) / CHUNK); j++) {
        const c = this.chunks.get(i + '_' + j);
        if (c?.base === 'on') found.push(c);
      }
    return found;
  }
}
