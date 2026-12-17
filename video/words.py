import sys, json, subprocess, numpy as np, glob
from faster_whisper import WhisperModel
m = WhisperModel("small.en", device="cpu", compute_type="int8")
out = {}
for f in sorted(glob.glob("vo/*.wav")):
    raw = subprocess.run(["ffmpeg","-v","error","-i",f,"-f","s16le","-ac","1","-ar","16000","-"],capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype("float32")/32768
    segs, _ = m.transcribe(a, beam_size=5, word_timestamps=True)
    out[f[3:5]] = [[w.word.strip(), round(w.start,2)] for s in segs for w in s.words]
json.dump(out, open("words.json","w"))
for k,v in out.items(): print(k, " ".join(f"{w}@{t}" for w,t in v))
