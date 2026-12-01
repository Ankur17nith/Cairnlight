#!/usr/bin/env bash
# Run the pinned gno with GNOROOT set. Usage: scripts/gno.sh test -v .
#
# GNOHOME points at a cache inside .tools/, filled from the onyx-1 test network
# by scripts/gno-deps.sh. Without that, gno fetches missing dependencies from
# its built-in default, which is the mainnet RPC. This project is testnet only.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
[ -x "$root/.tools/bin/gno" ] || { echo "run 'make toolchain' first" >&2; exit 1; }
export GNOHOME="${GNOHOME:-$root/.tools/gnohome}"
GNOROOT="$root/.tools/gno" exec "$root/.tools/bin/gno" "$@"
