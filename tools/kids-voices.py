"""Makes the children of the κάλαντα (src/game/carols.js, SAY) out of recordings by two of the game's grown-up voices: a smaller mouth and a higher
note, trimmed and as loud as the others (voice-pack.py), then adds them to voices.json. It spends nothing: the recordings are there already.
usage: python3 tools/kids-voices.py <folder with ask0.mp3, thanks0.mp3 …>     needs numpy, pyworld and ffmpeg"""
import json, os, subprocess, sys
import numpy as np, pyworld as pw

RATE, OUT = 44100, os.path.join(os.path.dirname(__file__), '..', 'public', 'voices')
raw = sys.argv[1]
say = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { SAY } from './src/game/carols.js'; console.log(JSON.stringify(SAY))"], cwd=os.path.join(OUT, '..', '..')))

def small(x, note, mouth, slow=1.0):
    """The same words from a child: note times higher, the mouth so much shorter."""
    f0, t = pw.harvest(x, RATE, f0_floor=90, f0_ceil=700)
    sp, ap = pw.cheaptrick(x, f0, t, RATE), pw.d4c(x, f0, t, RATE)
    n = sp.shape[1]
    at = np.minimum(np.arange(n) / mouth, n - 1)
    a, b = at.astype(int), np.minimum(at.astype(int) + 1, n - 1)
    w = at - a
    sp = np.ascontiguousarray(np.exp(np.log(sp[:, a]) * (1 - w) + np.log(sp[:, b]) * w))
    ap = np.ascontiguousarray(ap[:, a] * (1 - w) + ap[:, b] * w)
    return pw.synthesize(np.minimum(f0 * note, 620), sp, ap, RATE, frame_period=5.0 * slow), f0[f0 > 0]

def pack(a):
    e = np.sqrt(np.mean(a[: len(a) // 441 * 441].reshape(-1, 441) ** 2, 1))
    on = np.where(e > max(e.max() * 0.02, 1e-4))[0]
    a = a[max(0, on[0] - 4) * 441 : (on[-1] + 9) * 441]
    l = np.sqrt(np.mean(a[: len(a) // 2205 * 2205].reshape(-1, 2205) ** 2, 1))
    a = a * 10 ** (-17 / 20) / np.sqrt(np.mean(l[l > l.max() * 0.2] ** 2))
    f = 441
    a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    over = np.abs(a) > 0.7
    a[over] = np.sign(a[over]) * (0.7 + 0.25 * np.tanh((np.abs(a[over]) - 0.7) / 0.25))
    return a

os.makedirs(OUT + '/kids', exist_ok=True)
lines, secs = [], []
for what, texts in say.items():
    for i, text in enumerate(texts):
        x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f'{raw}/{what}{i}.mp3', '-ac', '1', '-ar', str(RATE), '-f', 'f64le', '-']), np.float64)
        a, f0 = small(x, 1.42 if i % 2 == 0 else 1.3, 1.2)
        if what in ('ask', 'thanks'):  # together, as far as children say anything together
            b, _ = small(x, 1.62, 1.26, 1.025)
            both = np.zeros(max(len(a), len(b) + 1500)); both[: len(a)] += a; both[1500 : 1500 + len(b)] += 0.6 * b
            a = both
        a = pack(a)
        n = len(lines)
        lines.append(text); secs.append(round(len(a) / RATE, 2))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '64k', f'{OUT}/kids/kal{n}.mp3'], input=a.astype(np.float32).tobytes(), check=True)
        print(f'kal{n} {secs[-1]}s, spoken at {np.median(f0):.0f} Hz', text)
book = json.load(open(OUT + '/voices.json'))
book['lines']['kal'], book['secs']['kids'] = lines, {'kal': secs}
json.dump(book, open(OUT + '/voices.json', 'w'), ensure_ascii=False, separators=(',', ':'))
