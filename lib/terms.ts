// For how long an admin can take somebody off the drivers' radio, or keep them out of the city. A file of its own because the pages of /admin need it in the browser too.
export const TERMS = { day: 'Μία μέρα', week: 'Μία εβδομάδα', ever: 'Για πάντα' } as const;
export type Term = keyof typeof TERMS;
export const EVER = Date.UTC(2100, 0); // for good. src/ui/door.js and src/game/wireless.js only see that it is years away
export const isTerm = (v: unknown): v is Term => typeof v === 'string' && Object.hasOwn(TERMS, v);
export const until = (term: Term, now = Date.now()) => (term === 'ever' ? EVER : now + (term === 'week' ? 7 : 1) * 86400e3);
