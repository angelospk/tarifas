import assert from 'node:assert/strict';
import { test } from 'node:test';
import { corrected, sort } from '../../tools/known.mjs';

/** What becomes of a house of this sort and height with these tags. */
const after = (style, height, tags, area = 300) => {
  const t = { building: 'yes', ...tags }, said = sort(t, area, 7);
  return said && corrected({ style, height }, t, said);
};

test('a school is no block of flats, and a cottage has two floors', () => {
  assert.deepEqual(after(0, 16.5, { amenity: 'school' }), [5, 0]);
  const [style, height] = after(0, 16.5, { building: 'house' });
  assert.ok(style === 0 && height < 11, `${style}, ${height}`);
  assert.equal(after(0, 16.5, { building: 'apartments' }), null);
});

test('what the map knew already stays', () => {
  assert.deepEqual(after(0, 16.5, { building: 'house', 'building:levels': '5' }), null);
  assert.deepEqual(after(0, 4.1, { building: 'house' }), [0, 0], 'never higher than it was');
  assert.deepEqual(after(2, 16.5, { amenity: 'bank', name: 'Υπουργείο' }), [2, 0], 'an office stays an office');
  assert.deepEqual(after(4, 10, { building: 'church', amenity: 'place_of_worship', start_date: '1890' }), [4, 0], 'and an old church a church');
});
