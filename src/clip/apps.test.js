import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UPLOAD, caption, signs } from './apps.js';

test('what is written under a film', () => {
  assert.match(caption('Η φουσκωτή Ακρόπολη'), /^Σήμερα στο ταξί: «Η φουσκωτή Ακρόπολη»\.\ntarifas\.cab @tarifas\.cab /);
  assert.match(caption(), /^Σήμερα στο ταξί, με πελάτη\.\ntarifas\.cab /); // a story without a title
});

test('every place where a film goes has its sign', () => {
  for (const n of ['whatsapp', ...Object.keys(UPLOAD)]) assert.match(signs(n), /<path d="M[^"]{100,}"/);
});
