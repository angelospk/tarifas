// Compresses the big texts of the map once, before the site is built, instead of again for every visitor: that was most of the work of a visit for the server.
// They go to public/packed, and next.config.ts sends whoever understands Brotli there. Without them, as at home, everything works as well.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

const from = new URL('../public/map/', import.meta.url), to = new URL('../public/packed/map/', import.meta.url);
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const f of readdirSync(from).filter((f) => f.endsWith('.json'))) {
  const text = readFileSync(new URL(f, from)), small = brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT, [constants.BROTLI_PARAM_LGWIN]: 24, [constants.BROTLI_PARAM_SIZE_HINT]: text.length } });
  writeFileSync(new URL(`${f}.br`, to), small);
  console.log(`${f}: ${Math.round(text.length / 1024)} KB, packed ${Math.round(small.length / 1024)} KB`);
}
