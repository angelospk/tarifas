// What is for sale: the plain pass, for as long as one chooses, and the finer one (src/game/fine.js). Prices, hours and how much talking each is good for stand in these two places and nowhere else.
import * as FINE from '../src/game/fine.js';

/** days: how much of the limits of lib/guard.ts it is good for, in shares of one player for a day. A share is 150 answers, more than an hour of talking without a break. */
export type Pass = { hours: number; cents: number; days: number; fine?: boolean };
export const PLAIN: readonly Pass[] = [{ hours: 8, cents: 120, days: 1 }, { hours: 48, cents: 270, days: 3 }];
export const DEAR: Pass = { hours: FINE.HOURS, cents: FINE.CENTS, days: FINE.DAYS, fine: true };

/** What a page asked for, or null if that is not for sale. Pages that were opened before one could choose ask for no hours, and showed the price of the longer one. */
export const wanted = (fine: boolean, hours?: number): Pass | null => (fine ? DEAR : hours === undefined ? PLAIN[1] : PLAIN.find((p) => p.hours === hours) || null);

/** Payments that were begun before one could choose say nothing about the hours: they were for a day, or two with the finer cab. */
export const OLD = { plain: 24, fine: 48 };
/** The shares that one was sold with. Those from before were all good for ten. */
export const share = (hours: number, fine: boolean) => (fine ? [DEAR] : PLAIN).find((p) => p.hours === hours)?.days ?? 10;
