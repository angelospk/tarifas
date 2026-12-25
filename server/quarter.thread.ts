// One quarter of the city in a thread of its own: see server/quarters.ts, which starts it and asks it.
import { parentPort, workerData } from 'node:worker_threads';
import { why } from '../lib/why';
import { answers, Quarter, Sheet } from './quarter';
import { streets } from './traffic';

const { at, memory } = workerData as { at: number; memory: SharedArrayBuffer[] };
const answer = answers(new Quarter(streets(), at, memory.map((m) => new Sheet(m))));
parentPort!.on('message', ([what, arg]) => {
  try {
    parentPort!.postMessage({ said: answer(what, arg) });
  } catch (e) {
    parentPort!.postMessage({ wrong: e instanceof Error ? e.stack : why(e) });
  }
});
parentPort!.postMessage({ said: null }); // it knows the streets now
