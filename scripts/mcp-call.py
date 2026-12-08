#!/usr/bin/env python3
"""Call one tool on a `cairnlight mcp` server over stdio and print its structured result as JSON.

    mcp-call.py <tool> '<json arguments>' -- <command that starts the server...>

A small client for scripts and tests; an agent uses its own MCP client instead.
Stdlib only. Exit 0 on a result, 1 if the tool reported an error, 2 on protocol trouble.
"""
import json, subprocess, sys

def main():
    if "--" not in sys.argv or len(sys.argv) < 5:
        sys.exit(__doc__)
    split = sys.argv.index("--")
    tool, args, cmd = sys.argv[1], json.loads(sys.argv[2]), sys.argv[split + 1:]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)

    def send(msg):
        p.stdin.write(json.dumps(msg) + "\n")
        p.stdin.flush()

    def recv(want_id):
        for line in p.stdout:
            line = line.strip()
            if not line:
                continue
            msg = json.loads(line)
            if msg.get("id") == want_id:
                return msg
        sys.exit("server closed before answering")

    send({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
        "protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "mcp-call", "version": "0"}}})
    if "error" in recv(1):
        sys.exit(2)
    send({"jsonrpc": "2.0", "method": "notifications/initialized"})
    send({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": tool, "arguments": args}})
    reply = recv(2)
    p.stdin.close()
    p.wait(timeout=10)
    if "error" in reply:
        print(json.dumps(reply["error"]), file=sys.stderr)
        sys.exit(2)
    res = reply["result"]
    if res.get("isError"):
        print(" ".join(c.get("text", "") for c in res.get("content", [])), file=sys.stderr)
        sys.exit(1)
    print(json.dumps(res.get("structuredContent", res), indent=2))

main()
