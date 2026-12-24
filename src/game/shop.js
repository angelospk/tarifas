// A pass, bought in the middle of a shift: the same pages as behind the menu, over the street. Meanwhile the cab stands and the passenger waits, and afterwards the ride goes on with somebody who hears what one says.
import { buy } from '../ui/pay.js';
import { Sheets } from '../ui/sheet.js';

const LONG = 10 * 60e3; // milliseconds: for as long as this whoever pays is there, however still. What they do in Stripe's form we do not see

export class Shop {
  /** root: where the pages go, over everything in it. */
  constructor(game, root) {
    this.g = game;
    this.sheets = new Sheets(root, { set inert(on) { for (const e of root.children) if (!e.matches('.sheet, .veil')) e.inert = on; } }, () => this.shut());
  }
  /** at: what they have pressed, which is also what the page grows out of. */
  async open([from, at]) {
    const { hud, fares, record } = this.g, { talk } = fares;
    if (hud.card || !talk.price) return;
    let rested = false;
    const card = (hud.card = {
      holds: true, // nothing goes on in the cab until it is closed
      close: () => (this.sheets.e ? this.sheets.back() : this.shut()), // the page may still be on its way
      /** Whoever steps on the gas has seen enough, but not of a payment. What was held down when it opened does not count. */
      free: (driving) => (!driving ? (rested = true) : rested && this.sheets.kind !== 'till' && card.close()),
    });
    record.note('shop', { at, ride: !!fares.ride });
    const { sale } = await import('../ui/sale.js').catch(() => ({}));
    if (hud.card !== card) return; // and they have not waited for it
    if (!sale) return (hud.card = null), hud.toast('Δεν άνοιξε. Δοκιμάστε ξανά σε λίγο.');
    sale('talk', from, this.sheets, talk.can, (id) => record.use(id), (what, b) => ((this.since = performance.now()), buy(hud, what, b, this.sheets, { on: 'Πίσω στο ταξί', then: () => this.hears(), late: () => this.hears(), renew: true })));
  }
  /** They have a pass now: time for the microphone. */
  async hears() {
    const { hud, fares } = this.g, why = await fares.talk.allow();
    hud.toast(why || (fares.ride ? 'Ο πελάτης σάς ακούει. Πείτε του κάτι.' : 'Ο επόμενος πελάτης θα σας ακούει.'), 7);
  }
  shut() {
    this.g.hud.card = null;
    document.activeElement?.blur(); // the next press of the space bar is for the passenger, not for a button
  }
  /** Whether somebody is at the till. */
  get paying() {
    return !!this.sheets.e && this.sheets.kind === 'till' && performance.now() - this.since < LONG;
  }
}
