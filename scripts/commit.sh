#!/usr/bin/env bash
# Gate, then commit the given paths. Usage: scripts/commit.sh "message" path [path...]
# Set NO_GATE=1 for docs-only commits. Author comes from this repo's git config.
set -euo pipefail
cd "$(dirname "$0")/.."
msg="${1:?message required}"; shift
[ "$#" -gt 0 ] || { echo "give at least one path" >&2; exit 2; }
git config user.name  >/dev/null || { echo "git user.name not set" >&2; exit 1; }
git config user.email >/dev/null || { echo "git user.email not set" >&2; exit 1; }
if printf '%s' "$msg" | grep -qiE 'co-authored-by|claude|generated with'; then
  echo "refusing: commit message carries a trailer or tool name" >&2; exit 1
fi
if [ "${NO_GATE:-0}" != "1" ]; then bash scripts/gate.sh >/tmp/cairnlight-gate.log 2>&1 \
  || { tail -30 /tmp/cairnlight-gate.log; echo "gate failed, not committing" >&2; exit 1; }; fi
git add -- "$@"
git commit -q -m "$msg"
git log --oneline | head -1
