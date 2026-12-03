#!/usr/bin/env bash
# Fill the dependency cache for every Gno package under gno/, from onyx-1.
# Safe to run again: packages already in the cache are skipped.
set -euo pipefail
cd "$(dirname "$0")/.."
export GNO_SKIP_DEPS=1 # this script is what fills the cache; scripts/gno.sh must not call it again
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
find gno -name gnomod.toml | while IFS= read -r mod; do
  dir="$(dirname "$mod")"
  (cd "$dir" && "$OLDPWD/scripts/gno.sh" mod download -remote-overrides "gno.land=$REMOTE" 2>&1 | grep -v '^$' || true)
done
# Test-only imports are not fetched above; read them from the node directly.
python3 -I scripts/gno-fetch.py gno/deps.txt "${GNOHOME:-.tools/gnohome}"
