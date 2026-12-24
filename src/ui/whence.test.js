import assert from 'node:assert/strict';
import { test } from 'node:test';
import { whence } from './whence.js';

test('greetings come from a place the way people say it', () => {
  assert.equal(whence('στο Σύνταγμα'), 'το Σύνταγμα');
  assert.equal(whence('στα Προπύλαια, στο Πανεπιστήμιο'), 'τα Προπύλαια');
  assert.equal(whence('στους Αμπελοκήπους, στο μετρό'), 'τους Αμπελοκήπους');
  assert.equal(whence(null, 'Πανεπιστημίου'), 'την Πανεπιστημίου');
  assert.equal(whence(null, 'Λεωφόρος Κηφισίας'), 'την Κηφισίας');
  assert.equal(whence(null, 'Λεωφόρος Ανδρέα Συγγρού'), 'την Ανδρέα Συγγρού');
  assert.equal(whence(null, 'Μιχαλακοπούλου'), 'τη Μιχαλακοπούλου');
  assert.equal(whence(null, 'Μπουμπουλίνας'), 'την Μπουμπουλίνας');
  assert.equal(whence(null, '3ης Σεπτεμβρίου'), 'την 3ης Σεπτεμβρίου');
  assert.equal(whence(null, 'Βασιλίσσης Σοφίας'), 'τη Βασιλίσσης Σοφίας');
  assert.equal(whence(), 'την Αθήνα');
});
