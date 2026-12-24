// Driving with two thumbs: the left one steers by sliding, the right one has the pedals.
// Dragging anywhere else still turns the head. Everything here is only made on devices without a mouse.
export const TOUCH = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
if (TOUCH) document.body.classList.add('touch');

/** Goes on hearing from a finger that slides off the button. Browsers refuse while the pointer is locked. */
export function hold(button, { pointerId }) {
  try {
    button.setPointerCapture(pointerId);
  } catch {}
}

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const HORN = 'M3 10v4h4l6 5V5L7 10H3zm13.5 2a4 4 0 0 0-2-3.4v6.8a4 4 0 0 0 2-3.4zm-2-8v2.1a6.2 6.2 0 0 1 0 11.8V20a8.2 8.2 0 0 0 0-16z';
const MAP = 'M9 4 3 6.2V20l6-2.2 6 2.2 6-2.2V4l-6 2.2L9 4zm.8 2.2 4.4 1.6v10l-4.4-1.6v-10z';
const RADIO = 'M6.5 7 17 3.2l.6 1.6L11.4 7H20a1.6 1.6 0 0 1 1.6 1.6v9.8A1.6 1.6 0 0 1 20 20H4a1.6 1.6 0 0 1-1.6-1.6V8.6A1.6 1.6 0 0 1 4 7h2.5zM8 10.2a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6zm5.6.6v1.8h5.4v-1.8h-5.4zm0 3.4V16h5.4v-1.8h-5.4z';
const SMOKE = 'M2 15.4h13.4v3.4H2zm14.8 0h1.9v3.4h-1.9zm3.3 0H22v3.4h-1.9zM16.9 13.4c0-3.4-3.6-2.7-3.6-5.3 0-1.8 1.5-2.2 1.5-4.1h1.9c0 2.7-1.5 2.8-1.5 4 0 1.2 3.6 1 3.6 5.4z';

const PHOTO = 'M8.6 5 7.2 7H4a1.8 1.8 0 0 0-1.8 1.8v9A1.8 1.8 0 0 0 4 19.6h16a1.8 1.8 0 0 0 1.8-1.8v-9A1.8 1.8 0 0 0 20 7h-3.2l-1.4-2zM12 9.2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm0 1.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2z';

export class Touch {
  /** on: { horn(down), map(), radio(), smoke(), photo() } */
  constructor(root, on) {
    this.gas = this.brake = this.steer = 0;
    const box = document.createElement('div');
    box.className = 'pads';
    box.innerHTML = `<div class="wheel" aria-label="Τιμόνι"><i></i></div>
      <button class="pedal brake" aria-label="Φρένο και όπισθεν"><b>Φρένο</b></button><button class="pedal gas" aria-label="Γκάζι"><b>Γκάζι</b></button>
      <div class="extras"><button data-do="horn" aria-label="Κόρνα">${icon(HORN)}</button><button data-do="map" aria-label="Χάρτης">${icon(MAP)}</button><button data-do="radio" aria-label="Ραδιόφωνο: σταθμός και ένταση">${icon(RADIO)}</button><button data-do="photo" aria-label="Κάρτα για φίλους">${icon(PHOTO)}</button><button data-do="smoke" aria-label="Τσιγάρο">${icon(SMOKE)}</button></div>`;
    root.append(box);
    const wheel = box.querySelector('.wheel'), knob = wheel.firstChild;
    let from = null;
    const turn = (x) => {
      // full lock at 90 px, gentle around the middle
      const v = Math.max(-1, Math.min(1, (x - from) / 90));
      this.steer = Math.sign(v) * Math.abs(v) ** 1.35;
      knob.style.translate = `${v * 62}px 0`;
    };
    const press = (e, down, move, up) => {
      let finger = null;
      e.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        hold(e, ev);
        finger = ev.pointerId;
        e.classList.add('down');
        down(ev);
      });
      // on the page, not on the button: a finger that could not be held lets go somewhere else
      if (move) addEventListener('pointermove', (ev) => ev.pointerId === finger && move(ev));
      for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (ev) => {
        if (ev.pointerId !== finger) return;
        finger = null;
        e.classList.remove('down');
        up();
      });
      e.addEventListener('contextmenu', (ev) => ev.preventDefault());
    };
    press(wheel, (e) => ((from = e.clientX), turn(from)), (e) => from !== null && turn(e.clientX), () => ((this.steer = 0), (from = null), (knob.style.translate = '')));
    press(box.querySelector('.gas'), () => (this.gas = 1), null, () => (this.gas = 0));
    press(box.querySelector('.brake'), () => (this.brake = 1), null, () => (this.brake = 0));
    const act = (n) => box.querySelector(`[data-do=${n}]`);
    press(act('horn'), () => on.horn(true), null, () => on.horn(false));
    press(act('map'), on.map, null, () => {}); // not on a click: with the other thumb on the wheel or the gas there is none
    press(act('smoke'), on.smoke, null, () => {});
    act('photo').onclick = on.photo;
    act('radio').onclick = on.radio; // this one has to be a click, or iPhones play nothing
  }
  /** The whole screen, sideways, where the browser allows it, and no dimming halfway through a story. */
  static async settle() {
    const wide = async () => {
      try {
        await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
        await screen.orientation?.lock?.('landscape');
      } catch {}
    };
    await wide();
    // by the time the microphone has been allowed, the tap that started the shift may be too old for this: then the next one will do
    if (document.fullscreenEnabled && !document.fullscreenElement) addEventListener('pointerup', wide, { once: true });
    const wake = () => navigator.wakeLock?.request('screen').catch(() => {});
    wake();
    document.addEventListener('visibilitychange', () => !document.hidden && wake());
  }
}
