// The glow of hazard lights, and of the blue ones on a police car. The lamps themselves are a few centimetres large, and somebody who stands at the kerb has to be understood from down the street.
import * as THREE from 'three';
import { VAN } from '../game/flow.js';

const MOST = 24; // cars at once. Those of the traffic are 250 metres apart from each other, but drivers put theirs on where they like
const BLUE = [[0, 0.1], [0.15, 0.25], [0.5, 0.6], [0.65, 0.75]]; // when they flash, in parts of a turn: the left one twice, then the right one
const _p = new THREE.Vector3();

export class Hazards {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    this.at = new THREE.BufferAttribute(new Float32Array(MOST * 4 * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST * 4 * 3), 3));
    g.setAttribute('at', this.at);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      // adds light and leaves the picture's cover alone, as in cab/fumes.js
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      // each stands where its lamp is, and is drawn a little nearer to the eye, or the bodywork would cover it
      vertexShader: 'attribute vec4 at; varying float vK; void main(){ vec4 v = viewMatrix * vec4(at.xyz, 1.); v.xyz *= 1. - .3 / max(length(v.xyz), 1.); vK = at.w; gl_Position = projectionMatrix * v; gl_PointSize = at.w == 0. ? 0. : clamp(projectionMatrix[1][1] * 280. / -v.z, 9., 110.) * (at.w < 0. ? 2.4 : 1.); }',
      fragmentShader: 'varying float vK; void main(){ float r = max(1. - length(gl_PointCoord - .5) * 2., 0.); gl_FragColor = vec4((vK < 0. ? vec3(.05, .22, 1.3) : vec3(1., .3, .01)) * abs(vK) * (.4 * r * r + 4. * pow(r, 9.)), 1.); }',
    }));
    this.points.frustumCulled = this.points.visible = false;
    scene.add(this.points);
    this.n = 0;
  }
  /** One car whose lamps are lit just now, and where it stands. */
  add(c, matrix) {
    if (this.n + 4 > MOST * 4) return;
    const low = c.kind < 2; // a saloon or a small car: round at the corners, with the front lamps under the bonnet
    for (const end of [-1, 1]) for (const side of [-1, 1]) {
      _p.set(end * (c.len / 2 - (low ? 0.16 : 0)), end > 0 ? (low ? 0.65 : 0.8) : c.kind === VAN ? 1.55 : low ? 0.81 : 0.9, side * c.hw * 0.87).applyMatrix4(matrix);
      this.at.setXYZW(this.n++, _p.x, _p.y, _p.z, 1);
    }
  }
  /** The bar on the roof of a police car that has stopped somebody. */
  flash(matrix, time) {
    const t = (time * 1.1) % 1, k = BLUE.findIndex(([a, b]) => t >= a && t < b);
    if (k < 0 || this.n >= MOST * 4) return;
    _p.set(-0.1, 1.56, k < 2 ? -0.42 : 0.42).applyMatrix4(matrix);
    this.at.setXYZW(this.n++, _p.x, _p.y, _p.z, -1);
  }
  /** All of them are in. */
  show() {
    const { at, points, n } = this;
    if (n || points.visible) {
      for (let i = n; i < at.count; i++) at.setW(i, 0);
      at.needsUpdate = true;
    }
    points.visible = n > 0;
    this.n = 0;
  }
}
