import assert from 'node:assert/strict';
import test from 'node:test';

const nothing = () => null;
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: nothing, setItem() {} }, location: { search: '' }, document: { body: { classList: { add() {} } }, createElement: () => ({ getContext: nothing, style: {} }), addEventListener() {} } });
const { palmModel, Palms } = await import('./palms.js'), { BUS, POLICE } = await import('../game/flow.js');

const at = (x, z, more) => ({ x, z, h: 0, kind: 0, look: 5, ...more });
/** Us at 0, 0 on the way to +x, and some cars. Whatever is random comes out as `luck`. */
function street(cars, luck = 0.1) {
  const things = { put: (name, x, y, z) => ({ name, x, y, z }), follow() {}, drop: () => things.dropped++, matrix: (it, m) => (it.m = m.clone()), dropped: 0 }, honks = [];
  const st = { t: 100, things, g: { car: { x: 0, z: 0, h: 0 }, traffic: { cars, onHonk: (c) => honks.push(c) }, others: { near: [] } } }, P = new Palms(st);
  return { st, P, things, honks, give: (yaw = 0) => P.given(yaw, () => luck), go: (secs) => { for (let t = 0; t < secs - 1e-6; t += 0.05) (st.t += 0.05), P.update(0.05); } };
}

test('it is meant for whoever is nearest to where the driver looks', () => {
  const ahead = at(12, 1), left = at(3, -9), far = at(60, 0), police = at(5, 0, { look: POLICE }), s = street([ahead, left, far, police]);
  assert.equal(s.P.whom(0), ahead);
  assert.equal(s.P.whom(1.2), left);
  assert.equal(street([far, police]).P.whom(0), null);
  assert.ok(!street([far]).give());
});
test('they answer with an arm out of the window, which goes in again', () => {
  const c = at(12, 1), s = street([c]);
  assert.ok(s.give());
  s.go(0.3);
  assert.equal(s.P.arms.size, 0);
  s.go(1);
  assert.equal(s.P.arms.size, 1);
  const { m } = s.P.arms.get(c).it;
  c.stands.identity(), s.go(0.05);
  const y = s.P.arms.get(c).it.m.elements;
  assert.ok(m && y[13] > 0.5 && y[14] < -0.7, `out of the left window: ${y.slice(12, 15)}`);
  s.go(2);
  assert.deepEqual([s.P.arms.size, s.things.dropped, c.stands], [0, 1, null]);
});
test('the same one does not answer all the time', () => {
  const s = street([at(12, 1)]);
  let n = 0;
  for (let i = 0; i < 9; i++) {
    const was = s.P.arms.size;
    s.give(), s.go(1);
    n += s.P.arms.size > was;
  }
  assert.equal(n, 1);
});
test('a bus, or somebody whose window is on the other side, uses the horn', () => {
  for (const c of [at(12, 1, { kind: BUS }), at(6, -5)]) {
    const s = street([c]);
    s.give(), s.go(1.5);
    assert.deepEqual([s.P.arms.size, s.honks], [0, [c]]);
  }
  const s = street([at(12, 1)], 0.95);
  s.give(), s.go(2);
  assert.deepEqual([s.P.arms.size, s.honks.length], [0, 0], 'and some have seen it all');
});
test('another player shows it at once, but not again and again', () => {
  const s = street([]), cab = at(20, 0, { taxi: true, licence: 7, look: undefined });
  s.st.g.others.near.push(cab);
  s.P.show(cab), s.P.show(cab);
  assert.equal(s.P.arms.size, 1);
  s.go(2), s.P.show(cab);
  assert.equal(s.P.arms.size, 0);
  s.go(4), s.P.show(cab);
  assert.equal(s.P.arms.size, 1);
  s.st.g.others.near.length = 0, s.go(0.1);
  assert.equal(s.P.arms.size, 0, 'gone with the cab');
});
test('the arm is not too much to draw', () => {
  let g;
  for (const make = palmModel(); ;) {
    const { done, value } = make.next();
    if (done) { g = value; break; }
  }
  assert.ok(g.index.count / 3 < 4500, `${g.index.count / 3} triangles`);
});
