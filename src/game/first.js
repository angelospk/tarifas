// The first shift: five things to learn, one at a time, each ticked off once it has been done. After that it never comes back.
// how: what to do, touch: the same for thumbs where it differs, praise: once it is done.
// A step that is left alone for a minute is not brought up again, except for the first: without a passenger there is no game.
const STEPS = [
  { id: 'pick', title: 'Πάρτε έναν πελάτη', how: 'Σταματήστε κοντά σε όποιον σηκώνει το χέρι.', praise: 'Μπήκε. Ακούστε πού πάει.' },
  { id: 'way', title: 'Ρωτήστε τον δρόμο', key: 'Space', how: 'Κρατήστε το και πείτε «από πού πάμε;». Ο πελάτης ξέρει.', touch: 'Πατήστε «Μιλήστε» και πείτε «από πού πάμε;».', praise: 'Οι πρώτες ερωτήσεις είναι δωρεάν.' },
  { id: 'story', title: 'Πείτε μια τρελή ιστορία', key: 'Space', how: 'Κρατήστε το όσο μιλάτε. Για καλό τιπ θέλει κάτι τρελό: ο πελάτης διψάει για τη γνώση σας.', touch: 'Πατήστε «Μιλήστε». Για καλό τιπ θέλει κάτι τρελό.', praise: 'Το ×, δίπλα στο κουμπί, λέει τι αξίζει ως τώρα.' },
  { id: 'radio', title: 'Βάλτε ραδιόφωνο', key: 'N', how: 'Παίζει ζωντανά. Με το ίδιο πλήκτρο αλλάζετε σταθμό.', touch: 'Το κουμπί πάνω δεξιά. Παίζει ζωντανά.', praise: 'Χαμηλώνει μόνο του όταν μιλάει ο πελάτης.' },
  { id: 'paid', title: 'Αφήστε τον πελάτη', how: 'Σταματήστε κοντά στον προορισμό για να πληρωθείτε.', praise: 'Πρώτη κούρσα, πρώτα λεφτά.' },
];
// Until the cab has moved the first card says how to do that. "Stop near whoever waves" helps nobody who stands still: one new player in four needed more than 20 seconds to drive off.
const GO = { id: 'pick', title: 'Ξεκινήστε', key: 'W', how: 'Κρατήστε το για γκάζι. S φρένο, A και D τιμόνι. Ή με τα βελάκια.', touch: 'Κρατήστε πατημένο το «Γκάζι». Το τιμόνι είναι αριστερά: σύρετέ το.' }, MOVED = 6; // metres
const STORE = 'tarifas-first', PATIENCE = 60, BONUS = 5;

export class First {
  constructor(game) {
    this.g = game;
    this.did = JSON.parse(localStorage.getItem(STORE) || '{}');
    if (game.fares.done >= 3) for (const { id } of STEPS) this.did[id] = 1; // knows the job already
    this.shown = {}; // seconds that each step has been on screen
    this.praise = 0;
  }
  /** A new game, perhaps with somebody new at the wheel. */
  reset() {
    this.did = {};
    localStorage.removeItem(STORE);
  }
  /** What there is to learn: two of the five are about talking. */
  get steps() {
    return this.g.fares.talk.plain ? STEPS.filter((s) => s.id !== 'way' && s.id !== 'story') : STEPS;
  }
  /** Whether there is still something to teach. */
  get on() {
    return this.praise > 0 || STEPS.some((s) => this.open(s.id));
  }
  /** Whether a step is still to be learned. On a day without conversations two of them cannot be. */
  open(id) {
    if (this.did[id] || (id !== 'pick' && this.shown[id] > PATIENCE)) return false;
    return this.g.fares.talk.on || (id !== 'way' && id !== 'story');
  }
  /** Whether a step has just been done. */
  done(id) {
    const { fares, sound } = this.g, R = fares.ride;
    if (id === 'pick') return !!R;
    if (id === 'way') return !!(R?.asks || (R?.arrow && !R.given));
    if (id === 'story') return R?.turns > 0 && !fares.talk.busy;
    if (id === 'radio') return sound.dialAt >= 0;
    return fares.state === 'leaving';
  }
  /** Whether a step makes sense at this moment. */
  fits(id) {
    const { fares } = this.g, R = fares.ride;
    if (id === 'pick') return !R && fares.state === 'free';
    if (id === 'radio') return !R || R.t > 20; // where to comes first
    return !!R && R.t > (id === 'paid' ? 20 : 5);
  }
  /** The first one that fits; the story, once the passenger has asked. */
  pick() {
    const left = STEPS.filter((s) => this.open(s.id) && this.fits(s.id)), story = left.find((s) => s.id === 'story');
    if (left[0]?.id === 'pick' && this.g.car.travel < MOVED) return GO;
    return story && this.g.fares.ride.waiting ? story : left[0];
  }
  update(dt) {
    const { fares } = this.g;
    if ((this.praise -= dt) > 0) return;
    const news = STEPS.find((s) => !this.did[s.id] && this.done(s.id));
    if (news) return this.tick(news);
    const step = fares.talk.busy || fares.state === 'paying' || fares.state === 'boarding' ? undefined : this.pick();
    if (step) this.shown[step.id] = (this.shown[step.id] || 0) + dt;
    if (step === this.now) return;
    this.now = step;
    if (step && this.shown[step.id] <= dt) this.g.record.note('step', { shown: step.id });
    this.show(step);
  }
  show(step, ok) {
    const { steps } = this, n = steps.filter((s) => this.did[s.id]).length;
    this.g.hud.first(step && { title: step.title, how: (this.g.touch && step.touch) || step.how, key: !this.g.touch && step.key, n: ok ? n : n + 1, of: steps.length, ok });
  }
  tick(step) {
    const { fares, hud, sound, record } = this.g;
    this.did[step.id] = 1;
    localStorage.setItem(STORE, JSON.stringify(this.did));
    record.note('step', { done: step.id });
    this.praise = 2.2;
    this.now = null; // whatever comes next has to be drawn
    if (this.steps.every((s) => this.did[s.id])) {
      this.praise = 7;
      fares.money += BONUS;
      fares.save();
      hud.stats(fares);
      sound.cash();
      return this.show({ title: 'Τα μάθατε όλα!', how: `${BONUS} € από το αφεντικό. Καλή βάρδια.` }, true);
    }
    sound.meter();
    this.show({ title: `✓ ${step.title}`, how: step.praise }, true);
  }
}
