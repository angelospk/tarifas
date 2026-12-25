'use client';
import { useEffect } from 'react';

/** Nobody plays inside these apps any more, on a phone: they get a page that opens the phone's own browser. */
const APPS = /(iPhone|iPad|Android).*(Twitter|Instagram)/;
const play = () => import('../../src/main.js');

/** Starts the game in the page's own canvas. It is plain JavaScript and runs once; React only delivers the page. */
export function Game() {
  useEffect(() => void (APPS.test(navigator.userAgent) ? import('../../src/ui/shut.js').then(({ shut }) => shut()).then((is) => is || play()) : play()), []);
  return null;
}
