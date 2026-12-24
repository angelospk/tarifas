// Pigeons on the squares, which run, peck, watch and take off; and the great flocks over the roofs at dusk.
import * as THREE from 'three';
import { WEAVE } from '../world/grain.js';
import { casts, CLOSE } from '../world/rings.js';
import { LEAN } from '../level.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U } from '../world/materials.js';
import { pigeon } from './models.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YZX');
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Pigeons {
  constructor(scene, mats, city, k) {
    this.city = city;
    this.max = Math.round(110 * k);
    const g = mergeGeometries(pigeon(LEAN ? 0.026 : k < 0.6 ? 0.017 : 0.0125));
    // fly 0..1, wing or step phase, head turn, peck; then: the red blink, how dark a bird
    this.pose = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.more = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPose', this.pose), g.setAttribute('iMore', this.more);
    const mat = mats.lit('pigeon', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 iPose, surf; attribute vec2 iMore; attribute float part; varying float vRed;
          mat2 r2(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }`)
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= iMore.y; vRed = surf.y * iMore.x;')
        .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal, q = position; float air = iPose.x;
          if (part > .5 && part < 1.5) {
            q.xz = r2(iPose.z) * (q.xz - vec2(.078, 0.)) + vec2(.078, 0.); objectNormal.xz = r2(iPose.z) * objectNormal.xz;
            q.x += .011 * sin(iPose.y) * (1. - air); // the nod that goes with every step
          } else if (part > 1.5 && part < 3.5) {
            float s = part < 2.5 ? -1. : 1., u = abs(q.z) - .02, a = sin(iPose.y) * (.95 + .5 * smoothstep(.08, .2, abs(q.z)));
            q = vec3(mix(-.02, q.x, air), .135 + sin(a) * u * air, s * (.02 + cos(a) * u * air));
          } else if (part > 3.5) q.y = mix(q.y, .08, air), q.x += .014 * sin(iPose.y + (q.z > 0. ? 1.57 : -1.57)) * (1. - air) * step(q.y, .03);
          if (part < 1.5) q.xy = r2(-iPose.w * .95) * (q.xy - vec2(0., .09)) + vec2(0., .09);`)
        .replace('#include <begin_vertex>', 'vec3 transformed = q;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vRed;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(9., .15, .05) * vRed;');
    }, { relief: [WEAVE, 0.09, 0.35, 0.3], moves: true });
    this.mesh = new THREE.InstancedMesh(g, mat, this.max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Object.assign(this.mesh, { frustumCulled: false, receiveShadow: true, count: 0 });
    casts(this.mesh, CLOSE);
    scene.add(this.mesh);
    this.flocks = new Set();
  }
  y(b) { return this.city.H(b.x, b.z) + 0.14; }

  /** homes: places [x, z, r] on open paving that the flock moves between. */
  add(homes, n, o) {
    const f = { homes, at: 0, birds: [], mind: null, ...o };
    for (let i = 0; i < Math.round(n); i++) {
      const [x, z] = this.near(homes[0]);
      f.birds.push({ i, x, z, h: rnd(6.28), fly: 0, ph: rnd(6), head: 0, peck: 0, todo: rnd(3), walk: 0, dark: Math.random() < 0.1 ? 2.1 : rnd(1.15, 0.6), s: rnd(1.12, 0.95), blink: 0 });
    }
    this.flocks.add(f);
    return f;
  }
  drop(f) { this.flocks.delete(f); }
  near([x, z, r]) {
    const a = rnd(6.28), d = Math.sqrt(Math.random()) * r;
    return [x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8];
  }
  /** Up they go, the ones next to the danger first. */
  scatter(f, x, z) {
    if (f.mind) f.mind = null;
    f.at = f.homes.length > 1 ? (f.at + 1 + Math.floor(rnd(f.homes.length - 1))) % f.homes.length : 0;
    const home = f.homes[f.at];
    for (const b of f.birds) if (!b.fly) {
      const [ex, ez] = this.near(home), away = Math.atan2(b.z - z, b.x - x) + rnd(0.5, -0.5);
      b.go = { x: b.x, y: this.y(b), z: b.z, ex, ez, away, t: -Math.hypot(b.x - x, b.z - z) * 0.045 - rnd(0.25), T: rnd(8.5, 5.5), up: rnd(11, 6), r: rnd(15, 9) };
    }
    this.onRise?.(f);
  }

  update(dt, car, horn, t, far) {
    let n = 0;
    for (const f of this.flocks) {
      const [hx, hz] = f.homes[f.at], d = Math.hypot(hx - car.x, hz - car.z);
      if (d > far) continue;
      f.calm = (f.calm ?? 0) - dt;
      let risk = horn && d < 38 && !(f.calm > 0);
      for (const b of f.birds) {
        if (n >= this.max) break;
        if (b.go) this.fly(b, dt);
        else {
          const dx = b.x - car.x, dz = b.z - car.z, near = dx * dx + dz * dz;
          if (near < 64 && Math.abs(car.v) > 0.8 || near < 12) risk = true;
          if (f.mind) f.mind(b, f, dt);
          else this.idle(b, f, dt);
        }
        const pitch = b.go ? b.lift : 0;
        _q.setFromEuler(_e.set(b.roll || 0, -b.h, pitch));
        this.mesh.setMatrixAt(n, _m.compose(_p.set(b.x, b.go ? b.y : this.y(b), b.z), _q, _s.setScalar(b.s)));
        const o = n * 4;
        (this.pose.array[o] = b.fly), (this.pose.array[o + 1] = b.ph), (this.pose.array[o + 2] = b.head), (this.pose.array[o + 3] = b.peck);
        (this.more.array[n * 2] = b.blink), (this.more.array[n * 2 + 1] = b.dark);
        n++;
      }
      if (risk) this.scatter(f, car.x, car.z), (f.calm = 4);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (!n) return;
    this.mesh.instanceMatrix.needsUpdate = this.pose.needsUpdate = this.more.needsUpdate = true;
  }
  idle(b, f, dt) {
    if ((b.todo -= dt) < 0) {
      const q = Math.random();
      b.todo = rnd(2.6, 0.5);
      b.walk = q < 0.45 ? rnd(0.34, 0.16) : 0;
      b.eat = q > 0.45 && q < 0.8;
      if (b.walk) {
        const [hx, hz, r] = f.homes[f.at], out = Math.hypot(b.x - hx, b.z - hz) > r;
        b.to = out ? Math.atan2(hz - b.z, hx - b.x) : b.h + rnd(1.4, -1.4);
      } else b.turn = rnd(1.1, -1.1);
      if (b.blink) b.blink = 0;
    }
    if (b.walk) {
      b.h += wrap(b.to - b.h) * Math.min(1, dt * 4);
      b.x += Math.cos(b.h) * b.walk * dt, b.z += Math.sin(b.h) * b.walk * dt;
      b.ph += dt * 15;
    }
    b.peck += ((b.eat ? 0.5 + 0.5 * Math.sin(b.todo * 11) : 0) - b.peck) * Math.min(1, dt * 14);
    b.head += ((b.walk || b.eat ? 0 : b.turn || 0) - b.head) * Math.min(1, dt * 9);
  }
  fly(b, dt) {
    const g = b.go;
    if ((g.t += dt) < 0) return;
    const t = Math.min(1, g.t / g.T), e = t * t * (3 - 2 * t), arc = Math.sin(Math.PI * t), px = b.x, pz = b.z, py = b.y ?? g.y;
    // out and away from the danger, round in a wide bow, down on the other side
    const a = g.away + t * 3.6;
    b.x = g.x + (g.ex - g.x) * e + Math.cos(a) * g.r * arc;
    b.z = g.z + (g.ez - g.z) * e + Math.sin(a) * g.r * arc;
    b.y = g.y + (this.city.H(g.ex, g.ez) + 0.14 - g.y) * e + g.up * Math.sin(Math.PI * Math.pow(t, 0.62));
    const vx = b.x - px, vz = b.z - pz, v = Math.hypot(vx, vz);
    if (v > 1e-4) b.h += wrap(Math.atan2(vz, vx) - b.h) * Math.min(1, dt * 9);
    b.lift = Math.max(-0.4, Math.min(0.7, Math.atan2(b.y - py, v + 1e-3))) * 0.6;
    b.fly = Math.min(1, g.t * 7, (g.T - g.t) * 4);
    b.ph += dt * (t < 0.3 ? 44 : 30);
    b.head = b.peck = 0;
    if (t >= 1) (b.go = null), (b.fly = 0), (b.todo = rnd(1));
  }
}

