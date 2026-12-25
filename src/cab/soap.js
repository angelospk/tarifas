// Foam on the windscreen, from whoever washes it at a red light (street/washer.js), and the tool that he does it with. The foam is a small map of the glass, a centimetre to a dot, on which the
// sponge lays it and the rubber takes it away. If he does not get to finish, the wipers do it, as far as they reach.
import * as THREE from 'three';
import { WIPE } from './glass.js';
import { compiled, rbox, skin, stuff, V } from './kit.js';

const W = 137, H = 81, STEP = 0.01; // dots across and up, and metres from one to the next
const HALF = 0.2, DEEP = { soap: 0.05, wipe: 0.012 }; // of the head of the tool: half its length, and how much of the glass it covers to either side of it
const DRIES = 0.045, FLIES = 0.11; // how much of the foam goes in a second by itself, and in the wind
const TILE = 128;

/** Bubbles, to be laid side by side: how far it is to the edge of the nearest one, and a number of its own. */
function bubbles() {
  const n = 11, d = new Uint8Array(TILE * TILE * 4), at = Array.from({ length: n * n }, () => [Math.random(), Math.random(), Math.random()]);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const u = (x / TILE) * n, v = (y / TILE) * n, i = Math.floor(u), j = Math.floor(v);
    let a = 9, b = 9, own = 0;
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
      const [ox, oy, r] = at[((j + q + n) % n) * n + ((i + p + n) % n)], l = Math.hypot(i + p + ox - u, j + q + oy - v) + r * 0.25;
      if (l < a) (b = a), (a = l), (own = r);
      else if (l < b) b = l;
    }
    d.set([Math.min(255, (b - a) * 300), own * 255, Math.min(255, a * 200), 255], (y * TILE + x) * 4);
  }
  const t = new THREE.DataTexture(d, TILE, TILE);
  Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return t;
}

