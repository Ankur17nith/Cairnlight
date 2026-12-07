#!/usr/bin/env bash
# End-to-end check of the command line against a throwaway local node.
# Starts gnodev, posts the three sample cards through `cairnlight post`, has two
# other accounts attest one with `cairnlight attest`, then pipes corpus errors
# through `cairnlight why` and checks which card comes back.
#
# Local only: chain id "dev", keys created in a temp keyring, nothing leaves
# this machine. Takes about a minute. Needs `make toolchain` first.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
T="$(mktemp -d)"
GNODEV_PID=""
cleanup() { [ -n "$GNODEV_PID" ] && kill "$GNODEV_PID" 2>/dev/null; [ -n "${KEEP:-}" ] && cp "$T"/gnodev.log /tmp/cli-gnodev.log 2>/dev/null; rm -rf "$T"; }
trap cleanup EXIT

GNOKEY="$ROOT/.tools/bin/gnokey"
[ -x "$GNOKEY" ] && [ -x "$ROOT/.tools/bin/gnodev" ] || { echo "run 'make toolchain' first" >&2; exit 1; }
CL="$T/cairnlight"
go build -o "$CL" ./cmd/cairnlight

export GNOHOME="$ROOT/.tools/gnohome"
KEYS="$T/keys"; mkdir -p "$KEYS"
PW=pw
newkey() { printf '%s\n%s\n' "$PW" "$PW" | "$GNOKEY" add -home "$KEYS" -insecure-password-stdin "$1" >"$T/$1.add" 2>&1; }
addr() { "$GNOKEY" list -home "$KEYS" 2>/dev/null | grep -E "^[0-9]+\. $1 " | grep -oE 'addr: g1[a-z0-9]+' | cut -d' ' -f2; }
newkey author; newkey va; newkey vb
AU="$(addr author)"; VA="$(addr va)"; VB="$(addr vb)"
[ -n "$AU" ] && [ -n "$VA" ] && [ -n "$VB" ] || { echo "could not create verifier keys" >&2; exit 1; }

PORT="${PORT:-26657}"
(cd gno && exec "$ROOT/.tools/bin/gnodev" local -no-watch -no-web \
   -node-rpc-listener "127.0.0.1:$PORT" \
   -add-account "$AU=10000000000ugnot" -add-account "$VA=10000000000ugnot" -add-account "$VB=10000000000ugnot" >"$T/gnodev.log" 2>&1) &
GNODEV_PID=$!
for i in $(seq 1 90); do
  curl -sf "http://127.0.0.1:$PORT/status" >/dev/null 2>&1 && break
  sleep 1
done
curl -sf "http://127.0.0.1:$PORT/status" >/dev/null || { tail -20 "$T/gnodev.log"; echo "node did not start" >&2; exit 1; }

export CAIRNLIGHT_REMOTE="127.0.0.1:$PORT" CAIRNLIGHT_CHAIN=dev CAIRNLIGHT_GNOKEY="$GNOKEY"
export CAIRNLIGHT_REALM="gno.land/r/cairnlight/cairnlight/v0"
cl() { "$CL" "$@"; }
txf=(-home "$KEYS" -password-stdin)

fail=0
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1 (got '$2', want '$3')"; fail=1; fi; }

# Sample cards: code from the fixtures, error text from the corpus.
python3 -I - "$T" "$ROOT" <<'PY'
import json, os, sys
t, root = sys.argv[1:3]
cards = json.load(open(f"{root}/web/src/fixtures/cards.json"))
for c in cards:
    d = f"{t}/{c['corpusCase']}"; os.makedirs(d)
    open(f"{d}/broken.gno", "w").write(c["broken"] + "\n")
    open(f"{d}/fixed.gno", "w").write(c["fixed"] + "\n")
    open(f"{d}/test.gno", "w").write("func TestFixed(t *testing.T) {}\n")
    open(f"{d}/title", "w").write(c["title"])
    open(f"{d}/explain", "w").write(c["explanation"])
PY
# The error each broken file prints, as gno would show it.
printf 'c01.gno:3:8: package std is not in std ($GNOROOT/gnovm/stdlibs/std)\n' >"$T/01-std-import/err"
printf 'c03.gno:6:2: undefined: crossing (code=gnoTypeCheckError)\n' >"$T/03-old-crossing-call/err"
printf 'c05.gno:6:9: undefined: runtime.OriginCaller (code=gnoTypeCheckError)\n' >"$T/05-runtime-origincaller-missing/err"

for d in 01-std-import 03-old-crossing-call 05-runtime-origincaller-missing; do
  out="$(printf '%s\n' "$PW" | cl post "${txf[@]}" -key author -title "$(cat "$T/$d/title")" -explain "$T/$d/explain" \
        -broken "$T/$d/broken.gno" -fixed "$T/$d/fixed.gno" -test "$T/$d/test.gno" -error "$T/$d/err" -tags cli,sample 2>&1)" || { echo "$out"; exit 1; }
  echo "$out" | head -1
done

# Two other accounts attest card 1 (each call prompts for the password once).
for k in va vb; do
  printf '%s\n' "$PW" | cl attest 1 "${txf[@]}" -key "$k" -reproduces -passes -gas 364000 >/dev/null
done

