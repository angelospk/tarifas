// How the machine that all of this runs on is doing: memory, processors, disk. The city server notes it every minute (server/index.ts), and get_server tells Claude (lib/mcp.ts).
// From inside a container these are the numbers of the whole machine, and `/` is on the disk that also holds the images, the logs and the database.
import { readFile, statfs } from 'node:fs/promises';
import { availableParallelism, cpus, freemem, totalmem, uptime } from 'node:os';
import { performance } from 'node:perf_hooks';
import { sql } from 'drizzle-orm';
import { box } from '../db/schema';
import { type Range, stretch } from './crowd';
import { db, rows } from './db';

const MB = 2 ** 20;
/** Megabytes, and hours since it was switched on. */
export type Box = { memory: number; memoryOf: number; swap: number; swapOf: number; disk: number; diskOf: number; processors: number; hours: number };
/** city, busy, late: the city server alone, as in db/schema.ts. */
export type Minute = { cpu: number; memory: number; swap: number; disk: number; city?: number; busy?: number; late?: number };

/** Used and in all, from /proc/meminfo. Where there is no such file, as on a Mac, none. */
export function swapped(info: string): [used: number, of: number] {
  const kb = (what: string) => +(info.match(new RegExp(`^${what}:\\s+(\\d+) kB`, 'm'))?.[1] || 0), of = kb('SwapTotal');
  return [Math.round((of - kb('SwapFree')) / 1024), Math.round(of / 1024)];
}
export async function look(): Promise<Box> {
  const [d, info] = await Promise.all([statfs('/'), readFile('/proc/meminfo', 'utf8').catch(() => '')]), [swap, swapOf] = swapped(info), size = (blocks: number) => Math.round((blocks * d.bsize) / MB);
  return {
    memory: Math.round((totalmem() - freemem()) / MB), memoryOf: Math.round(totalmem() / MB), swap, swapOf,
    disk: size(d.blocks - d.bfree), diskOf: size(d.blocks - d.bfree + d.bavail), // without what only root may fill, as df counts
    processors: availableParallelism(), hours: uptime() / 3600,
  };
}
/** Tells how busy all processors together were since it was last asked, from 0 to 1. */
export function meter() {
  const read = () => cpus().reduce(([busy, all], { times: t }) => { const b = t.user + t.nice + t.sys + t.irq; return [busy + b, all + b + t.idle]; }, [0, 0]);
  let last = read();
  return () => {
    const now = read(), busy = now[0] - last[0], all = now[1] - last[1];
    last = now;
    return all > 0 ? busy / all : 0;
  };
}

/** For the city server itself: step() at each of its steps, which should come every `every` milliseconds, and since() once a minute, which tells how it was doing since the last time. */
export function pulse(every: number, now = () => performance.now()) {
  let last = 0, late = 0, loop = performance.eventLoopUtilization();
  return {
    step() {
      const t = now();
      if (last) late = Math.max(late, t - last - every);
      last = t;
    },
    since() {
      const all = performance.eventLoopUtilization(), was = { city: Math.round(process.memoryUsage.rss() / MB), busy: performance.eventLoopUtilization(all, loop).utilization, late: Math.round(late) };
      loop = all, late = 0;
      return was;
    },
  };
}

