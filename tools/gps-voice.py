"""The voice of the GPS, cut out of one recording into src/cab/gps.mp3.

  python3 tools/gps-voice.py <the recording, any format>

It prints where each piece is in the file, for PIECES in src/cab/gps-voice.js. Needs numpy and ffmpeg.
The recording is ElevenLabs (eleven_v4, Greek, "Katerina", with [deadpan] in front): the lines are SAID, with a long pause after each. How far and what to do are cut apart at the
comma, so that every distance goes with every turn. After a new recording, put the seconds in the middle of its pauses into CUTS.
"""
import subprocess
import sys

import numpy as np

RATE = 44100
GAP = 0.15  # an mp3 blurs what is next to it
LOUD = 0.12
# a small loudspeaker of 2009
BOX = 'highpass=f=280,lowpass=f=5200,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,equalizer=f=1800:t=q:w=1:g=3'
CUTS = [  # name, from, to
    ('500', 0, 1.49), ('turn:r', 1.49, 3.1),  # Σε πεντακόσια μέτρα, στρίψτε δεξιά.
    ('300', 3.1, 5.16), ('turn:l', 5.16, 6.8),  # Σε τριακόσια μέτρα, στρίψτε αριστερά.
    ('200', 6.8, 8.69), ('keep:r', 8.69, 10.3),  # Σε διακόσια μέτρα, κρατήστε δεξιά.
    ('100', 10.3, 12.07), ('keep:l', 12.07, 13.7),  # Σε εκατό μέτρα, κρατήστε αριστερά.
    ('50', 13.7, 15.43), ('sharp:r', 15.43, 17.4),  # Σε πενήντα μέτρα, κλειστή στροφή δεξιά.
    ('sharp:l', 19.22, 21.1),  # Σε διακόσια μέτρα, κλειστή στροφή αριστερά.
    ('slant:r', 22.77, 24.8),  # Σε εκατό μέτρα, στρίψτε λοξά δεξιά.
    ('slant:l', 26.63, 28.7),  # Σε τριακόσια μέτρα, στρίψτε λοξά αριστερά.
    ('over', 30.49, 32.05),  # Σε διακόσια μέτρα, περάστε απέναντι.
    ('under', 33.72, 35.8),  # Σε εκατό μέτρα, πάρτε την υπόγεια διάβαση.
    ('bridge', 37.57, 39.3),  # Σε τριακόσια μέτρα, ανεβείτε στη γέφυρα.
    ('back', 41.1, 42.6),  # Σε διακόσια μέτρα, κάντε αναστροφή.
    ('anywhere', 42.6, 45.3),  # Κάντε αναστροφή όπου μπορείτε.
    ('again:0', 45.3, 47.45),  # Επανυπολογισμός.
    ('again:1', 47.45, 50.9),  # Επανυπολογισμός. Πάλι.
    ('again:2', 50.9, 52.6),  # Όπως θέλετε.
    ('again:3', 52.6, 54.4),  # Εσείς ξέρετε.
    ('there', 54.4, 56.0), ('parking', 56.0, 58.1),  # Φτάσατε. Πάρκινγκ δεν υπάρχει.
]


def ffmpeg(*args, put=None):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], input=put, capture_output=True, check=True).stdout


def levels(x, n):
    return np.sqrt([np.mean(x[i:i + n] ** 2) for i in range(0, len(x) - n + 1, n)])


def cut(x, start, end):
    x = x[int(start * RATE):int(end * RATE)]
    n = RATE // 200
    heard = np.flatnonzero(levels(x, n) > 0.003) * n
    x = x[max(0, heard[0] - int(0.02 * RATE)):heard[-1] + n + int(0.05 * RATE)].copy()
    a, b = int(0.008 * RATE), int(0.04 * RATE)
    x[:a] *= np.linspace(0, 1, a)
    x[-b:] *= np.linspace(1, 0, b)
    e = levels(x, RATE // 50)
    x *= LOUD / np.sqrt(np.mean(e[e > e.max() * 0.15] ** 2))
    return np.where(abs(x) > 0.5, np.sign(x) * (0.5 + 0.3 * np.tanh((abs(x) - 0.5) / 0.3)), x)


raw = np.frombuffer(ffmpeg('-i', sys.argv[1], '-af', BOX, '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-'), '<i2') / 32768
parts, at = [], 0
for name, start, end in CUTS:
    x = cut(raw, start, end)
    print(f"  '{name}': [{at / RATE:.3f}, {len(x) / RATE:.3f}],")
    parts += [x, np.zeros(int(GAP * RATE))]
    at += len(x) + int(GAP * RATE)
pcm = (np.concatenate(parts) * 32767).astype('<i2').tobytes()
ffmpeg('-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '64k', '-map_metadata', '-1', 'src/cab/gps.mp3', put=pcm)
