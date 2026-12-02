#!/usr/bin/env bash
# Runs gno/integration/*.txtar on a local in-memory gno.land node, using the
# integration harness in the pinned gno checkout. These cover what the unit
# tests can't: calls made by a real account, with coins attached.
#
# The realm and errfp sources are appended to each script as txtar files, and
# the result is copied into the checkout's testdata folder for the run and
# removed afterwards. Needs `make toolchain`. Takes a few minutes the first time
# (it compiles the node).
set -euo pipefail
cd "$(dirname "$0")/.."
root="$(pwd)"
td="$root/.tools/gno/gno.land/pkg/integration/testdata"
[ -d "$td" ] || { echo "run 'make toolchain' first" >&2; exit 2; }

python3 -I - "$root" "$td" <<'PY'
import hashlib, pathlib, sys
root, td = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])

def files(dirname):
    d = root / dirname
    out = []
    for f in sorted(d.iterdir()):
        n = f.name
        if not f.is_file() or n.endswith(("_test.gno", "_filetest.gno")):
            continue
        out.append((n, f.read_text()))
    return out

# The hash PostCard computes, for the card the script posts (see contentHash in cards.gno).
broken, fixed, test = "old", "new", "func TestX(t *testing.T) {}"
data = "cairnlight/card/v1\n" + "".join(f"{len(x)}:{x}\n" for x in (broken, fixed, test))
digest = hashlib.sha256(data.encode()).hexdigest()

for head in sorted((root / "gno" / "integration").glob("*.txtar.head")):
    body = head.read_text().replace("@HASH@", digest)
    for prefix, src in (("errfp", "gno/p/errfp/v0"), ("realm", "gno/r/cairnlight/v0")):
        for name, text in files(src):
            body += f"\n-- {prefix}/{name} --\n{text}"
            if not text.endswith("\n"):
                body += "\n"
    (td / ("cairnlight_" + head.name.removesuffix(".head"))).write_text(body)
PY

cd .tools/gno
trap 'rm -f gno.land/pkg/integration/testdata/cairnlight_*.txtar' EXIT
go test ./gno.land/pkg/integration -run 'TestTestdata/cairnlight_' -count=1 -v 2>&1 | tail -n "${TAIL:-40}"