/** While one city takes over from another both may say so: the last word counts. */
export async function note(m: Minute) {
  await (await db()).insert(box).values({ at: sql`date_trunc('minute', now())`, ...m }).onConflictDoUpdate({ target: box.at, set: m });
}
/** cpu, busy: the mean, and peak the busiest minute. The others: the most. driving: the most at any one moment. */
export type Stretch = { from: number; cpu: number; peak: number; memory: number; swap: number; disk: number; driving: number | null; city: number | null; busy: number | null; late: number | null };
/** Only the stretches in which something was noted. */
export async function past(days: Range): Promise<Stretch[]> {
  const { start, step } = stretch(days), from = new Date(start).toISOString();
  const list = await rows<Omit<Stretch, 'from'> & { i: number }>(sql`
    select floor((extract(epoch from b.at) * 1000 - ${start}::float8) / ${step}::float8)::int as i, avg(cpu)::float8 as cpu, max(cpu)::float8 as peak, max(memory)::int as memory, max(swap)::int as swap, max(disk)::int as disk, max(free + paid)::int as driving, max(city)::int as city, avg(busy)::float8 as busy, max(late)::int as late
    from box b left join crowd c on c.at = b.at where b.at >= ${from}::timestamptz group by 1 order by 1`);
  return list.map(({ i, ...m }) => ({ from: start + i * step, ...m }));
}
/** Megabytes of the whole database, and its biggest tables with what belongs to them. */
export async function weight() {
  const [[all], tables] = await Promise.all([
    rows<{ mb: number }>(sql`select (pg_database_size(current_database()) / 1048576.0)::float8 as mb`),
    rows<{ name: string; mb: number }>(sql`select relname as name, (pg_total_relation_size(oid) / 1048576.0)::float8 as mb from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace order by 2 desc, 1 limit 5`),
  ]);
  return { mb: all.mb, tables };
}

/** Of the last quarter of an hour: cpu and busy the mean, late and city the most. calm: what a quarter of the minutes of the last hour stayed under, which is about what the game takes while nothing is being built. Null: nothing was noted. */
export async function lately() {
  const recent = sql`filter (where at > now() - interval '15 minutes')`;
  const [r] = await rows<Lately & { calm: number | null }>(sql`
    select avg(cpu) ${recent}::float8 as cpu, avg(busy) ${recent}::float8 as busy, (max(late) ${recent})::int as late, (max(city) ${recent})::int as city, (percentile_cont(0.25) within group (order by cpu))::float8 as calm from box where at > now() - interval '1 hour'`);
  return r;
}
export type Lately = Record<'cpu' | 'busy' | 'late' | 'city', number | null>;
/** The nightly copy of the database outside this machine, in the words of deploy/backup.sh, which makes it: when the last good one was sent and how big it is, and what went wrong since. */
export type Copy = { at?: number; mb?: number; trouble?: string };
export const copied = async (): Promise<Copy> => (await rows<{ value: Copy }>(sql`select value from settings where key = 'backup'`))[0]?.value ?? {};
/** Percent. */
export const full = (used: number, of: number) => (of ? Math.round((used / of) * 100) : 0);
/** What somebody should look at, in words. Nothing to say: all is well. A new version that the machine has to build itself keeps both processors busy for a few minutes, which is no reason to worry. */
export function worries(b: Box, { cpu, busy, late: stood }: Pick<Lately, 'cpu' | 'busy' | 'late'>, { at, trouble }: Copy): string[] {
  const late = Date.now() - (at || 0) > 36 * 3600e3, memory = full(b.memory, b.memoryOf), disk = full(b.disk, b.diskOf);
  return [
    ...(memory >= 85 ? [`memory is ${memory}% full`] : []),
    ...(full(b.swap, b.swapOf) >= 50 ? [`${full(b.swap, b.swapOf)}% of the swap is in use: memory is short`] : []),
    ...(disk >= 80 ? [`the disk is ${disk}% full`] : []),
    ...(cpu !== null && cpu >= 0.75 ? [`the processors were ${Math.round(cpu * 100)}% busy over the last 15 minutes`] : []),
    ...(busy !== null && busy >= 0.7 ? [`the city server was at work ${Math.round(busy * 100)}% of the last 15 minutes: at 100% it no longer keeps up`] : []),
    ...(stood !== null && stood >= 1000 ? [`all other cabs and cars stood still for ${(stood / 1000).toFixed(1)} s at some moment of the last 15 minutes`] : []),
    ...(late ? [`${at ? `the last copy of the database outside this machine is ${Math.round((Date.now() - at) / 3600e3)} hours old` : 'there is no copy of the database outside this machine'}${trouble ? `: ${trouble}` : ''}`] : []),
  ];
}
