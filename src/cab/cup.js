import * as THREE from 'three';
import { lerp, stuff } from './kit.js';

const DEEP = 0.108, WIDE = 0.0366, NARROW = 0.0262; // of what is in it

/** What is in the cup, for any level from 0 to 1. The foam always swims on top. */
export function drink(map) {
  const g = new THREE.CylinderGeometry(WIDE, NARROW, DEEP, 40, 1), p = g.attributes.position, uv = g.attributes.uv, full = p.array.slice();
  for (let i = 82; i < p.count; i++) uv.setXY(i, 0.5, full[i * 3 + 1] > 0 ? 0.98 : 0.02); // the two ends, after the side: foam above, coffee below
  const m = new THREE.Mesh(g, stuff({ map, roughness: 0.6 }));
  m.userData.fill = (level) => {
    for (let i = 0; i < p.count; i++) {
      const up = full[i * 3 + 1] > 0, k = up ? lerp(NARROW, WIDE, level) / WIDE : 1;
      p.setXYZ(i, full[i * 3] * k, up ? DEEP * level : 0, full[i * 3 + 2] * k);
    }
    p.needsUpdate = true;
  };
  m.userData.fill(1);
  return m;
}
