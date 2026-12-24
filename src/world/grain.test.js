import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grain } from './grain.js';

const shader = (more) => ({
  uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>',
  fragmentShader: '#include <common>\n#include <normal_fragment_maps>\n#include <lights_physical_fragment>', ...more,
});

test('the grain hands over its own place and direction', () => {
  const s = shader();
  grain(s, null, [0, 1, 1, 1]);
  for (const half of [s.vertexShader, s.fragmentShader]) assert.match(half, /varying vec3 vGP, vGN;/);
  assert.match(s.vertexShader, /vGP = position; vGN = normal;/);
});

test('a shader that hands them over already does not do it twice: some machines allow only fifteen such values', () => {
  const s = shader({ grainAt: ['vLoc', 'vNor'] });
  grain(s, null, [0, 1, 1, 1]);
  assert.doesNotMatch(s.vertexShader + s.fragmentShader, /vGP|vGN|varying|undefined/);
  assert.match(s.fragmentShader, /abs\(vNor\)[^;]*p = vLoc \*/);
});
