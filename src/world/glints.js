// The lights at the end of the street: every lamp and every traffic light as one dot, as large as a dot can be told apart, however far away it is.
// The lamps themselves are thinner than a pixel there. All of them are drawn in one go, one corner each.
import * as THREE from 'three';
import { U } from './materials.js';
import { height, SHOWN } from './lights.js';
import { lightState } from '../game/nav.js';

const FROM = 45, TO = 110; // metres: nearer than the first one sees the lamp itself, further away than the second only the dot
const HEAD = 0.36, LENS = [2.65, 2.95, 3.25]; // the lights of a traffic light: how far they stand out, and how high green, amber and red are (props.js)

export class Glints {
  constructor(scene, city) {
    this.city = city;
    this.version = -1;
    this.mesh = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNight: U.night, uEdge: U.edge, px: { value: 2 } },
      vertexShader: /* glsl */ `
        attribute vec3 tone; attribute vec2 way; uniform vec4 uEdge; uniform float uNight, px, fogDensity; varying vec3 vC;
        void main(){
          vec4 v = viewMatrix * vec4(position, 1.); float d = length(v.xyz); vec2 to = cameraPosition.xz - position.xz;
          v.xyz *= 1. - min(.5, .8 / d); // before its own lamp
          gl_Position = projectionMatrix * v;
          gl_PointSize = max(1.6, px * min(1., 180. / d)); // the last ones of an avenue stand so close together that they would be one white line
          // way: a traffic light is seen from in front, by day as well; a lamp from all sides, at night
          bool lamp = way.x == 0. && way.y == 0.;
          float f = d * fogDensity, k = lamp ? uNight : (.35 + .65 * uNight) * smoothstep(.1, .5, dot(normalize(to), way));
          k *= smoothstep(${FROM}., ${TO}., d) * smoothstep(uEdge.w, uEdge.z, distance(position.xz, uEdge.xy)) * exp(-f * f) * min(1.2, 2e4 / (d * d));
          vC = tone * k;
          if (k < .004) gl_Position = vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC;
        void main(){ vec2 q = gl_PointCoord * 2. - 1.; gl_FragColor = vec4(vC * smoothstep(1.2, .1, q.x * q.x + q.y * q.y), 1.); }`,
    }));
    const { mesh } = this;
    mesh.material.customProgramCacheKey = () => 'glints';
    mesh.material.userData.moves = true; // the start does not wait for it (warm.js)
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.onBeforeRender = (r) => {
      mesh.material.uniforms.px.value = (r.getRenderTarget()?.height ?? r.domElement.height) * 0.0032;
      mesh.material.uniformsNeedUpdate = true;
    };
    scene.add(mesh);
  }
  build() {
    const at = [], tone = [], way = [];
    this.signals = [];
    for (const c of this.city.chunks.values()) {
      if (!c.lights) continue;
      for (let L = c.lights, k = 0; k < L.length; k += 7) at.push(L[k], L[k + 1] + height(L[k + 3]) - 0.05, L[k + 2]), tone.push(L[k + 4], L[k + 5], L[k + 6]), way.push(0, 0);
      this.signals.push(...c.signals);
    }
    this.lamps = at.length / 3;
    for (const { x, y, z, cs, sn } of this.signals) at.push(x + cs * HEAD, y, z + sn * HEAD), tone.push(0, 0, 0), way.push(cs, sn);
    const g = this.mesh.geometry;
    g.dispose();
    for (const [name, a, n] of [['position', at, 3], ['tone', tone, 3], ['way', way, 2]]) g.setAttribute(name, new THREE.BufferAttribute(Float32Array.from(a), n));
    g.setDrawRange(0, at.length / 3);
    this.states = new Map(this.signals.map((s) => [s.key, null]));
    this.fresh = true;
  }
  /** time: the city's, which the traffic lights go by. */
  update(time) {
    if (this.version !== this.city.pieces) (this.version = this.city.pieces), this.build();
    let news = this.fresh;
    for (const [key, was] of this.states) {
      const state = lightState(key >> 2, key & 3, time);
      if (state !== was) this.states.set(key, state), (news = true);
    }
    if (!news) return;
    this.fresh = false;
    const { position, tone } = this.mesh.geometry.attributes;
    this.signals.forEach((s, i) => {
      const state = this.states.get(s.key), n = this.lamps + i;
      position.setY(n, s.y + (LENS[state] ?? 0));
      tone.setXYZ(n, ...(SHOWN[state] ?? [0, 0, 0]));
    });
    position.needsUpdate = tone.needsUpdate = true;
  }
}
