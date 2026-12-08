#!/usr/bin/env bash
# Starts `cairnlight mcp` over stdio, the way an agent client would, and checks
# the three tools answer. Needs `make toolchain`.
set -euo pipefail
cd "$(dirname "$0")/.."
root="$(pwd)"
bin="$(mktemp -d)/cairnlight"
go build -o "$bin" ./cmd/cairnlight
srv=("$bin" mcp -cards cards -gno-bin "$root/.tools/bin/gno" -gnoroot "$root/.tools/gno" -gnohome "$root/.tools/gnohome")
call() { python3 -I scripts/mcp-call.py "$@" -- "${srv[@]}"; }
fail=0
ok() { echo "ok   $1"; }
bad() { echo "FAIL $1"; fail=1; }

out="$(call cairnlight_diagnose '{"error":"/home/x/tipjar.gno:9:3: undefined: crossing (code=gnoTypeCheckError)"}')"
echo "$out" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d["cards"][0]["ref"]=="crossing" and d["fingerprint"]["key"]=="gno:typecheck:1ba61c8e/crossing" else 1)' \
  && ok "diagnose finds the crossing card by its error" || bad "diagnose"
out="$(call cairnlight_search '{"query":"nil map"}')"
echo "$out" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d["cards"][0]["ref"]=="nil-map-write" else 1)' \
  && ok "search finds the nil map card" || bad "search"
out="$(call cairnlight_verify '{"ref":"crossing"}')"
echo "$out" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d["verdict"]=="proven" else 1)' \
  && ok "verify re-runs a card with the real gno" || bad "verify"
rc=0; call cairnlight_diagnose '{"error":""}' >/dev/null 2>&1 || rc=$?
[ "$rc" = 1 ] && ok "an empty error is refused" || bad "empty error exit $rc"
[ "$fail" = 0 ] && echo "mcp smoke passed" || { echo "mcp smoke FAILED"; exit 1; }
