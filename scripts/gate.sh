#!/usr/bin/env bash
# Everything a commit has to pass. Fast on purpose; add checks as the code grows.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== go vet"
go vet ./...

echo "== go test"
go test ./...

# Gno packages: lint and test every one under gno/ with the pinned gno.
root="$(pwd)"
if [ -x .tools/bin/gno ]; then
  echo "== gno dependencies (from onyx-1)"
  bash scripts/gno-deps.sh
  while IFS= read -r mod; do
    dir="$(dirname "$mod")"
    echo "== gno lint + test: $dir"
    (cd "$dir" && "$root/scripts/gno.sh" lint . && "$root/scripts/gno.sh" test .) 2>&1 | tail -n 5
  done < <(find gno -name gnomod.toml)
  echo "== gno integration (local node)"
  TAIL=6 bash scripts/gno-integration.sh
  echo "== cli integration (gnodev)"
  bash scripts/cli-integration.sh 2>&1 | tail -n 4
fi

if [ -f web/package.json ] && [ -d web/node_modules ]; then
  echo "== web typecheck, tests, build"
  (cd web && npm run --silent typecheck && npm run --silent test && npm run --silent build)
fi
echo "gate ok"
