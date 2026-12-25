// Where keys and passwords come from: the environment on Vercel, .env.keys next to package.json at home.
// They are read here, never logged and never sent to the browser.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = /* turbopackIgnore: true */ process.cwd();

/** Reads .env.keys again whenever it has changed, so nobody has to restart the game after adding a key. */
export function keyring(dir = root) {
  const file = join(/* turbopackIgnore: true */ dir, '.env.keys');
  let at = -1, vals: Record<string, string> = {};
  return (name: string) => {
    // set but empty means none: that is how the tests switch off a key that costs money, also where .env.keys has it
    if (process.env[name] !== undefined) return process.env[name]!;
    const t = existsSync(file) ? statSync(file).mtimeMs : 0;
    if (t !== at) {
      at = t;
      vals = {};
      if (t) for (const line of readFileSync(file, 'utf8').split('\n')) {
        const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
        if (m) vals[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
      }
    }
    return vals[name] || '';
  };
}
export const key = keyring();

/** Signs the cookies. At home one is made and kept in .data; on Vercel it has to be set, or nobody can sign in or talk. */
let made = '';
export function secret() {
  const set = key('SESSION_SECRET');
  if (set) return set.length >= 32 ? set : '';
  if (process.env.VERCEL) return '';
  if (!made) {
    const dir = join(root, '.data'), file = join(dir, 'secret');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 });
    made = readFileSync(file, 'utf8').trim();
  }
  return made;
}
