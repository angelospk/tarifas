"""The sips and the ice of the driver's frappé, cut out of recordings that are in the public domain (CC0), into src/cab/frappe.mp3.

  python3 tools/frappe.py <folder with the recordings as wav, 44.1 kHz, mono: 188191.wav and so on>

It prints where each one is in the file, for SOUNDS in src/cab/frappe.js. Needs numpy, scipy and ffmpeg.
https://freesound.org/s/188191  https://freesound.org/s/445523  https://freesound.org/s/817039  https://freesound.org/s/817040
"""
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfiltfilt

RATE = 44100
GAP = 0.15  # an mp3 blurs what is next to it
KINDS = {  # how loud, and which seconds of which recording
    'sip': (0.09, [(445523, 0.55, 2.2), (445523, 2.2, 3.72), (188191, 54.6, 55.9), (188191, 57.6, 59.1), (817039, 3.72, 5.62)]),
    'empty': (0.13, [(817040, 0.4, 1.98), (817039, 7.55, 8.7), (188191, 64.45, 66.95), (188191, 70.25, 72.05), (817039, 9.05, 10.5)]),
    'ice': (0.07, [(188191, 33.2, 34.4), (188191, 38.0, 39.0), (188191, 39.3, 40.3)]),
}
rumble = butter(3, 130, 'high', fs=RATE, output='sos')


def level(x):
    """Without the pauses, which would make a sip with a break in it louder than the others."""
    n = RATE // 50
    e = np.sqrt([np.mean(x[i:i + n] ** 2) for i in range(0, len(x) - n, n)])
    return np.sqrt(np.mean(e[e > e.max() * 0.15] ** 2))


def cut(folder, name, start, end, loud):
    x = wavfile.read(f'{folder}/{name}.wav')[1] / 32768
    x = sosfiltfilt(rumble, x[int(start * RATE):int(end * RATE)])
    a, b = int(0.012 * RATE), int(0.07 * RATE)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b) ** 1.5
    x *= loud / level(x)
    return np.where(abs(x) > 0.4, np.sign(x) * (0.4 + 0.2 * np.tanh((abs(x) - 0.4) / 0.2)), x)


parts, at = [], 0
for kind, (loud, cuts) in KINDS.items():
    places = []
    for c in cuts:
        x = cut(sys.argv[1], *c, loud)
        places.append([round(at / RATE, 3), round(len(x) / RATE, 3)])
        parts += [x, np.zeros(int(GAP * RATE))]
        at += len(x) + int(GAP * RATE)
    print(f'{kind}: {places},')
pcm = (np.concatenate(parts) * 32767).astype('<i2').tobytes()
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '96k', '-map_metadata', '-1', 'src/cab/frappe.mp3'], input=pcm, check=True)
