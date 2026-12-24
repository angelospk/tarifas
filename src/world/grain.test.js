import test from 'node:test';
import assert from 'node:assert/strict';
import { grain } from './grain.js';

const shader = (own = '') => ({ uniforms: {}, vertexShader: `${own}\n#include <common>\n#include <project_vertex>`, fragmentShader: `${own}\n#include <common>\n#include <normal_fragment_maps>\n#include <lights_physical_fragment>` });
const sends = (text) => [...text.matchAll(/varying \w+ ([^;]+);/g)].flatMap((m) => m[1].split(', '));

test('place and normal go from one half of a shader to the other once', () => {
  const coat = shader(), car = shader('varying vec3 vLoc; varying vec3 vNor;');
  for (const s of [coat, car]) grain(s, null, [0, 1, 1, 1]);
  for (const half of ['vertexShader', 'fragmentShader']) {
    assert.deepEqual(sends(coat[half]), ['vGP', 'vGN']);
    assert.deepEqual(sends(car[half]), ['vLoc', 'vNor']);
  }
  assert.match(car.fragmentShader, /#define vGP vLoc\n#define vGN vNor\n/);
});
