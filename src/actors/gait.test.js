import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pose, sink, span, walk } from './gait.js';

const look = (size = 1, skirt = false) => ({ size, kind: [1, 0, skirt ? 1 : 0, 0] });
const somebody = (more) => ({ x: 0, z: 0, h: 0, phase: 0, stride: 0, look: look(), ...more });
/** Heel and ball of both feet as people.js draws them: where in the world, and how high above the ground. */
export function soles(p) {
  const a = pose(p, []), c = Math.cos(p.h), s = Math.sin(p.h), k = p.look.size, out = [];
  assert.ok(a.every(Number.isFinite), `no such pose: ${a}`);
  for (let i = 0; i < 2; i++) {
    const thigh = a[i * 2], shin = thigh - a[i * 2 + 1], foot = shin + a[4 + i], side = i ? 0.09 : -0.09;
    const x = 0.44 * Math.sin(thigh) + 0.41 * Math.sin(shin), y = 0.92 + a[6] - 0.44 * Math.cos(thigh) - 0.41 * Math.cos(shin);
    for (const q of [-0.06, 0.11]) {
      const u = x + q * Math.cos(foot) + 0.07 * Math.sin(foot);
      out.push([p.x + (c * u - s * side) * k, p.z + (s * u + c * side) * k, (y + q * Math.sin(foot) - 0.07 * Math.cos(foot)) * k]);
    }
  }
  return out;
}
/** How far the foot that carries them slides, as a part of the way they go. */
function slide(p, v, secs, dt) {
  let way = 0, slid = 0, low = 0, was = null;
  for (let t = 0; t < secs; t += dt) {
    p.x += Math.cos(p.h) * v * dt, p.z += Math.sin(p.h) * v * dt;
    walk(p, dt);
    const now = soles(p), ground = Math.min(...now.map((f) => f[2]));
    if (t > 1) {
      const down = now.flatMap((f, i) => (f[2] < 0.012 && was[i][2] < 0.012 ? [Math.hypot(f[0] - was[i][0], f[1] - was[i][1])] : []));
      if (down.length) slid += Math.min(...down), way += v * dt;
      low = Math.min(low, ground);
    }
    (was = now), (was.ground = ground);
  }
  return { slid: slid / way, low, down: way / (v * (secs - 1)) }; // down: how much of the time a foot is on the ground at all: who runs is in the air now and then
}

test('the foot on the ground stays where it is, whoever walks and however fast', () => {
  for (const v of [0.4, 0.8, 1.1, 1.4, 1.7, 2.1, 2.8, 3.6, 4.4])
    for (const [size, skirt] of [[1, false], [0.93, true], [1.07, false], [0.68, false]])
      for (const dt of [1 / 60, 1 / 24]) {
        const { slid, low, down } = slide(somebody({ h: 0.7, look: look(size, skirt) }), v, 5, dt);
        assert.ok(slid < 0.09, `${v} m/s, ${size}${skirt ? ' in a skirt' : ''}, ${Math.round(1 / dt)} pictures a second: slides ${(slid * 100).toFixed(1)} % of the way`);
        assert.ok(down > (v < 2 ? 0.8 : 0.4), `${v} m/s, ${size}: only ${Math.round(down * 100)} % on the ground`);
        assert.ok(low > -0.02, `${v} m/s, ${size}: ${(low * 100).toFixed(1)} cm into the ground`);
      }
});
test('who walks faster takes longer steps, and more of them', () => {
  let was = 0;
  for (let v = 0.5; v < 3.6; v += 0.1) {
    const often = v / span(v);
    assert.ok(span(v) >= span(v - 0.1) && often > was && span(v, true) < span(v), `at ${v.toFixed(1)} m/s`);
    was = often;
  }
  assert.ok(Math.abs(span(1.3) - 0.68) < 0.03 && 1.3 / span(1.3) < 2.1, 'an ordinary step');
});
test('who stops puts the foot down and then stands still', () => {
  const p = somebody();
  slide(p, 1.3, 2, 1 / 60);
  for (let t = 0; t < 0.7; t += 1 / 60) walk(p, 1 / 60);
  const { phase } = p, a = pose(p, []);
  for (let t = 0; t < 1; t += 1 / 60) walk(p, 1 / 60);
  assert.equal(p.phase, phase, 'nobody steps on the spot');
  assert.ok([0, 1, 2, 3, 6].every((i) => Math.abs(a[i]) < 0.08), `upright: ${a.map((n) => n.toFixed(2))}`);
});
test('to be put somewhere else is not a step, and backwards is a step backwards', () => {
  const p = somebody();
  walk(p, 1 / 60);
  p.x = 300;
  walk(p, 1 / 60);
  assert.equal(p.phase, 0);
  for (let i = 0; i < 60; i++) (p.x -= 0.015), walk(p, 1 / 60);
  assert.ok(p.phase < -2, `phase ${p.phase}`);
});
test('a cap goes up and down with the head, and never far', () => {
  const p = somebody();
  slide(p, 1.3, 2, 1 / 60);
  for (p.phase = 0; p.phase < 6.3; p.phase += 0.1) assert.ok(sink(p) <= 0 && sink(p) > -0.09 && sink(p) === pose(p, [])[6]);
  assert.ok(Math.abs(sink(somebody())) === 0);
});
