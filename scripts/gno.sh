#!/usr/bin/env bash
# Run the pinned gno with GNOROOT set. Usage: scripts/gno.sh test -v .
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
[ -x "$root/.tools/bin/gno" ] || { echo "run 'make toolchain' first" >&2; exit 1; }
GNOROOT="$root/.tools/gno" exec "$root/.tools/bin/gno" "$@"