const material = (glass, map, light) =>
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tWorld: glass.tWorld, tNoise: glass.tNoise, tMap: { value: map }, tBubbles: { value: bubbles() }, light },
    vertexShader: 'varying vec2 vU; varying vec4 vC; void main(){ vU = uv; gl_Position = vC = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D tWorld, tNoise, tMap, tBubbles; uniform vec3 light; varying vec2 vU; varying vec4 vC;
      // how thick it lies here: d as the sponge has laid it, thinner in streaks along its way, and full of bubbles
      float deep(vec2 m, float d, out float rim){
        vec3 cloud = texture2D(tNoise, m * vec2(1.7, 1.1)).rgb, run = texture2D(tNoise, m * vec2(3.4, .7) + cloud.rg * .18).rgb;
        float big = texture2D(tBubbles, m * 8.3 + cloud.gb * .09).r, small = texture2D(tBubbles, m * 19.7 + .4 + cloud.rg * .1).r;
        rim = max(smoothstep(.4, .02, big) * .65, smoothstep(.5, .05, small) * .7);
        return d * (.42 + .9 * run.g + .8 * (cloud.g - .5)) + rim * .2 * d - .06 * d;
      }
      void main(){
        vec2 m = vU * vec2(1.36, .8);
        vec3 soft = texture2D(tNoise, m * vec2(1.9, 1.5)).rgb;
        float d = texture2D(tMap, vU + (soft.gb - .5) * vec2(.022, .024)).r, rim, rim2;
        if (d < .012) discard;
        float h = deep(m, d, rim), up = deep(m + vec2(.0012, .0035), d, rim2), body = smoothstep(.3, .86, h), lace = smoothstep(.0, .2, d);
        float a = clamp(mix(lace * (.6 + .3 * rim) * (.55 + .45 * smoothstep(.2, .6, d)), .985, body), 0., .985);
        // lit by the sky from outside, and what is behind shines through as colour without a shape: he himself, a red light, a street lamp
        vec2 s = vC.xy / vC.w * .5 + .5, wide = vec2(1., dFdy(s.y) / max(dFdx(s.x), 1e-6)); float own = texture2D(tBubbles, m * 13.).g * 6.3; vec3 back = vec3(0.), all = vec3(0.);
        for (int i = 0; i < 6; i++) {
          float a = float(i) * 1.0472 + own; vec2 o = vec2(cos(a), sin(a)) * wide;
          back += min(textureLod(tWorld, clamp(s + o * (.012 + .004 * float(i)), .01, .99), 3.).rgb, vec3(4.)) / 6.;
          all += min(textureLod(tWorld, clamp(s + o * .12, .01, .99), 5.).rgb, vec3(2.)) / 6.;
        }
        float shade = 1. + clamp((h - up) * 1.7, -.24, .2) - .16 * smoothstep(.62, .3, texture2D(tNoise, m * vec2(.9, .7) + .3).g);
        vec3 white = mix(light, vec3(dot(light, vec3(.3, .5, .2))), .7) * vec3(.97, 1., 1.05);
        gl_FragColor = vec4((white * mix(.72, 1.4, body) + all * .3 * body) * shade + back * mix(.62, .14, body), a);
      }`,
  });

export class Soap {
  foam = new Float32Array(W * H);
  busy = false; // somebody is at it: the wipers let him
  done = false; // he has finished, and the few lines that are left dry by themselves
  left = 0; // how much of it there is, from 0 to 1
  light = { value: new THREE.Color() };
  swung = 0;
  constructor(cabin, view) {
    Object.assign(this, { cabin, view });
  }
  /** Made when it is first wanted, while he walks up to the cab. True once it can be shown. */
  get ready() {
    this.making ??= this.make().then(() => (this.made = true), (e) => (console.warn('[soap]', e.message), setTimeout(() => (this.making = null), 20e3)));
    return !!this.made;
  }
  async make() {
    const { cabin } = this, S = cabin.screenAt;
    this.bytes = new Uint8Array(W * H);
    this.map = new THREE.DataTexture(this.bytes, W, H, THREE.RedFormat);
    Object.assign(this.map, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
    const rows = Array.from({ length: 15 }, (_, r) => Array.from({ length: 33 }, (_, c) => { const p = S((c / 32) * 1.36, (r / 14) * 0.8); return [p.x + 0.0025, p.y + 0.0035, p.z]; }));
    this.sheet = new THREE.Mesh(skin(rows), material(cabin.glass, this.map, this.light));
    this.sheet.renderOrder = 5; // over the bonnet and the wipers, which are outside of it
    this.sheet.frustumCulled = false;
    // the tool: x runs along its pole towards his hand, z along the head, and the rubber looks down
    const all = new THREE.Group(), part = (g, o, m = new THREE.Mesh(g, stuff(o))) => ((m.castShadow = false), (m.frustumCulled = false), all.add(m), m), steel = { color: 0xb9bdc0, metalness: 0.9, roughness: 0.35 };
    this.pole = part(new THREE.CylinderGeometry(0.0115, 0.0115, 1, 12).rotateZ(Math.PI / 2).translate(0.5, 0, 0), { color: 0xd8b52a, roughness: 0.45 });
    part(new THREE.CylinderGeometry(0.016, 0.0125, 0.13, 12).rotateZ(Math.PI / 2).translate(0.075, 0.002, 0), { color: 0x15171a, roughness: 0.6 });
    part(rbox(0.024, 0.02, HALF * 2, 0.006), steel).position.y = 0.012;
    this.rubber = part(rbox(0.005, 0.03, HALF * 2 + 0.012, 0.0015), { color: 0x101113, roughness: 0.6 });
    this.rubber.position.y = -0.006;
    this.sponge = part(rbox(0.075, 0.042, HALF * 2 - 0.02, 0.014), { color: 0x3f78b5, roughness: 0.95 });
    this.sponge.position.y = 0.012;
    this.tool = all;
    const g = new THREE.Group();
    g.add(this.sheet, all);
    this.sheet.visible = all.visible = false;
    cabin.scene.add(g);
    cabin.hideRear.push(g); // the mirror does without, and shows it again after that
    this.reach = this.reached();
    await compiled(this.view, cabin, [g]);
  }

  /** Which dots each of the two wipers reaches, and how far it has swung by then. */
  reached() {
    return WIPE.blades.map(({ at, r0, r1 }) => Float32Array.from({ length: W * H }, (_, i) => {
      const dx = (i % W) * STEP - at[0], dy = Math.floor(i / W) * STEP - at[1], l = Math.hypot(dx, dy);
      if (l <= WIPE.off) return -1;
      const r = Math.sqrt(l * l - WIPE.off ** 2), a = Math.atan2(dy, dx) - Math.asin(WIPE.off / l) - WIPE.base;
      return r < r0 || r > r1 || a < 0 || a > WIPE.sweep ? -1 : a;
    }));
  }

  /** The tool at a place on the glass, held by a hand somewhere outside, both in the cab's own metres. off: how far it is lifted, soap: which side of it is down. */
  hold(x, y, off, soap, to) {
    const { tool } = this, S = this.cabin.screenAt, p = S(x, y), up = S(x, Math.min(y + 0.05, 0.79), V()).sub(S(x, Math.min(y + 0.05, 0.79) - 0.05, V())).normalize(), N = V(up.y, -up.x, 0).normalize();
    p.addScaledVector(N, 0.016 + 0.1 * off);
    const X = V().copy(to).sub(p), far = X.length(), Z = V().crossVectors(X.normalize(), N).normalize(), Y = V().crossVectors(Z, X);
    tool.position.copy(p);
    tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    this.pole.scale.x = far + 0.06; // it slides through his hand
    this.sponge.visible = soap, this.rubber.visible = !soap;
    tool.visible = true;
    this.turn = Math.atan2(Z.dot(up), Z.z); // how the head lies on the glass
  }
  /** Somebody begins. */
  start() {
    (this.busy = true), (this.done = false), (this.last = null);
  }
  /** And goes. done: when he has finished. */
  stop(done) {
    if (this.tool) this.tool.visible = false;
    (this.busy = false), (this.done = !!done);
  }
  /** The head has moved to here: foam under it, or none any more. */
  stroke(x, y, does) {
    const { last, foam, turn = 0 } = this, from = last?.does === does ? last : { x, y }, n = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y) / 0.008)), c = Math.cos(turn), s = Math.sin(turn), deep = DEEP[does], R = HALF + deep;
    for (let k = 1; k <= n; k++) {
      const px = from.x + ((x - from.x) * k) / n, py = from.y + ((y - from.y) * k) / n;
      for (let j = Math.max(0, Math.ceil((py - R) / STEP)); j <= Math.min(H - 1, (py + R) / STEP); j++) for (let i = Math.max(0, Math.ceil((px - R) / STEP)); i <= Math.min(W - 1, (px + R) / STEP); i++) {
        const dx = i * STEP - px, dy = j * STEP - py, along = Math.abs(dx * c + dy * s), across = Math.abs(dy * c - dx * s), q = j * W + i;
        if (along > HALF || across > deep) continue;
        if (does === 'soap') foam[q] = Math.max(foam[q], Math.min(1, (HALF - along) * 22) * (1 - 0.35 * (across / deep) ** 2));
        else foam[q] = Math.min(foam[q], along > HALF - 0.012 ? 0.34 : 0); // both ends of the rubber leave a line
      }
    }
    this.last = { x, y, does };
    this.changed = true;
  }
  /** swing: how far the wipers are out, speed: of the cab, in m/s, shown: not in a film. Says whether the wipers are wanted. */
  update(dt, swing, speed, shown) {
    const { foam, reach, sheet } = this, was = this.swung;
    this.swung = swing;
    if (!this.made) return false;
    if (this.left && !this.busy) {
      const gone = (DRIES + FLIES * Math.min(1, speed / 12)) * dt, a = Math.min(was, swing) - 0.02, b = Math.max(was, swing) + 0.02;
      for (let q = 0; q < foam.length; q++) {
        if (!foam[q]) continue;
        if (b - a > 0.045) for (const r of reach) if (r[q] >= a && r[q] <= b) foam[q] = foam[q] > 0.3 ? 0.16 : 0; // the first stroke leaves a film
        foam[q] = Math.max(0, foam[q] - gone);
      }
      this.changed = true;
    }
    if (this.changed) {
      let sum = 0, most = 0;
      for (let q = 0; q < foam.length; q++) (this.bytes[q] = foam[q] * 255), (sum += foam[q]), reach.some((r) => r[q] >= 0) && foam[q] > most && (most = foam[q]);
      (this.left = sum / foam.length), (this.most = most);
      this.map.needsUpdate = true;
      this.changed = false;
    }
    sheet.visible = shown && this.left > 0;
    if (!shown) this.tool.visible = false;
    return shown && !this.busy && !this.done && this.most > 0.1;
  }
}
