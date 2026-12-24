// next build makes a few keys: for its preview mode, and for what a server action takes along. The image that GitHub builds is public, and so are the keys in it.
// Whoever fetches one gives it keys of its own before it goes online (deploy/up.sh): node tools/keys.mjs
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const json = (file) => JSON.parse(readFileSync(`.next/${file}`, 'utf8'));
const { previewModeId, previewModeSigningKey, previewModeEncryptionKey } = json('prerender-manifest.json').preview, { encryptionKey } = json('server/server-reference-manifest.json');
const fresh = [previewModeId, previewModeSigningKey, previewModeEncryptionKey].map((key) => [key, randomBytes(key.length / 2).toString('hex')]).concat([[encryptionKey, randomBytes(32).toString('base64')]]);
for (const file of ['prerender-manifest.json', 'server/preview-props.json', 'server/server-reference-manifest.json', 'server/server-reference-manifest.js']) {
  const was = readFileSync(`.next/${file}`, 'utf8'), now = fresh.reduce((s, [old, key]) => s.replaceAll(old, key), was);
  if (now === was) throw new Error(`no key in ${file}`);
  writeFileSync(`.next/${file}`, now);
}
