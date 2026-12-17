# A quiet ambient pad, generated here: four chords, soft attack, no samples, no rights to clear.
import numpy as np, soundfile as sf
sr, dur = 44100, 230.0
t = np.arange(int(sr * dur)) / sr
midi = lambda m: 440 * 2 ** ((m - 69) / 12)
chords = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]]  # Am F C G
seg = 8.0
out = np.zeros_like(t)
rng = np.random.default_rng(7)
for k in range(int(dur // seg) + 1):
    c = chords[k % 4]; t0 = k * seg
    m = (t >= t0 - 1) & (t < t0 + seg + 3)
    tt = t[m] - t0
    env = np.clip((tt + 1) / 2.5, 0, 1) * np.clip((seg + 3 - tt) / 3.5, 0, 1)
    for i, n in enumerate(c):
        f = midi(n); amp = 0.16 if i == 0 else 0.08
        for det in (-0.12, 0.12):
            ph = rng.uniform(0, 6.28)
            out[m] += amp * env * (np.sin(2 * np.pi * (f + det) * tt + ph) + 0.18 * np.sin(4 * np.pi * (f + det) * tt + ph))
# slow shimmer: a soft high note every 4 s from the chord
for k in range(int(dur // 4)):
    c = chords[(k // 2) % 4]; f = midi(c[(k % 3) + 2] + 12); t0 = k * 4 + 0.5
    m = (t >= t0) & (t < t0 + 3.5); tt = t[m] - t0
    out[m] += 0.035 * np.exp(-tt * 1.4) * np.sin(2 * np.pi * f * tt) * np.clip(tt / 0.02, 0, 1)
out *= 0.5 + 0.5 * np.clip(t / 3, 0, 1)
out /= np.abs(out).max() * 1.05
st = np.stack([out, np.roll(out, int(0.011 * sr))], 1)
sf.write("music.wav", st.astype(np.float32), sr)
print("ok", dur)