# why: the corpus errors, with different paths and line numbers than were posted.
printf 'x/other.gno:9:1: package std is not in std (/somewhere/else/gnovm/stdlibs/std)\n' | cl why >"$T/why1" 2>&1
check "why finds the std card" "$(head -1 "$T/why1" | cut -d' ' -f1-2)" "card 1"
grep -q "proven on v1.8.0" "$T/why1" && echo "ok   card 1 shows as proven after two attestations" || { echo "FAIL card 1 not proven"; cat "$T/why1"; fail=1; }

out="$(printf 'main.gno:12:4: undefined: crossing (code=gnoTypeCheckError)\n' | cl why 2>&1 | head -1 | cut -d' ' -f1-2)"
check "why finds the crossing card" "$out" "card 2"
out="$(printf 'a.gno:2:2: undefined: runtime.OriginCaller (code=gnoTypeCheckError)\n' | cl why 2>&1 | head -1 | cut -d' ' -f1-2)"
check "why finds the OriginCaller card" "$out" "card 3"

rc=0; printf 'z.gno:1:1: something nobody has seen (code=gnoTypeCheckError)\n' | cl why >/dev/null 2>&1 || rc=$?
check "an unknown error exits 1" "$rc" "1"

# attesting a card that does not exist must fail before anything is signed.
rc=0; cl attest 99 "${txf[@]}" -key va -reproduces -passes </dev/null >/dev/null 2>&1 || rc=$?
check "attest on a missing card fails" "$rc" "2"

# The starter cards are real code in cards/. Load three of them with `seed -post`,
# then let two other accounts run each with `cairnlight verify -attest`, which
# executes gno itself.
vopts=(-gno-bin "$ROOT/.tools/bin/gno" -gnoroot "$ROOT/.tools/gno" -gnohome "$ROOT/.tools/gnohome")
sopts=("${vopts[@]}" -dir "$ROOT/cards")
out="$(printf '%s\n' "$PW" | cl seed "${sopts[@]}" "${txf[@]}" -key author -post crossing origincaller std-import 2>&1)" || { echo "$out"; exit 1; }
echo "$out" | tail -1
# seed sorts by name: crossing=4, origincaller=5, std-import=6.
for n in 4 5 6; do
  for k in va vb; do
    out="$(printf '%s\n' "$PW" | cl verify "$n" "${txf[@]}" "${vopts[@]}" -key "$k" -attest 2>&1)" || { echo "$out"; fail=1; }
  done
  echo "$out" | sed -n '2,3p;$p'
done
# A card whose "fix" does not compile must report passes=false and exit 1.
mkdir -p "$T/bad"; cp "$ROOT/cards/crossing/broken.gno" "$T/bad/broken.gno"; cp "$ROOT/cards/crossing/test.gno" "$T/bad/test.gno"
printf 'package tipjar\n\nvar total int\n\nfunc Tip(cur realm) {\n\tnope()\n}\n' >"$T/bad/fixed.gno"
printf '%s\n' "$PW" | cl post "${txf[@]}" -key author -title "bad fix" -broken "$T/bad/broken.gno" -fixed "$T/bad/fixed.gno" -test "$T/bad/test.gno" -error "$ROOT/cards/crossing/err.txt" >/dev/null
rc=0; out="$(cl verify 7 "${vopts[@]}" 2>&1)" || rc=$?
check "a card whose fix fails exits 1" "$rc" "1"
case "$out" in *"fixed passes the test:       false"*) echo "ok   and says the fix did not pass";; *) echo "FAIL bad fix output: $out"; fail=1;; esac
for pair in 4:crossing 5:origincaller 6:std-import; do
  n="${pair%%:*}"; d="${pair##*:}"
  got="$(cat "$ROOT/cards/$d/err.txt" | cl why 2>&1 | sed -n 2p)"
  case "$got" in proven\ on\ v1.8.0*) echo "ok   card $n ($d) is proven after two verify -attest runs";; *) echo "FAIL card $n: $got"; fail=1;; esac
done

# Seeding everything: the three already on the chain are skipped. The realm lets
# one account post 10 cards per 100 blocks and 7 are used, so the run must stop
# at the limit, say so, and exit non-zero (-retry-wait 0 stops instead of waiting).
# A small copy of the cards, with the three already posted renamed to sort first,
# so the skip lines come before the limit whatever the full set looks like.
sub="$(mktemp -d)"
for c in crossing origincaller std-import; do cp -r "$ROOT/cards/$c" "$sub/a-$c"; done
for c in assign-to-constant avl-key-type banker-needs-realm break-outside-loop; do cp -r "$ROOT/cards/$c" "$sub/$c"; done
subopts=("${vopts[@]}" -dir "$sub")
rc=0; out="$(printf '%s\n' "$PW" | cl seed "${subopts[@]}" "${txf[@]}" -key author -retry-wait 0 -post 2>&1)" || rc=$?
rm -rf "$sub"
check "seed stops at the post limit with a non-zero exit" "$rc" "2"
echo "$out" | grep -q "^skip a-crossing" && echo "ok   cards already on the chain are skipped" || { echo "FAIL no skip line"; fail=1; }
echo "$out" | grep -qE "posted 3, skipped [0-9]+ before the post limit" && echo "ok   it says how far it got" || { echo "FAIL limit message: $(echo "$out" | grep posted)"; fail=1; }
got="$(cat "$ROOT/cards/assign-to-constant/err.txt" | cl why 2>&1 | sed -n 1p | sed "s/^card [0-9]*  //")"
check "a seeded card is found by its error" "$got" "cannot assign to a constant"

[ "$fail" = 0 ] && echo "cli integration passed" || { echo "cli integration FAILED"; exit 1; }
