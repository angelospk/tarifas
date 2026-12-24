// Where a card comes from.
export const upper = (s) => s.toLocaleUpperCase('el').normalize('NFD').replace(/\u0301/g, '').normalize('NFC');

/** Where from, as one says it: «την Πανεπιστημίου», «τη Συγγρού», «το Σύνταγμα». known: a place everybody knows, as in places.json («στο Σύνταγμα»). street: a name from the map. */
export function whence(known, street) {
  if (known) return known.split(',')[0].replace(/^σ(?=τ)/, '');
  if (!street) return 'την Αθήνα';
  const name = street.replace(/ *\(.*\)/, '').replace(/^(Λεωφόρος|Οδός) /, ''), first = upper(name);
  return `${/^([ΑΕΗΙΟΥΩΚΠΤΞΨ\d]|ΓΚ|ΜΠ|ΝΤ)/.test(first) ? 'την' : 'τη'} ${name}`;
}
