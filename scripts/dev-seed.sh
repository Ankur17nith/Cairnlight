#!/usr/bin/env bash
# Seeds a local gnodev node with one proven card, so the pages can be looked at
# in gnoweb. Local only: it refuses any chain id but "dev".
#
#   cd gno && ../.tools/bin/gnodev local -no-watch -web-html \
#       -add-account <va address>=10000000000ugnot -add-account <vb address>=10000000000ugnot &
#   KEYS=<keyring dir> scripts/dev-seed.sh
#
# KEYS is a gnokey home with three keys named author, va and vb, protected by
# the password "pw". "author" must be gnodev's default account (the
# well-known development mnemonic that gnodev prints when it starts).
set -euo pipefail
cd "$(dirname "$0")/.."
KEYS="${KEYS:?set KEYS to a gnokey home holding the keys author, va and vb}"
REMOTE="${REMOTE:-127.0.0.1:26657}"
CHAIN="dev"
PKG="${PKG:-gno.land/r/cairnlight/cairnlight/v0}"
GNOKEY=".tools/bin/gnokey"

call() { # key func [-args x]... ; extra flags before the key go through EXTRA
  local key="$1"; shift
  printf 'pw\n' | "$GNOKEY" maketx call -insecure-password-stdin -home "$KEYS" -pkgpath "$PKG" -func "$1" "${@:2}" \
    -gas-fee 1000000ugnot -gas-wanted 50000000 -chainid "$CHAIN" -remote "$REMOTE" ${EXTRA:-} -broadcast "$key" 2>&1 | grep -E "OK!|error|Error|panic" | head -3
}

broken='package tipjar

import "std"

var owner std.Address

func init() { owner = std.GetOrigCaller() }
'
fixed='package tipjar

import "chain/runtime"

var owner address

func init(cur realm) { owner = cur.Previous().Address() }
'
test='func TestOwner(cur realm, t *testing.T) {
	if owner == "" {
		t.Fatal("owner not set")
	}
}'
hash="$(python3 -I - "$broken" "$fixed" "$test" <<'PY'
import hashlib, sys
data = "cairnlight/card/v1\n" + "".join(f"{len(x)}:{x}\n" for x in sys.argv[1:4])
print(hashlib.sha256(data.encode()).hexdigest())
PY
)"

echo "post"
call author PostCard -args 'std was split into chain, chain/runtime and chain/banker' \
  -args 'The old std package no longer exists. The caller of a crossing function is cur.Previous().Address(). The original caller is unsafe.OriginCaller().' \
  -args "$broken" -args "$fixed" -args "$test" -args 'gno:tool:a01b1091/std' -args 'std,migration' -args 'v1.8.0'
echo "attach error"
call author AttachError -args 1 -args 'tipjar.gno:3:8: package std is not in std (/gnoroot/gnovm/stdlibs/std)'
echo "attest, twice"
EXTRA="-send 1000000ugnot" call va Attest -args 1 -args "$hash" -args 'v1.8.0' -args true -args true -args 364000
EXTRA="-send 1000000ugnot" call vb Attest -args 1 -args "$hash" -args 'v1.8.0' -args true -args true -args 371000
echo "a question nobody has answered"
call author Ask -args 'undefined: crossing' -args 'Upgrading a realm from the old examples.' \
  -args 'tipjar.gno:7:2: undefined: crossing' -args '' -args 'migration'
