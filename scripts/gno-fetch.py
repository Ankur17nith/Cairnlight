#!/usr/bin/env python3
"""Fill the Gno dependency cache from the onyx-1 test network.

`gno mod download` in v1.8.0 skips test-only dependencies, and `gno test` then
fetches them on demand from its built-in default remote, which is the mainnet
RPC. This project is testnet only, so the dependencies are read here instead,
straight from a testnet node, and written where gno looks for them.

    python3 -I scripts/gno-fetch.py gno/deps.txt .tools/gnohome

Each line of the list is a package path. Only the standard library is used.
"""
import base64
import json
import os
import sys
import urllib.request

REMOTE = os.environ.get("REMOTE", "https://rpc.onyx.testnets.gno.land:443")


def query(path, data):
    body = json.dumps({
        "jsonrpc": "2.0", "id": 1, "method": "abci_query",
        "params": {"path": path, "data": base64.b64encode(data.encode()).decode()},
    }).encode()
    req = urllib.request.Request(REMOTE, body, {"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        res = json.load(r)["result"]["response"]
    base = res.get("ResponseBase", res)
    if base.get("Error"):
        raise SystemExit(f"{path} {data}: {base['Error']}")
    return base_data(base)


def base_data(base):
    raw = base.get("Data")
    return base64.b64decode(raw) if raw else b""


def fetch(pkg, home):
    dest = os.path.join(home, "pkg", "mod", *pkg.split("/"))
    if os.path.isfile(os.path.join(dest, "gnomod.toml")):
        return "cached"
    names = [n for n in query("vm/qfile", pkg).decode().splitlines() if n and not n.endswith("/")]
    if not names:
        raise SystemExit(f"{pkg}: the node returned no files")
    os.makedirs(dest, exist_ok=True)
    for name in names:
        with open(os.path.join(dest, name), "wb") as f:
            f.write(query("vm/qfile", f"{pkg}/{name}"))
    return f"fetched {len(names)} files"


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    deps, home = sys.argv[1], sys.argv[2]
    for line in open(deps):
        pkg = line.split("#")[0].strip()
        if pkg:
            print(f"{pkg}: {fetch(pkg, home)}")


if __name__ == "__main__":
    main()
