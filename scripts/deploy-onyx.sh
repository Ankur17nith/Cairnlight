#!/usr/bin/env bash
# Deploy p/errfp to the onyx-1 test network.
#
#   NS=<namespace> scripts/deploy-onyx.sh --check      key, address, balance, namespace. No transaction.
#   NS=<namespace> scripts/deploy-onyx.sh --simulate   dry run of the deploy. Nothing is broadcast.
#   NS=<namespace> scripts/deploy-onyx.sh --yes        really deploy.
#
# The key comes from the environment variable CAIRNLIGHT_DEPLOY_MNEMONIC. It is
# never taken from an argument and never printed. Use a throwaway testnet key
# funded from the faucet, not one that holds anything you care about.
#
# Testnet only: the chain id is fixed below and the script refuses anything else.
set -euo pipefail
cd "$(dirname "$0")/.."

CHAIN_ID="onyx-1"
REMOTE="${REMOTE:-https://rpc.onyx.testnets.gno.land:443}"
GAS_FEE="${GAS_FEE:-1000000ugnot}"
GAS_WANTED="${GAS_WANTED:-100000000}"
GNOKEY=".tools/bin/gnokey"

mode="${1:-}"
case "$mode" in
  --check|--simulate|--yes) ;;
  *) echo "usage: NS=<namespace> $0 --check | --simulate | --yes" >&2; exit 2 ;;
esac

if [ -z "${CAIRNLIGHT_DEPLOY_MNEMONIC:-}" ]; then
  echo "CAIRNLIGHT_DEPLOY_MNEMONIC is not set. Add it in the environment settings (never in chat)." >&2
  echo "Use a throwaway key funded from the onyx-1 faucet." >&2
  exit 2
fi
if [ -z "${NS:-}" ]; then
  echo "set NS to the Gno namespace to deploy under, for example NS=alice" >&2
  exit 2
fi
if ! [[ "$NS" =~ ^[a-z][a-z0-9_]*$ ]]; then
  echo "NS must be lower-case letters, digits and underscores, starting with a letter" >&2
  exit 2
fi
[ -x "$GNOKEY" ] || { echo "run 'make gnokey' first" >&2; exit 2; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
pass="$(head -c 24 /dev/urandom | base64)" # keyring password; lives only in this process

# Import the key into a throwaway keyring. gnokey asks for the mnemonic first and
# then the password twice; all three go in over stdin.
if ! imp="$(printf '%s\n%s\n%s\n' "$CAIRNLIGHT_DEPLOY_MNEMONIC" "$pass" "$pass" |
  "$GNOKEY" add -recover -insecure-password-stdin -quiet -home "$work/keys" deployer 2>&1)"; then
  echo "could not import the key: $(printf '%s' "$imp" | grep -iE 'invalid|error|fail' | head -1)" >&2
  echo "is CAIRNLIGHT_DEPLOY_MNEMONIC a valid seed phrase?" >&2
  exit 1
fi
addr="$("$GNOKEY" list -home "$work/keys" 2>/dev/null | sed -n 's/.*addr: \(g1[a-z0-9]*\).*/\1/p' | head -1)"
[ -n "$addr" ] || { echo "could not read the key's address" >&2; exit 1; }
echo "deployer address: $addr"
echo "chain: $CHAIN_ID via $REMOTE"

# Balance. An account the chain has never seen has no record yet.
acct="$("$GNOKEY" query "auth/accounts/$addr" -remote "$REMOTE" 2>&1 || true)"
coins="$(printf '%s' "$acct" | sed -n 's/.*"coins": *"\([^"]*\)".*/\1/p' | head -1)"
if [ -z "$coins" ]; then
  echo "balance: none. This address has not been funded on $CHAIN_ID yet." >&2
  echo "Fund it from the faucet (https://faucet.gno.land), then run this again." >&2
  exit 3
fi
echo "balance: $coins"

# The namespace has to belong to this address, or the chain refuses the deploy.
owner="$("$GNOKEY" query vm/qeval -data "gno.land/r/sys/users.ResolveName(\"$NS\")" -remote "$REMOTE" 2>&1 || true)"
if ! printf '%s' "$owner" | grep -q "$addr"; then
  echo "namespace '$NS' is not registered to $addr on $CHAIN_ID." >&2
  echo "Register the name first (it must belong to the deployer), or deploy from the address that owns it." >&2
  exit 3
fi
echo "namespace: $NS is registered to this address"

[ "$mode" = "--check" ] && { echo "check ok; nothing was sent"; exit 0; }

# Build the package with the namespace in its module path. Only the production
# files go up; the tests and filetests stay local.
pkgdir="$work/errfp"
go run ./cmd/gen-gno -root . -out "$pkgdir" -ns "$NS" >/dev/null
rm -f "$pkgdir"/*_test.gno "$pkgdir"/*_filetest.gno
echo "deploying: $(ls "$pkgdir" | tr '\n' ' ')($(cat "$pkgdir"/*.gno | wc -c) bytes of source)"

sim="test"
[ "$mode" = "--simulate" ] && sim="only"
printf '%s\n' "$pass" |
  "$GNOKEY" maketx addpkg -insecure-password-stdin -home "$work/keys" \
    -pkgpath "gno.land/p/$NS/errfp/v0" -pkgdir "$pkgdir" \
    -gas-fee "$GAS_FEE" -gas-wanted "$GAS_WANTED" \
    -chainid "$CHAIN_ID" -remote "$REMOTE" -broadcast -simulate "$sim" deployer
