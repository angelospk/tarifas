// The cab on its springs: what a driver feels of a bump, and that a flat street stays as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Car } from './drive.js';
import { Springs } from './springs.js';

const NONE = { gas: 0, brake: 0, steer: 0 }, deg = 180 / Math.PI;
/** A road to the east, as high as `high(x)`. Beside it, from `kerb` metres on, is a pavement. */
const road = (high, kerb = Infinity) => new Car({ H: high, rocks: null, around: () => [] }, { offRoad: (x) => x > kerb });
/** Drives over it at v metres a second and notes every picture: time, place, how high the eyes of the driver are above the road, how far up the nose points, and the springs. */
function drive(car, v, { secs = 6, fps = 60, from = 0, input = NONE } = {}) {
  const out = [];
  car.place(from, 0, 0), (car.v = v);
  for (let k = 0; k < secs * fps; k++) {
    if (input === NONE) car.v = v;
    car.update(1 / fps, input, 0, []);
    const { springs: S, x } = car, nose = Math.asin(new THREE.Vector3(1, 0, 0).applyQuaternion(car.quat).y) * deg;
    out.push({ t: (k + 1) / fps, x, y: car.pos.y, above: car.pos.y - car.road(x, 0), nose, up: S.up, nod: S.nod * deg, air: S.air, push: S.push });
  }
  return out;
}
const top = (list, of) => Math.max(...list.map(of)), low = (list, of) => Math.min(...list.map(of));
const crest = (x) => (x < 60 ? x * 0.1 : 6 - (x - 60) * 0.08), dip = (x) => (x < 60 ? x * -0.08 : -4.8 + (x - 60) * 0.06);

test('on an even road nothing of it moves, uphill either, and not in a bend or at a red light', () => {
  for (const slope of [0, 0.12]) for (const input of [NONE, { gas: 1, brake: 0, steer: 0 }, { gas: 0, brake: 1, steer: 0 }]) {
    const seen = drive(road((x) => x * slope), 14, { input, secs: 3 });
    assert.ok(top(seen, (s) => Math.abs(s.up)) < (slope ? 0.004 : 1e-9) && top(seen, (s) => Math.abs(s.nod)) < (slope ? 0.1 : 1e-9), `slope ${slope}: ${top(seen, (s) => Math.abs(s.up))}`);
  }
  const car = road(() => 0);
  drive(car, 12, { input: { gas: 0.3, brake: 0, steer: 1 } });
  assert.equal(car.springs.up, 0);
});

test('over a crest the cab gets light and its nose stays up for a moment, and two seconds later it is quiet', () => {
  const seen = drive(road(crest), 14, { secs: 9 }), after = seen.filter((s) => s.x > 60), later = after.filter((s) => s.t > after[0].t + 2.5);
  assert.ok(top(after, (s) => s.up) > 0.1 && top(after, (s) => s.nod) > 1.5, `${top(after, (s) => s.up)} m, ${top(after, (s) => s.nod)} degrees`);
  assert.ok(low(after, (s) => s.push) < -6, 'the driver is light in the seat');
  assert.ok(top(later, (s) => Math.abs(s.up)) < 0.015 && top(later, (s) => Math.abs(s.nod)) < 0.35, 'and it does not go on like a boat');
  const down = drive(road(dip), 14, { secs: 9 }).filter((s) => s.x > 60);
  assert.ok(low(down, (s) => s.up) < -0.05 && top(down, (s) => s.push) > 4, 'in a dip it sinks in');
});

test('slowly there is little of it, and on a sharp crest at speed the wheels leave the ground, but not for long', () => {
  const slow = drive(road(crest), 4, { secs: 22 });
  assert.ok(top(slow, (s) => Math.abs(s.up)) < 0.08 && top(slow, (s) => s.air) === 0, `${top(slow, (s) => Math.abs(s.up))} m, ${top(slow, (s) => s.air)} s`);
  const sharp = (x) => (x < 60 ? x * 0.2 : 12 - (x - 60) * 0.2), fast = drive(road(sharp), 20);
  assert.ok(top(fast, (s) => s.air) > 0.1 && top(fast, (s) => s.air) < 0.9, `${top(fast, (s) => s.air)} s`);
  const worst = drive(road((x) => (x < 60 ? x * 0.25 : 15 - (x - 60) * 0.25)), 41);
  assert.ok(top(worst, (s) => s.up) < 0.42 && low(worst, (s) => s.up) > -0.14 && top(worst, (s) => Math.abs(s.nod)) < 7 && top(worst, (s) => s.air) < 0.6, 'nobody flies away');
});

test('it is the same at any frame rate', () => {
  for (const [name, high] of Object.entries({ crest, dip, waves: (x) => Math.sin(x / 4) * 0.12 })) {
    const best = drive(road(high), 14, { fps: 240 });
    for (const fps of [60, 30, 20]) for (const s of drive(road(high), 14, { fps })) {
      const b = best[Math.round(s.t * 240) - 1];
      assert.ok(Math.abs(b.x - s.x) < 0.2 && Math.abs(b.up - s.up) < 1 / fps && Math.abs(b.nod - s.nod) < 18 / fps, `${name} at ${fps} pictures a second, ${s.t.toFixed(2)} s: ${s.up} and ${b.up} m, ${s.nod} and ${b.nod} degrees`);
    }
  }
});

test('up a kerb the front goes first and then the rear, without a jerk', () => {
  for (const [v, fps] of [[3, 60], [10, 60], [10, 30], [20, 60]]) {
    const car = road(() => 0, 20), seen = drive(car, v, { secs: 12, fps }), end = seen.at(-1);
    assert.ok(Math.abs(end.y - 0.14) < 0.015, `it stands on the pavement: ${end.y}`);
    assert.ok(top(seen, (s) => s.nose) > 1.2, 'nose up');
    for (let k = 1; k < seen.length; k++) assert.ok(Math.abs(seen[k].y - seen[k - 1].y) < 1.1 / fps, `${v} m/s: ${seen[k].y - seen[k - 1].y} m in one picture`);
  }
});

test('another place is no bump', () => {
  const S = new Springs();
  S.set(10, 10, 0), S.update(1 / 60, 40, 40, 0), assert.equal(S.up, 0);
  S.update(0, 41, 41, 0), assert.ok(Number.isFinite(S.up));
  S.update(1 / 60, 40, 40, 0, [0, 0], 0), S.update(1 / 60, 40.05, 40.05, 0), S.update(1 / 60, 40.1, 40.1, 0); // a film begins in the middle of a hill
  assert.ok(Math.abs(S.up) < 1e-9);
});
