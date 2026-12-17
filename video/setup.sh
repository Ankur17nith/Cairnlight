#!/usr/bin/env bash
# Puts the fonts, the logo and the real lookup output next to scenes.html.
# Run from the repository root after `make toolchain`, `go build -o cairnlight ./cmd/cairnlight` and `cd web && npm ci`.
set -euo pipefail
V=video; F=web/node_modules/@fontsource
mkdir -p $V/scenes/fonts $V/renders $V/vo
cp $F/ibm-plex-mono/files/ibm-plex-mono-latin-{400,500,600}-normal.woff2 $F/pixelify-sans/files/pixelify-sans-latin-{400,600}-normal.woff2 $V/scenes/fonts/
cp web/public/brand/mark-day.svg $V/scenes/
# The scene shows this command's real output, read from the realm on onyx-1.
(cd poc/broken && GNOROOT=$PWD/../../.tools/gno ../../.tools/bin/gno test . 2>&1 || true) \
  | PATH=$PWD/.tools/bin:$PATH ./cairnlight why -chain onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 \
      -realm gno.land/r/nym-cairnlight001/cairnlight/v0 > $V/why.txt
python3 -c "import json;json.dump(open('$V/why.txt').read().rstrip('\n').split('\n'),open('$V/scenes/why.json','w'))"
echo "ok: now serve $V/scenes on :8877 and the site build on :8811 (see README)"
