"""Cuts the music to the film and lays the sound effects on what happens in the picture.
Usage: python film/sound.py <folder with sounds> <out.wav>   (times follow film/plan.js)
Music: film/assets/The_Last_Lament.m4a (needs ffmpeg).
Effects: OpenGameArt (CC0) and Pixabay. See film/CREDITS.md."""
import sys, pathlib, subprocess
import numpy as np, librosa, soundfile as sf, pyloudnorm as pyln
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.interpolate import CubicSpline
from scipy.ndimage import minimum_filter1d, uniform_filter1d

src, out = pathlib.Path(sys.argv[1]), sys.argv[2]
SR, DUR = 48000, 72.0
N = int(SR * DUR)
mix, fxbus = np.zeros((2, N)), np.zeros((2, N))
cache = {}


def load(name, rate=1.0):
    key = (name, rate)
    if key not in cache:
        hits = [p for p in src.rglob('*') if p.name == name and not p.name.startswith('._')]
        if not hits: raise SystemExit('missing sound: ' + name)
        y, _ = librosa.load(hits[0], sr=int(SR / rate), mono=False)  # reading at another rate changes the pitch
        cache[key] = np.atleast_2d(y) if y.ndim > 1 else np.stack([y, y])
    return cache[key]


def filt(y, kind, f): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), y)


