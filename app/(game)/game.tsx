'use client';
import { useEffect } from 'react';

/** On a phone these two show pages in a browser of their own. Who is new there gets a page that opens the phone's own one, and no game unless that fails. */
const APPS = /(iPhone|iPad|Android).*(Twitter|Instagram)/;
const play = () => import('../../src/main.js');

/** Starts the game in the page's own canvas. It is plain JavaScript and runs once; React only delivers the page. */
export function Game() {
  useEffect(() => void (APPS.test(navigator.userAgent) ? import('../../src/ui/shut.js').then(({ shut }) => shut()).then(play) : play()), []);
  return null;
}
