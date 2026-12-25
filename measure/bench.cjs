// What each part of the picture costs the graphics chip, on the level of a phone. Needs a real graphics card, best an Apple one.
// node bench.cjs http://localhost:5190 "" s p l b g e splbgwe      one page after the other, each with ?cut=...; twice, so that a warm chip shows
const { chromium } = require('playwright');
const [, , base, ...cuts] = process.argv;
const inside = async (N) => {
  const d = dbg, r = d.renderer, gl = r.getContext(), px = new Uint8Array(4), sleep = (ms) => new Promise((q) => setTimeout(q, ms));
  document.querySelector('.start').click(); d.fares.save = () => {}; d.view.adapt = () => {}; d.view.onThin = () => {};
  await sleep(9000); // the rest of the shaders
  r.setAnimationLoop(null); let T = performance.now(); const out = { card: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) };
  const draw = (dt = 0.001) => { T += 33; d.tick(dt, T); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  for (const [name, x, z, h] of [['centre', 79.6, 41, -1.41], ['syngrou', -1744, 2219, 2.368]]) {
    if (name !== 'centre') await d.go({ x, z }, () => d.car.place(x, z, h));
    for (const hour of [11, 22]) {
      d.clock.hour = hour; d.weather.set('clear'); d.weather.snap(); d.weather.wet = 0; d.U.wet.value = 0; d.car.place(x, z, h); d.car.v = 0;
      for (let k = 0; k < 600 && (k < 60 || d.city.pending); k++) d.city.update(x, z, 0.05, 2), await sleep(5);
      for (let k = 0; k < Math.min(40, N); k++) draw(0.02);
      const t = []; for (let k = 0; k < N; k++) { const a = performance.now(); draw(); t.push(performance.now() - a); }
      t.sort((a, b) => a - b); out[`${name} ${hour}`] = [+t[N >> 1].toFixed(2), +(t.slice(N * 0.1 | 0, Math.ceil(N * 0.9)).reduce((a, b, _, u) => a + b / u.length, 0)).toFixed(2)];
    }
  }
  return out;
};
(async () => {
  const b = await chromium.launch({ ...(process.env.CHANNEL && { channel: process.env.CHANNEL }), headless: !process.env.SHOW, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] });
  for (const round of process.env.N ? [1] : [1, 2]) for (const cut of cuts) {
    const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3 }); p.setDefaultTimeout(0);
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto(`${base}/?alone&q=phone&cut=${cut}`); await p.waitForSelector('.start.fit');
    console.log(round, (cut || 'all of it').padEnd(10), JSON.stringify(await p.evaluate(inside, +(process.env.N || 150)))); await p.close();
  }
  await b.close();
})();
