'use client';
import { useEffect } from 'react';

/** Nobody plays inside these apps any more, on a phone: they get a page that opens the phone's own browser. */
const APPS = /(iPhone|iPad|Android).*(Twitter|Instagram)/;
/** For all of them once somebody has tried in both apps that the button opens the browser: a quarter of all pages are opened there. Until then only at /?browser. */
const SHUT: boolean = false;
const out = () => APPS.test(navigator.userAgent) && (SHUT || new URLSearchParams(location.search).has('browser'));
const play = () => import('../../src/main.js');

/** Starts the game in the page's own canvas. It is plain JavaScript and runs once; React only delivers the page. */
export function Game() {
  useEffect(() => void (out() ? import('../../src/ui/shut.js').then(({ shut }) => shut()).then((is) => is || play()) : play()), []);
  return null;
}
