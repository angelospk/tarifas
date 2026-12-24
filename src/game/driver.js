// Who is at the wheel. Only this browser knows: nobody else sees the driver, and passengers use the polite plural.
const STORE = 'tarifas-driver';
let woman = false;
try {
  woman = localStorage.getItem(STORE) === 'woman';
} catch {} // no storage: a man, as before

export const driver = {
  get woman() {
    return woman;
  },
  set woman(is) {
    woman = is;
    try {
      localStorage.setItem(STORE, is ? 'woman' : 'man');
    } catch {}
  },
};
/** Greek has a word for each of them. */
export const called = (him, her) => (woman ? her : him);
