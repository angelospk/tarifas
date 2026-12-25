// The first ride of somebody new. One line at a time on the blue sign, the next thing to do and nothing else: how to drive off, whom to look for, where to stop.
// After that the passenger says where to go, and there is nothing left to explain.
const MOVED = 6; // metres. One new player in four needed more than 20 seconds to drive off

export class First {
  constructor(game) {
    this.g = game;
  }
  /** Until the first passenger has paid. */
  get on() {
    return !this.g.fares.done;
  }
  /** Still at the kerb. */
  get still() {
    return this.on && this.g.car.travel < MOVED;
  }
  /** What the sign says while the cab is empty. at: '' as long as nobody is in sight, 'here' where they come over to a cab that stops, otherwise their side of the road. */
  line(at) {
    const { touch, pad } = this.g, { rt, lt } = pad?.on ? pad.names : {};
    if (this.still) return rt ? `Γκάζι με το ${rt}, τιμόνι με τον αριστερό μοχλό` : touch ? 'Γκάζι δεξιά, τιμόνι αριστερά' : 'Γκάζι με το W, τιμόνι με A και D, ή με τα βελάκια';
    if (at === 'here') return `Σταματήστε εδώ${lt ? `, με το ${lt}` : touch ? '' : ', με το S'}. Θα έρθει ο πελάτης`;
    return at ? `Κάποιος κάνει νόημα ${at}. Σταματήστε κοντά του` : 'Ψάξτε κάποιον που σηκώνει το χέρι';
  }
}