def put(bus, y, at, db=0.0, pan=0.0, fin=0.0, fout=0.0):
    y = y.copy(); n = y.shape[1]
    if fin: k = min(n, int(fin * SR)); y[:, :k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2
    if fout: k = min(n, int(fout * SR)); y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    i = int(round(at * SR)); a, b = max(0, i), min(N, i + n)
    if b <= a: return
    g = 10 ** (db / 20) * np.array([min(1, 1 - pan), min(1, 1 + pan)])[:, None]
    bus[:, a:b] += y[:, a - i:b - i] * g


def hit(name, t, db=0.0, pan=0.0, rate=1.0, lo=None, hi=None, cut=None, rev=False, fout=0.03, peak=None):
    """Lay a sound so that its loudest point lands one frame after the picture."""
    y = load(name, rate); y = y / (np.abs(y).max() + 1e-9)
    if rev: y = y[:, ::-1]
    if lo: y = filt(y, 'low', lo)
    if hi: y = filt(y, 'high', hi)
    p = int(np.argmax(np.abs(y).max(0))) if peak is None else int(peak * SR)
    if cut: y = y[:, :p + int(cut * SR)]
    put(fxbus, y, t + 1 / 60 - p / SR, db, pan, fout=fout)


def bed(name, t0, t1, db, start=0.0, rate=1.0, fin=0.3, fout=0.3, lo=None, hi=None):
    y = load(name, rate); y = y / (np.abs(y).max() + 1e-9); need = int((t1 - t0) * SR); y = y[:, int(start * SR):]
    while y.shape[1] < need: y = np.concatenate([y, y], 1)
    y = y[:, :need]
    if lo: y = filt(y, 'low', lo)
    if hi: y = filt(y, 'high', hi)
    put(fxbus, y, t0, db, fin=fin, fout=fout)


# ---------------------------------------------------------------- music, spliced on bar lines
# "The Last Lament" (made in Suno): 120 BPM, but its bars drift (1.98-2.00 s), so every piece is pinned to the film at both ends.
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(pathlib.Path(__file__).parent / 'assets/The_Last_Lament.m4a'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
track = np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(float)
def music(t0, t1, a, b, db=0.0, fin=0.012, fout=0.012):
    """Film t0..t1 plays track a..b; the speed changes by 1% at most."""
    k = (b - a) / (t1 - t0); at = (a + (np.arange(-int(fin * SR), int((t1 - t0 + fout) * SR)) / SR) * k) * SR
    put(mix, np.stack([CubicSpline(np.arange(len(c)), c)(at - int(at[0])) for c in track[:, int(at[0]):int(at[-1]) + 4]]), t0 - fin, db, fin=fin, fout=fout)
# downbeats of the track: 86.10 + 1.984n, and 137.64 + 1.98n from the quiet part on
music(0, 4, 0.10, 4.11, 1.0, fin=0.0, fout=0.35)          # a lone voice, the first drum: what this is
music(4, 6, 84.12, 86.10, 0.0, fin=0.25)                  # the held breath: his small country
music(6, 22, 86.10, 101.97)                               # the drop: the march, the list of scenes, the first two
music(22, 42, 117.84, 137.64)                             # the war, rising to its top
music(42, 50, 157.42, 165.34, 1.0)                        # the climax: fire and elephants
music(50, 58, 137.64, 145.57, 0.5)                        # quiet: the army is tired
music(58, 60, 175.27, 177.23, 0.5, fin=0.1)               # the hush
music(60, 66, 167.32, 173.26, 1.0)                        # the empire breaks, the question
music(66, 70.86, 177.23, 182.09, 1.0)                     # the last chord
rng = np.random.default_rng(7); n = int(3 * SR); ir = rng.standard_normal((2, n)) * np.exp(-np.arange(n) / SR * 2.3); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
i = int(66 * SR); wet = np.stack([fftconvolve(filt(mix[:, i:], 'low', 5000)[c], ir[c])[:N - i] for c in (0, 1)])
mix[:, i:] += wet * 0.5 * np.clip((np.arange(N - i) / SR - 1) / 3, 0, 1)   # a hall, so that the chord rings to the end
k = int(1.2 * SR); mix[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 1.5

def fly(t, db=-12, rate=1.2, pan=0.0): hit('whoosh-cinematic.mp3', t, db, rate=rate, cut=0.4, fout=0.3, pan=pan)
def tap(t, db=-8): hit('click.mp3', t, db)
def fight(ts, db=-10, rate=0.9):
    for i, t in enumerate(ts): hit(f'sword_clash.{i * 3 % 10 + 1}.ogg', t, db, pan=(0.3, -0.25, 0.4, 0.0)[i % 4], rate=rate)
rocks = ['boulder_drop_0.ogg', 'bfh1_rock_falling_01.ogg', 'bfh1_hit_06.ogg', 'bfh1_rock_breaking_01.ogg', 'bfh1_hit_02.ogg']
woods = ['bfh1_wood_hit_03.ogg', 'bfh1_wood_hit_01.ogg', 'bfh1_hit_06.ogg', 'bfh1_wood_hit_02.ogg']
# ---------------------------------------------------------------- the name, the map, the list of scenes
for i in range(5, 9): hit(rocks[i % 5], i * 0.075 - 0.3, -15, pan=-0.6 + i * 0.15, rate=0.72)
hit('impact-bass-2.mp3', 2.0, -11, peak=0.02, fout=1.2); hit('boulder_drop_0.ogg', 2.05, -13, rate=0.6)
fly(4.2, -14, 0.9)
hit('whoosh-cinematic.mp3', 5.98, -17, cut=0.5, fout=0.4); hit('impact-bass-2.mp3', 6.0, -9, peak=0.02, fout=1.2)
bed('Trot.ogg', 6.4, 9.6, -13, start=2.0, rate=1.3, fin=0.6, fout=0.6); fly(7.7, -15, 0.7)
for c, (t0, n) in enumerate([(12, 3), (12.75, 5), (13.5, 2), (14.0, 2)]):
    for j in range(n): hit(woods[(c + j) % 4], t0 + j * 0.13 + 0.09, -9, pan=-0.5 + c * 0.3 + j * 0.05, rate=0.8 + c * 0.06 + j * 0.03)
fly(15.65, -9, 1.0)
# ---------------------------------------------------------------- the young king
bed('Trot.ogg', 16.2, 17.5, -8, start=2.0, rate=1.15); hit('bfh1_hit_02.ogg', 16.6, -10, rate=0.7); bed('Trot.ogg', 18.4, 19.9, -7, start=5.0, rate=1.2)
fly(19.95, -11, 1.4, 0.2)
bed('crowd_shouting_0.ogg', 20.2, 22.0, -13, start=3.0, fin=0.3, fout=0.06, hi=180); bed('Trot.ogg', 20.2, 22.0, -8, start=4.0, rate=1.6, fin=0.2, fout=0.06); fight([21.1, 21.35, 21.6, 21.85])
tap(22.55); tap(23.35); hit('bfh1_wood_breaking_04.ogg', 22.7, -10, rate=0.55, pan=0.2); hit('bfh1_wood_breaking_02.ogg', 23.5, -9, rate=0.5, pan=0.2)
hit('sword.9.ogg', 24.22, -8, pan=-0.1); hit('sword.7.ogg', 24.34, -5, pan=0.25); hit('sword_clash.9.ogg', 24.3, -13, rate=0.8); hit('impact-bass-1.mp3', 24.27, -13, cut=0.7, fout=0.6)
hit('whoosh-cinematic.mp3', 25.98, -13, cut=0.5, fout=0.4); hit('sword.10.ogg', 26.05, -9, rate=0.85); hit('impact-bass-2.mp3', 26.0, -9, peak=0.02, fout=1.2)
# ---------------------------------------------------------------- the war with Persia
bed('shake.flac', 26.75, 27.8, -10, fin=0.25, fout=0.25, lo=900)
for i, t in enumerate([26.95, 27.2, 27.45, 27.62]): hit(rocks[i], t, -12, rate=0.8, pan=-0.3)
bed('crowd_shouting_0.ogg', 27.8, 30.0, -11, start=7.0, fin=0.2, fout=0.06, hi=180); bed('Trot.ogg', 27.9, 29.8, -8, start=4.0, rate=1.7, fin=0.2, fout=0.1); fight([28.6, 28.85, 29.1, 29.4, 29.7], -11)
fly(30.02, -9, 1.5)
for i, t in enumerate([30.75, 31.0, 31.25, 31.5, 32.5, 32.75, 33.0]): hit(['bfh1_rock_falling_05.ogg', 'bfh1_rock_falling_06.ogg', 'bfh1_rock_hit_01.ogg', 'bfh1_rock_falling_01.ogg'][i % 4], t, -10, pan=-0.4 + i * 0.12, rate=0.85)
hit('flame_0.ogg', 31.95, -5, rate=0.8); bed('fire-1.wav', 31.7, 32.5, -15)
hit('cave_in_-_starninjas_0.ogg', 33.42, -5, pan=0.2, cut=0.5, fout=0.35, peak=0.45); hit('bfh1_rock_breaking_01.ogg', 33.35, -9, rate=0.7, pan=0.2)
fly(34.05, -11, 1.4); tap(34.6)
for i in range(12): hit(woods[i % 4], 34.72 + i * 0.07, -12 + i * 0.2, pan=-0.5 + (i * 5 % 12) * 0.09, rate=0.95 + i * 0.03)
fly(36.1, -10, 1.3); tap(36.33, -6)
bed('crowd_shouting_0.ogg', 36.4, 38.2, -12, start=11.0, hi=180, fin=0.2, fout=0.15); fight([37.0, 37.25, 37.47, 37.67], -10, 0.85)
tap(38.12, -5); hit('whoosh-cinematic.mp3', 38.3, -11, rate=1.9, rev=True, cut=0.2, fout=0.15)
bed('crowd_shouting_0.ogg', 38.7, 42.05, -13, start=3.0, fin=0.6, fout=0.08, hi=180); bed('Trot.ogg', 38.9, 41.9, -7, start=4.0, rate=1.7, fin=0.5, fout=0.2); fight([40.95, 41.12, 41.36, 41.55, 41.78]); hit('impact-bass-1.mp3', 41.3, -9, fout=0.8)
hit('ignition.flac', 42.1, -8, rate=0.7); hit('flame_0.ogg', 42.28, -4, rate=0.6); hit('whoosh-cinematic.mp3', 42.2, -12, rate=0.8, cut=0.8, fout=0.6)
bed('fire-1_0.ogg', 42.1, 46.0, -9, fin=0.3, fout=0.05); bed('fire.wav', 42.2, 46.0, -8, start=4, fin=0.3, fout=0.05)
hit('cave_in_-_starninjas_0.ogg', 44.35, -12, peak=0.4, cut=1.5, fout=0.6); hit('bfh1_breaking_01.ogg', 44.1, -14, rate=0.6, pan=0.3); hit('bfh1_falling_04.ogg', 44.9, -14, rate=0.6, pan=0.4)
# ---------------------------------------------------------------- India
bed('rain-thunder.ogg', 46.0, 50.0, -12, start=8.0, fin=0.02, fout=0.03)
for t, db in [(46.0, -4), (47.0, -6), (48.6, -10)]: hit('rain-thunder.ogg', t + 0.02, db, cut=1.4, fout=1.1)
tap(47.53)
for i, t in enumerate([50.5, 51.05, 51.6]): tap(t, -5); hit('impact-bass-1.mp3', t + 0.04, -15 - i * 3, cut=0.5, fout=0.4)
for i in range(7): hit(woods[i % 4], 51.95 + i * 0.07 + (i % 2) * 0.03, -15, pan=-0.4 + i * 0.12, rate=1.1 + i * 0.04)
# ---------------------------------------------------------------- the way home
w = rng.standard_normal((2, int(3.8 * SR))); tt = np.arange(w.shape[1]) / SR
w = filt(filt(w, 'low', 900), 'high', 250) * (0.6 + 0.4 * np.sin(tt * 2.3) * np.sin(tt * 0.9 + 1)); w /= np.abs(w).max(); put(fxbus, w, 52.6, -13, fin=0.7, fout=0.9)
bed('fire-1_0.ogg', 56.3, 59.9, -23, fin=0.8, fout=0.1)
hit('Chunky%20Explosion.mp3', 59.97, -5, peak=0.02, rate=0.8, cut=3.2, fout=2.0); hit('cave_in_-_starninjas_0.ogg', 60.1, -6, peak=0.4, cut=2.4, fout=1.6, rate=0.85); hit('impact-bass-2.mp3', 59.98, -7, peak=0.02, fout=1.4)
fly(62.0, -14, 1.0); hit('swish-3.wav', 62.95, -15, rate=0.5, pan=-0.3); hit('swish-3.wav', 63.55, -15, rate=0.45, pan=0.3)
hit('impact-bass-2.mp3', 66.0, -11, peak=0.02, fout=1.2)
# ---------------------------------------------------------------- the button
hit('click.mp3', 69.33, -4); hit('impact-bass-1.mp3', 69.36, -17, fout=1.0)

# ---------------------------------------------------------------- balance
duck = np.ones(N)
for t, d in [(24.25, 0.5), (42.1, 0.8), (46.0, 0.75), (47.0, 0.8), (60.0, 0.75)]:
    i = int(t * SR); n = int(0.5 * SR); duck[i:i + n] = np.minimum(duck[i:i + n], np.linspace(d, 1, n))
music_l = pyln.Meter(SR).integrated_loudness(mix.T); mix *= 10 ** ((-15.5 - music_l) / 20)
y = mix * duck + fxbus * 0.62
y = filt(y, 'high', 28)
m = pyln.Meter(SR)
for _ in range(3):  # bring it to -14 LUFS under a look-ahead limiter
    y *= 10 ** ((-14 - m.integrated_loudness(y.T)) / 20)
    ceil = 10 ** (-1.5 / 20); env = np.abs(y).max(0); w = int(0.004 * SR)
    need = np.minimum(1, ceil / np.maximum(env, 1e-9))
    y *= uniform_filter1d(minimum_filter1d(need, 2 * w + 1), 2 * w + 1)
y = np.clip(y, -0.86, 0.86)
sf.write(out, y.T.astype(np.float32), SR, subtype='PCM_24')
print('loudness', round(m.integrated_loudness(y.T), 2), 'peak dB', round(20 * np.log10(np.abs(y).max()), 2), 'fx peak', round(float(np.abs(fxbus).max()), 2))
for t in range(0, 72, 2): print(f'{t:2d}-{t+2:2d}s music {20*np.log10(np.sqrt((mix[:, t*SR:(t+2)*SR]**2).mean())+1e-9):6.1f}  fx {20*np.log10(np.sqrt(((fxbus*.62)[:, t*SR:(t+2)*SR]**2).mean())+1e-9):6.1f}')
