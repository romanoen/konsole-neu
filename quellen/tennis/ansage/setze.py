# Setzt die Spielstaende aus echten Aufnahmen einer Sprecherin zusammen: ansage/roh/*.wav -> audio/sa-*.m4a (Herkunft: audio/HERKUNFT.md)
# Die Halle dazu macht durchsage() in schwung.js. Aufruf: python3 setze.py      braucht numpy, soundfile und ffmpeg
import subprocess, tempfile, pathlib, numpy as np, soundfile as sf
HIER = pathlib.Path(__file__).resolve().parent; ZIEL = HIER.parent / 'audio'; R = 48000
AB = {'vorteil': 0.44}      # Sekunden: davor steht noch das „der“
def wort(n):
    y, r = sf.read(HIER / 'roh' / f'{n}.wav'); assert r == R; y = y.mean(1) if y.ndim > 1 else y; y = y[int(AB.get(n, 0) * R):]
    f = R // 100; e = np.array([np.sqrt(np.mean(y[i:i + f] ** 2)) for i in range(0, len(y) - f, f)]); an = np.flatnonzero(e > e.max() * 0.03); y = y[max(0, an[0] * f - f):(an[-1] + 4) * f].copy()
    y[:f // 2] *= np.linspace(0, 1, f // 2); y[-3 * f:] *= np.linspace(1, 0, 3 * f); laut = np.sqrt(np.mean(y[np.abs(y) > 0.02] ** 2)); return y * 0.13 / laut
def tempo(y, k): p = np.arange(0, len(y) - 1, k); return np.interp(p, np.arange(len(y)), y)
def satz(*w):      # das erste Wort eine Spur hoeher, das letzte tiefer: So klingt es nach einem Satz statt nach einer Liste
    if len(w) == 1: return wort(w[0])
    a, b = tempo(wort(w[0]), 1.035), tempo(wort(w[1]), 0.975); return np.concatenate([a, np.zeros(int(0.07 * R)), b])
Z = {'0': 'null', '15': 'fuenfzehn', '30': 'dreissig', '40': 'vierzig'}; SAETZE = {}
for a in Z:
    for b in Z:
        if a != b or a in ('15', '30'): SAETZE[f'{a}-{b}'] = (Z[a], 'beide' if a == b else Z[b])
SAETZE.update({'einstand': ('vierzig', 'beide'), 'vorteil': ('vorteil',)})      # „Einstand“ gibt es von ihr nicht, „vierzig beide“ heisst dasselbe
if (HIER / 'roh' / 'eins.wav').exists(): SAETZE.update({'spiele-1-0': ('eins', 'null'), 'spiele-0-1': ('null', 'eins'), 'spiele-1-1': ('eins', 'beide')})
for alt in ZIEL.glob('sa-*.m4a'): alt.unlink()
for name, w in SAETZE.items():
    y = np.tanh(satz(*w) * 1.4) / 1.4
    with tempfile.NamedTemporaryFile(suffix='.wav') as t:
        sf.write(t.name, y, R); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', t.name, '-ar', '44100', '-c:a', 'aac', '-b:a', '80k', str(ZIEL / f'sa-{name}.m4a')], check=True)
    print(name, round(len(y) / R, 2), end=' s  ')
print()
