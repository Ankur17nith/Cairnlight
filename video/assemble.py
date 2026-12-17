import json, subprocess, sys
X = 0.35  # crossfade
SEGS = [  # (video, vo, vo offset inside the segment, kind)
 ("renders/problem.mp4","01",0.6,"full"), ("renders/stale.mp4","02",0.4,"full"), ("renders/title.mp4","03",0.4,"full"),
 ("renders/how.mp4","04",0.5,"full"), ("renders/site_hero.mp4","05",0.4,"site"), ("renders/site_errors.mp4","06",0.4,"site"),
 ("renders/site_proof.mp4","07",0.4,"site"), ("renders/site_drift.mp4","08",0.4,"site"), ("renders/adena.mp4","09",0.4,"full"),
 ("renders/readback.mp4","10",0.4,"full"), ("renders/cli.mp4","11",0.4,"full"), ("renders/site_bench.mp4","12",0.4,"site"),
 ("renders/numbers.mp4","13",0.4,"full"), ("renders/limits.mp4","14",0.4,"full"), ("renders/close.mp4","15",0.5,"full")]
dur = lambda f: float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f]).decode())
words = json.load(open("words.json")); caps = json.load(open("captions.json"))
# 1. composite site captures into the browser frame
for v, *_ , kind in SEGS:
    if kind == "site":
        src = v; out = v.replace(".mp4", "_framed.mp4")
        subprocess.run(["ffmpeg","-v","error","-y","-loop","1","-i","renders/browser_0.png","-i",src,"-filter_complex","[0][1]overlay=100:76:shortest=1,format=yuv420p","-r","30","-c:v","libx264","-crf","16",out], check=True)
vids = [v.replace(".mp4","_framed.mp4") if k == "site" else v for v,_,_,k in SEGS]
D = [dur(v) for v in vids]
starts, acc = [], 0.0
for i, d in enumerate(D): starts.append(acc); acc += d - X
total = acc + X
print("total", round(total, 2))
# 2. video graph with crossfades
inp = []; [inp.extend(["-i", v]) for v in vids]
g = []; last = "[0:v]"; off = 0.0
for i in range(1, len(vids)):
    off += D[i-1] - X; o = f"[x{i}]"
    g.append(f"{last}[{i}:v]xfade=transition=fade:duration={X}:offset={off:.3f}{o}"); last = o
# captions (ASS)
def ts(s): h = int(s // 3600); m = int(s % 3600 // 60); return f"{h}:{m:02d}:{s % 60:05.2f}"
ass = ["[Script Info]","ScriptType: v4.00+","PlayResX: 1920","PlayResY: 1080","","[V4+ Styles]",
 "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
 "Style: C,IBM Plex Mono,30,&H00D0E2E8,&H00D0E2E8,&H1A16110E,&H1A16110E,0,0,0,0,100,100,0,0,3,14,0,2,120,120,30,1","","[Events]","Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
for i, (v, n, voff, k) in enumerate(SEGS):
    w = words[n]; t0 = starts[i] + voff + w[0][1]; t1 = starts[i] + voff + dur(f"vo/{n}.wav") - 0.1
    parts = [p.strip() for p in caps[n].split("|")]; L = sum(len(p) for p in parts); t = t0
    for p in parts:
        e = t + (t1 - t0) * len(p) / L
        ass.append(f"Dialogue: 0,{ts(t)},{ts(e - 0.04)},C,,0,0,0,,{p}"); t = e
open("captions.ass","w").write("\n".join(ass) + "\n")
g.append(f"{last}fade=t=in:st=0:d=0.6,fade=t=out:st={total-1.2:.3f}:d=1.2,subtitles=captions.ass:fontsdir=fonts_ttf[vout]")
# 3. audio: voice lines placed by segment start, music bed ducked under voice
ai = len(vids); vo_in = []; amix = []
for i, (v, n, voff, k) in enumerate(SEGS):
    vo_in.extend(["-i", f"vo/{n}.wav"]); ms = int((starts[i] + voff) * 1000)
    g.append(f"[{ai+i}:a]aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms}[v{i}]"); amix.append(f"[v{i}]")
mi = ai + len(SEGS)
g.append(f"{''.join(amix)}amix=inputs={len(amix)}:normalize=0,apad,atrim=0:{total:.3f},asplit=2[voice][sc]")
g.append(f"[{mi}:a]atrim=0:{total:.3f},volume=0.085,afade=t=out:st={total-3:.3f}:d=3[mus]")
g.append("[mus][sc]sidechaincompress=threshold=0.03:ratio=3:attack=40:release=600[duck]")
g.append("[voice][duck]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]")
cmd = ["ffmpeg","-v","error","-y",*inp,*vo_in,"-i","music.wav","-filter_complex",";".join(g),"-map","[vout]","-map","[aout]",
       "-c:v","libx264","-preset","slow","-crf","18","-pix_fmt","yuv420p","-r","30","-c:a","aac","-b:a","192k","-ar","48000","-movflags","+faststart",sys.argv[1]]
subprocess.run(cmd, check=True); print("done", sys.argv[1])