/** Starlings in winter, swifts from April: they gather over the roofs when the light goes. Drawn and flown by the shader. */
export class Dusk {
  constructor(scene, k) {
    this.n = Math.round(700 * k);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0.5, 0, 0, -0.2, 0, 0.12, -0.2, 0, 1, 0.5, 0, 0, -0.2, 0, -0.12, -0.2, 0, -1], 3));
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: this.n * 4 }, Math.random), 4));
    g.instanceCount = this.n;
    this.u = { time: U.time, at: { value: new THREE.Vector3() }, amt: { value: 0 }, wide: { value: 1 }, tint: { value: new THREE.Color(0.012, 0.012, 0.016) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute vec4 seed; uniform float time, amt, wide; uniform vec3 at;
        vec3 way(float t){ return vec3(sin(t * .31) * 58. + sin(t * .83) * 24., sin(t * .47 + 1.) * 13. + sin(t * 1.1) * 5., cos(t * .27) * 52. + sin(t * .71 + 2.) * 26.); }
        vec3 bird(float t){
          // each keeps its place in a cloud that stretches and folds
          float lag = seed.x * 1.6 * wide; vec3 o = (seed.yzw - .5) * vec3(34., 15., 34.) * wide;
          o *= .55 + .45 * sin(t * .9 + seed.y * 4.); o.y += 4. * sin(t * 1.3 + o.x * .16);
          return at + way(t - lag) + o + vec3(sin(t * 2.1 + seed.w * 40.), cos(t * 1.7 + seed.z * 40.), sin(t * 1.9 + seed.y * 40.)) * 1.3 * wide;
        }
        void main(){
          vec3 p = bird(time), f = normalize(bird(time + .06) - p + 1e-4), r = normalize(cross(f, vec3(0., 1., 0.))), u = cross(r, f);
          float flap = sin(time * (wide > 1.5 ? 11. : 21.) + seed.x * 60.) * .55;
          vec3 v = p + (f * position.x * .3 + r * position.z * .24 + u * abs(position.z) * flap * .22) * (seed.x < amt ? clamp(distance(p, cameraPosition) * .015, 1., 5.) : 0.); // never thinner than a pixel
          gl_Position = projectionMatrix * viewMatrix * vec4(v, 1.);
        }`,
      fragmentShader: 'uniform vec3 tint; void main(){ gl_FragColor = vec4(tint, 1.); }',
    }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  update(dt, car, sky, hour, H, month) {
    const e = sky.elev, on = hour > 14 && e < 9 && e > -5 ? 1 : 0, amt = this.u.amt;
    if (on && (!amt.value || Math.hypot(this.u.at.value.x - car.x, this.u.at.value.z - car.z) > 420)) {
      const x = car.x + Math.cos(car.h) * 190, z = car.z + Math.sin(car.h) * 190;
      this.u.at.value.set(x, H(x, z) + 62, z);
      amt.value = 0.001;
    }
    const swift = month > 2 && month < 8;
    this.u.wide.value = swift ? 2.2 : 1;
    amt.value = Math.max(0, Math.min(swift ? 0.12 : 1, amt.value + (on ? dt : -dt) * 0.12));
    this.mesh.visible = amt.value > 0;
  }
}
