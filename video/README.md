# The demo video, rebuilt from this folder

The script and the shot list are in [`script.md`](script.md). No video editor was used: every frame is drawn in a browser or cut with ffmpeg, so the film can be rebuilt after a change.

| Part | How | Output |
|---|---|---|
| Voice | [Kokoro](https://github.com/hexgrad/kokoro) 82M through `kokoro-onnx`, on the CPU. The voice is an even mix of its `hm_omega` (Hindi-English) and `am_michael` (American English) voices, reading `lines.json`. Apache 2.0, no account. | `vo/NN.wav` |
| Word timings | `words.py`, faster-whisper `small.en`. Used to place the captions, and as a check that every line is heard as written. | `words.json` |
| Scenes | `scenes/scenes.html`: every element is a function of time, and `render.cjs` draws one frame at a time in headless Chromium at 30 fps. | `renders/<scene>.mp4` |
| The site | `capture.cjs` scrolls and types in the real site (the Pages build, served locally) one frame at a time. | `renders/site_<part>.mp4` |
| Recordings | My own screen recordings of the Adena transaction and the `gnokey` read-back, cropped with ffmpeg (see below). | `renders/adena.mp4`, `renders/readback.mp4` |
| Music | `music.py` draws a slow four-chord pad from sine waves. Nothing sampled, nothing to license. | `music.wav` |
| Assembly | `assemble.py out.mp4`: 0.35 s crossfades, each voice line placed at its scene, the music ducked under the voice, loudness normalized to -16 LUFS, and captions burned in. | the film |

## Run order

```bash
video/setup.sh                                   # fonts, logo, the real `cairnlight why` output
python3 -m http.server 8877 -d video/scenes &    # scenes need http, not file://
cd web && VITE_BASE=/Cairnlight/ VITE_RPC_URL=https://rpc.onyx.testnets.gno.land \
  VITE_REALM=gno.land/r/nym-cairnlight001/cairnlight/v0 npx vite build --outDir /tmp/site/Cairnlight && cd ..
python3 -m http.server 8811 -d /tmp/site &
cd video
python3 voice_all.py && python3 words.py         # needs kokoro-onnx (models/) and faster-whisper
python3 music.py
./render_all.sh && node render.cjs browser 1 snap:0 && node render.cjs adena 1 snap:0 && node render.cjs readback 1 snap:0
node capture.cjs
python3 assemble.py Cairnlight-demo.mp4
```

The Kokoro files go in `video/models/`: `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the kokoro-onnx releases page. The captions need IBM Plex Mono as a TTF in `video/fonts_ttf/` (convert the `@fontsource` WOFF with fontTools).

## The two recordings

They are not in the repository: they are screen captures of my desktop. The crops I used, for 1920x1080 input:

```bash
# Adena: keep the page and the wallet panel, drop everything above y=180 and the dock; cut 0-8.8 s and 10.0-13.4 s
ffmpeg -i ask.mp4 -filter_complex "[0]trim=0:8.8,setpts=PTS-STARTPTS[a];[0]trim=10:13.4,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1,crop=1920:835:0:180,scale=1760:-2" adena_crop.mp4
# read-back: the five terminal lines, with the user@host part of the prompt painted over
ffmpeg -i query.mp4 -vf "trim=1:7.6,setpts=PTS-STARTPTS,crop=1416:110:4:176,drawbox=x=0:y=0:w=164:h=22:color=0x1b1b1b:t=fill,drawbox=x=0:y=80:w=164:h=22:color=0x1b1b1b:t=fill,scale=1700:132" b_crop.mp4
```

The Adena crop also paints the site's old paragraph over with its current text; `script.md` says exactly what changed and why.
