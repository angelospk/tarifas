// node tools/pack.mjs <map> <out>: every file of the map as tight as it gets, x.bin becomes x.bin.br. deploy/Dockerfile runs it, and next.config.ts hands them out.
// The pieces of the city are more than a hundred megabytes, and the last few per cent of those would take ten minutes: they get a quicker pass.
import { brotliCompressSync, constants as z } from 'node:zlib';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const [from, to] = process.argv.slice(2);
for (const f of readdirSync(from, { recursive: true, encoding: 'utf8' })) {
  if (!statSync(path.join(from, f)).isFile()) continue;
  const b = readFileSync(path.join(from, f)), out = path.join(to, f + '.br');
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, brotliCompressSync(b, { params: { [z.BROTLI_PARAM_QUALITY]: path.dirname(f) === '.' ? 11 : 9, [z.BROTLI_PARAM_SIZE_HINT]: b.length } }));
}
