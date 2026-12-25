// Draws the last of a ride once more, picture by picture, and writes it down as a video. A slow phone needs longer for it, and the film is the same.
import { Output, Mp4OutputFormat, BufferTarget, EncodedVideoPacketSource, EncodedPacket, AudioBufferSource, canEncodeAudio } from 'mediabunny';
import { Springs } from '../cab/springs.js';
import { FPS } from './able.js';
import { LOOKS, Road, lips } from './plan.js';
import { Paint, letters } from './paint.js';

const LOADS = 6000; // milliseconds that the streets where it begins may take to come back
const KEY = 2 * FPS; // a whole picture every two seconds, so that one can jump to it
const breath = () => new Promise((ok) => setTimeout(ok));

/** The same cab for the camera. Ours stays where it is. */
function double(car) {
  return Object.assign(Object.create(Object.getPrototypeOf(car)), car, { quat: car.quat.clone(), pos: car.pos.clone(), lean: { p: 0, vp: 0, r: 0, vr: 0, y: 0, vy: 0 }, springs: new Springs(), kerbs: [0, 0], hits: [] });
}

/**
 * The pictures of a film. set: the game's (main.js). film: see plan.js. clip: { road, paper, who, mood, meter }. config: for the encoder.
 * show(canvas) gets the canvas it is painted on, done(share) hears how far it is. Returns { packets, ms }.
 */
export async function shoot(set, film, clip, { config, show, done, signal }) {
  const { view, people, city, cabin, weather, sky, U } = set, { width: W, height: H } = config, { camera } = view, passenger = people.passenger;
  const from = performance.now(), road = new Road(clip.road), open = lips(film), cab = double(set.car), page = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = page.getContext('2d', { alpha: false });
  const packets = [];
  let broken = null, clock = from, shot = null, talks = null;
  const video = new VideoEncoder({ output: (chunk, meta) => packets.push([EncodedPacket.fromEncodedChunk(chunk), meta]), error: (e) => (broken = e) });
  const check = () => {
    signal.throwIfAborted();
    if (broken) throw broken;
  };
  const place = (t) => {
    const { cars, time, ...pose } = road.at(film.at(t));
    Object.assign(cab, pose);
    return { cars, time };
  };
  /** One picture of the street, `dt` seconds after the last one. asked: the passenger looks at the driver, as whoever begins to speak does. */
  const draw = (t, dt, asked = false) => {
    const { cars, time } = place(t), look = LOOKS[shot.is], voice = open[Math.round(t * FPS)] || 0;
    clock += dt * 1000;
    U.time.value = clock / 1000;
    cab.settle(dt);
    cab.gaze = cab.h - look.yaw;
    city.update(cab.x, cab.z, dt, 1);
    set.signals.update(time, cab.x, cab.z);
    set.glints.update(time);
    people.update(dt, cab, weather.rain);
    people.setRider(clip.who, -cab.lateral, set.winter);
    passenger.update(dt, { voice, heard: asked || talks?.who === 'd', mood: clip.mood, accel: cab.accel, lateral: cab.lateral, seat: cab.springs.seat });
    weather.update(dt, cab, sky);
    sky.set(set.clock.hour, weather.cover);
    view.renderer.toneMappingExposure *= look.gain;
    set.look(dt, clock, cab, look);
    set.traffic.show(cars, dt, cab);
    set.sunlight();
    set.info.reset();
    view.render(dt, set.mirror);
  };
  const lens = () => {
    for (const c of [camera, view.cabinCamera]) (c.aspect = W / H), (c.fov = LOOKS[shot.is].fov), c.updateProjectionMatrix();
  };
  try {
    view.shoot([W, H]);
    video.configure(config);
    await letters();
    const paint = new Paint([W, H], clip.paper);
    show(page);
    cabin.drawMeter(clip.meter[0] ?? 1.8, clip.meter[1], true);
    // the streets where it begins, and the passenger, who has got out by now
    place(0), cab.settle(1);
    shot = film.shots[0], lens();
    people.setRider(clip.who, 0, set.winter);
    let stand = false; // the famous buildings there: they go when the cab has gone
    city.landmarks.stand(cab, city.q.skyline).then(() => (stand = true));
    for (const end = performance.now() + LOADS; performance.now() < end; await breath()) {
      check();
      city.update(cab.x, cab.z, 0.03, 3);
      passenger.update(0, {});
      if (!passenger.work && city.pending < 3 && stand) break;
    }
    for (let i = 0, n = Math.round(film.secs * FPS); i < n; i++) {
      const t = i / FPS, next = film.shots.findLast((s) => s.from <= t);
      if (t < film.end) {
        talks = film.says.find((s) => t >= s.from && t < s.to);
        if (!i || next !== shot) {
          (shot = next), lens();
          for (let k = i ? 1 : 6; k; k--) draw(t, 1, !i); // eyes get used to the light at once, and nothing of the picture before shows through
          for (let k = view.rebuild ? 6 : 0; k; k--) draw(t, 0.001);
        }
        draw(t, i ? 1 / FPS : 0);
        g.drawImage(set.canvas, 0, 0, W, H);
        // a little more light in the shade: the film has no eyes that open for it
        g.globalCompositeOperation = 'screen', (g.globalAlpha = 0.28);
        g.drawImage(set.canvas, 0, 0, W, H);
        g.globalCompositeOperation = 'source-over', (g.globalAlpha = 1);
      }
      paint.over(g, t, film);
      const frame = new VideoFrame(page, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      video.encode(frame, { keyFrame: i % KEY === 0 });
      frame.close();
      done((i + 1) / n);
      do await breath();
      while (video.encodeQueueSize > 3 && !broken);
      check();
    }
    await video.flush();
    check();
    return { packets, page, ms: Math.round(performance.now() - from), pictures: Math.round(film.secs * FPS) };
  } finally {
    if (video.state !== 'closed') video.close();
    people.setRider(set.fares.ride?.p ?? null);
    if (!set.fares.ride) cabin.drawMeter(0, 1, false);
    view.shoot(null);
  }
}

/** Pictures and sound in one file. */
export async function join(packets, sound, codec) {
  if (!(await canEncodeAudio('aac'))) (await import('@mediabunny/aac-encoder')).registerAacEncoder(); // iPhones before iOS 26
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const video = new EncodedVideoPacketSource(codec), audio = new AudioBufferSource({ codec: 'aac', bitrate: 128e3 });
  out.addVideoTrack(video, { frameRate: FPS });
  out.addAudioTrack(audio);
  await out.start();
  await audio.add(sound);
  audio.close();
  for (const [packet, meta] of packets) await video.add(packet, meta);
  video.close();
  await out.finalize();
  return new File([out.target.buffer], 'tarifas.mp4', { type: 'video/mp4' });
}
