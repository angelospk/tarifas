// «Έχω κωδικό»: a field for it. In the queue it is behind one line, in the menu it has a page.

/** onCode(text) says what is wrong with it, or nothing when it was good. open: without the line. code: is in the field already. */
export function codeForm(onCode, open, code = '') {
  const e = document.createElement(open ? 'div' : 'details');
  e.className = 'code';
  e.innerHTML = `${open ? '' : '<summary>Έχω κωδικό</summary>'}<form><input name="code" aria-label="Ο κωδικός σας" placeholder="ΧΧΧΧ-ΧΧΧΧ" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="20" required><button>Μπείτε</button><p class="wrong" role="status"></p></form>`;
  const f = e.querySelector('form'), field = f.querySelector('input'), b = f.querySelector('button'), says = f.querySelector('p');
  field.value = code;
  e.ontoggle = () => e.open && field.focus({ preventScroll: true });
  field.oninput = () => (says.textContent = '');
  for (const t of ['keydown', 'keyup']) f.addEventListener(t, (k) => k.key !== 'Escape' && k.stopPropagation()); // letters, and not the wheel
  f.onsubmit = async (s) => {
    s.preventDefault();
    b.disabled = true;
    says.textContent = 'Το ψάχνουμε…'; // in the menu this can take as long as the map
    const wrong = await onCode(field.value);
    b.disabled = false;
    says.textContent = wrong || '';
    if (!wrong) return (field.value = ''), (e.open = false);
    field.select();
  };
  return e;
}
