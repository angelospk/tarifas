'use client';
import { useEffect } from 'react';

/** On a phone these two show pages in a browser of their own. Who is new there gets a page that opens the phone's own one, and no game. */
const APPS = /(iPhone|iPad|Android).*(Twitter|Instagram)/;
/** For everybody in the app where somebody has tried that the button does open the browser. In the other one only at /?browser. */
const SHUT = /Instagram/;
const out = (me = navigator.userAgent) => APPS.test(me) && (SHUT.test(me) || new URLSearchParams(location.search).has('browser'));
const play = () => import('../../src/main.js');

/** Starts the game in the page's own canvas. It is plain JavaScript and runs once; React only delivers the page. */
export function Game() {
  useEffect(() => void (out() ? import('../../src/ui/shut.js').then(({ shut }) => shut()).then((is) => is || play()) : play()), []);
  return null;
}
