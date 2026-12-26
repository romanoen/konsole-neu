"""Puts the scores together from real recordings of a speaker:
assets/raw/announcer/*.wav -> assets/audio/effects/call-*.m4a (origin and licence: assets/SOURCES.md)

The echo of the hall is added in the game, see announce() in phone/sounds.js.
Usage: python3 build-announcer.py      needs numpy, soundfile and ffmpeg
"""
import pathlib
import subprocess
import tempfile

import numpy as np
import soundfile as sf

ASSETS = pathlib.Path(__file__).resolve().parent.parent / 'assets'
RAW = ASSETS / 'raw' / 'announcer'
TARGET = ASSETS / 'audio' / 'effects'
RATE = 48000
START = {'advantage': 0.44}  # seconds: before that she still says "der"


def word(name):
    """One word without silence around it, always equally loud."""
    y, rate = sf.read(RAW / f'{name}.wav')
    assert rate == RATE
    y = y.mean(1) if y.ndim > 1 else y
    y = y[int(START.get(name, 0) * RATE):]
    frame = RATE // 100
    energy = np.array([np.sqrt(np.mean(y[i:i + frame] ** 2)) for i in range(0, len(y) - frame, frame)])
    loud = np.flatnonzero(energy > energy.max() * 0.03)
    y = y[max(0, loud[0] * frame - frame):(loud[-1] + 4) * frame].copy()
    y[:frame // 2] *= np.linspace(0, 1, frame // 2)
    y[-3 * frame:] *= np.linspace(1, 0, 3 * frame)
    return y * 0.13 / np.sqrt(np.mean(y[np.abs(y) > 0.02] ** 2))


def pitch(y, factor):
    return np.interp(np.arange(0, len(y) - 1, factor), np.arange(len(y)), y)


def sentence(*words):
    """The first word a touch higher, the last one lower: that sounds like a sentence instead of a list."""
    if len(words) == 1:
        return word(words[0])
    pause = np.zeros(int(0.07 * RATE))
    return np.concatenate([pitch(word(words[0]), 1.035), pause, pitch(word(words[1]), 0.975)])


POINTS = {'0': 'zero', '15': 'fifteen', '30': 'thirty', '40': 'forty'}
CALLS = {
    f'{a}-{b}': (POINTS[a], 'all' if a == b else POINTS[b])
    for a in POINTS for b in POINTS if a != b or a in ('15', '30')
}
CALLS |= {
    'deuce': ('forty', 'all'),  # she never recorded "Einstand", "vierzig beide" means the same
    'advantage': ('advantage',),
    'games-1-0': ('one', 'zero'),
    'games-0-1': ('zero', 'one'),
    'games-1-1': ('one', 'all'),
}

for old in TARGET.glob('call-*.m4a'):
    old.unlink()
for name, words in CALLS.items():
    y = np.tanh(sentence(*words) * 1.4) / 1.4
    with tempfile.NamedTemporaryFile(suffix='.wav') as file:
        sf.write(file.name, y, RATE)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', file.name, '-ar', '44100', '-c:a', 'aac', '-b:a', '80k',
                        str(TARGET / f'call-{name}.m4a')], check=True)
    print(name, round(len(y) / RATE, 2), 's')
