// A postcard of Athens, the way they used to be: the street through the windscreen, greetings in fat letters, and a postmark.
import { upper } from './whence.js';

const W = 1500, H = 1000, EDGE = 34, INK = '#1b1a17', CAB = '#f2b008', RED = '#d8301a', PAPER = '#fbf6e6';

/** A canvas with the finished card. street: a canvas with the picture. at: { place, date: '24.12.2026', hour: '18:42' }. */
export async function cardOf(street, { place, date, hour }) {
  await Promise.all(['400 100px Oi', '900 50px Commissioner', '700 30px Commissioner'].map((f) => document.fonts.load(f, 'Χαιρετίσματα 12.')));
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), w = W - 2 * EDGE, h = H - 2 * EDGE;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, W, H);
  // the street fills the card; what is too much goes at the sides, or above and below
  const k = Math.max(w / street.width, h / street.height), sw = w / k, sh = h / k;
  g.drawImage(street, (street.width - sw) / 2, (street.height - sh) / 2, sw, sh, EDGE, EDGE, w, h);
  const dark = g.createLinearGradient(0, H * 0.5, 0, H - EDGE);
  dark.addColorStop(0, 'rgba(20,16,10,0)'), dark.addColorStop(1, 'rgba(20,16,10,.62)');
  g.fillStyle = dark;
  g.fillRect(EDGE, H * 0.5, w, H * 0.5 - EDGE);

  // the greetings: as large as they fit, on two lines if one would be small
  const x = EDGE + 46, wide = w - 92, words = upper(place).split(' '), font = (s) => `400 ${s}px Oi, Commissioner`, size = (line) => {
    g.font = font(100);
    return Math.min(210, (wide / g.measureText(line).width) * 100);
  };
  let lines = [words.join(' ')];
  if (size(lines[0]) < 120 && words.length > 2) {
    const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    lines = cuts.reduce((a, b) => (Math.min(...a.map(size)) >= Math.min(...b.map(size)) ? a : b));
  }
  const big = Math.min(...lines.map(size), lines.length > 1 ? 165 : 210);
  g.lineJoin = 'round';
  let y = H - EDGE - 58;
  for (const line of [...lines].reverse()) {
    g.font = font(big);
    g.lineWidth = big * 0.11;
    g.strokeStyle = g.fillStyle = INK;
    g.strokeText(line, x + big * 0.05, y + big * 0.05), g.fillText(line, x + big * 0.05, y + big * 0.05);
    g.fillStyle = CAB;
    g.strokeText(line, x, y), g.fillText(line, x, y);
    y -= big * 0.98;
  }
  g.font = '900 60px Commissioner';
  g.lineWidth = 12;
  g.strokeStyle = INK;
  g.fillStyle = '#fff';
  g.strokeText('Χαιρετίσματα από', x, y + big * 0.98 - big * 0.93), g.fillText('Χαιρετίσματα από', x, y + big * 0.98 - big * 0.93);

  // the sign from the roof, with the address
  g.font = '900 34px Commissioner';
  const url = 'www.tarifas.cab', uw = g.measureText(url).width + 48;
  g.fillStyle = CAB;
  g.beginPath(), g.roundRect(EDGE + 34, EDGE + 32, uw, 62, 12), g.fill();
  g.lineWidth = 5, g.stroke();
  g.fillStyle = INK;
  g.textBaseline = 'middle';
  g.fillText(url, EDGE + 58, EDGE + 64);

  // the postmark: two rings, and the waves that cancel the stamp
  g.save();
  g.translate(W - EDGE - 168, EDGE + 158);
  g.rotate(-0.16);
  g.fillStyle = 'rgba(251,246,230,.9)';
  g.beginPath(), g.arc(0, 0, 116, 0, 7), g.fill();
  g.strokeStyle = g.fillStyle = RED;
  for (const [r, lw] of [[107, 6], [80, 2.5]]) (g.lineWidth = lw), g.beginPath(), g.arc(0, 0, r, 0, 7), g.stroke();
  g.textAlign = 'center';
  g.font = '900 25px Commissioner', g.fillText(date, 0, -17);
  g.font = '900 38px Commissioner', g.fillText(hour, 0, 21);
  g.font = '900 20px Commissioner';
  const round = (text, from, dir) => [...text].forEach((ch, i) => {
    const a = from + dir * (i - (text.length - 1) / 2) * 0.235;
    g.save(), g.rotate(a), g.translate(0, dir > 0 ? -93.5 : 93.5), g.fillText(ch, 0, 1), g.restore();
  });
  round('ΑΘΗΝΑ', 0, 1), round('ΤΑΡΙΦΑΣ', 0, -1);
  g.restore();
  return c;
}
