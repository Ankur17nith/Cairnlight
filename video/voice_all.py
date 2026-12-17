import json, soundfile as sf, numpy as np
from kokoro_onnx import Kokoro
k = Kokoro("models/kokoro-v1.0.onnx", "models/voices-v1.0.bin")
v = k.get_voice_style("hm_omega")*0.5 + k.get_voice_style("am_michael")*0.5
for n, text in json.load(open("lines.json")):
    s, sr = k.create(text, voice=v, speed=0.98, lang="en-us")
    sf.write(f"vo/{n}.wav", s, sr); print(n, round(len(s)/sr, 2), flush=True)
