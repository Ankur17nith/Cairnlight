#!/usr/bin/env bash
# Everything a commit has to pass. Fast on purpose; add checks as the code grows.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "== go vet"
go vet ./...

echo "== go test"
go test ./...

# Gno packages (anything with a gnomod.toml outside poc/ and .tools/)
if [ -x .tools/bin/gno ]; then
  while IFS= read -r mod; do
    dir="$(dirname "$mod")"
    echo "== gno lint + test: $dir"
    (cd "$dir" && ../../scripts/gno.sh lint . && ../../scripts/gno.sh test .) 2>&1 | tail -n 5
  done < <(find p r -name gnomod.toml 2>/dev/null)
fi

if [ -f web/package.json ] && [ -d web/node_modules ]; then
  echo "== web typecheck, tests, build"
  (cd web && npm run --silent typecheck && npm run --silent test && npm run --silent build)
fi
echo "gate ok"
