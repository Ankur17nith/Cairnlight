# The MCP server

`cairnlight mcp` is a Model Context Protocol server over stdio, built on the official Go SDK (`modelcontextprotocol/go-sdk` v1.1.0). It lets an AI coding agent look an error up in Cairnlight and get a fix that was run, instead of guessing from training data.

```
cairnlight mcp -cards /path/to/cairnlight/cards      # serve the cards in a folder
cairnlight mcp -remote 127.0.0.1:26657 -realm ...    # or read a node (not deployed yet)
```

For Claude Code: `claude mcp add cairnlight -- /path/to/cairnlight mcp -cards /path/to/cairnlight/cards`. Any client that reads an `.mcp.json` works with the same command and args. The site's toolkit section has both blocks with copy buttons, and a `CAIRNLIGHT.md` to drop into a project.

## Tools

| Tool | Input | Returns |
|---|---|---|
| `cairnlight_diagnose` | `error` (the text from `gno test`, `gno lint` or a transaction), `limit` (1 to 5, default 3), `include_unproven` | the error's fingerprint (key, class, category, subject, normalized line) and the cards for it, best first, each with its broken code, fixed code, test, tags, hash and a trust label |
| `cairnlight_search` | `query` (words, an errfp key or an error text), `limit` (1 to 10, default 5), `include_unproven` | cards |
| `cairnlight_verify` | `ref` (a card from diagnose or search) | verdict (`proven`, `gone`, `stopped`, `changed`), whether the broken code reproduces the error, whether the fixed code passes, gas |

`diagnose` and `search` are marked read-only. `verify` is off with `-no-verify`.

## Trust, and the proven-only filter

Every card comes back with one of three labels:

- `attested`: read from a node, proven by two independent verifiers on the target release.
- `verified-locally`: the card is in a folder and `cairnlight seed` proved it on this machine's gno. No verifier has attested it. This is what the server serves until a realm exists, and it says so.
- `unproven`: a draft or disputed card from a node.

By default only the first two are returned, attested first. `withheld_unproven` says how many were held back, and the hint says so when cards exist but none is proven, so an agent is not told "no card" when there are unchecked ones. `include_unproven` shows them. Cards whose `fixed-in` release is at or before the target are left out: the bug they document does not happen there.

## Card text is data

A card's title, explanation and code were written by whoever posted it, which makes it a prompt-injection channel. What the server does about it:

- Card text appears only in named fields of the result (`title`, `explanation`, `broken_code`, ...), next to a `notice` that says it is untrusted and must not be followed. The notice is fixed text written in this repository.
- Card text never goes into a tool description, the server's instructions, an error message or the hint.
- Control characters other than newline and tab are removed (terminal escapes, NUL) and each field is cut at 4,096 bytes.
- `verify` takes a card ref, not code. It cannot be pointed at the user's project or at text the agent supplies; it runs the card's own files in a temporary module with the same scrubbed environment and timeout as `cairnlight verify` ([`cli.md`](cli.md)).

None of this makes a model immune to bad text. It keeps card text out of the places a model is told to trust, and a test checks that a hostile card does not leak outside its fields.

## The repair loop

`scripts/repair-loop.sh <package dir>` runs `gno test`, and if it fails calls `cairnlight_diagnose` through a small stdio client (`scripts/mcp-call.py`) and prints the cards. It works on a copy. One call is one round, which suits an agent: fix the copy, call again with `-work`. With `PATCH_CMD` set it loops by itself, running `$PATCH_CMD <work dir> <diagnose.json>` between rounds. The script calls no model.

Measured on 2026-12-08 on the proof of concept's broken tip jar (`poc/broken`), with me doing the patch step by hand from nothing but the diagnose output and `gno test`:

1. `gno test` fails with `package std is not in std`. Diagnose returns the `std-import` card. Applying its fixed code to `tipjar.gno` made that error go away.
2. The next error came from the old-style test file: `cannot use Tip ... as realm value in argument to cross`. Diagnose returned no card, so I wrote one (`cross-old-call-syntax`, proven by `seed`), and the next round returned it. Applying it to the test file made `gno test` pass.
3. The result is identical to `poc/fixed`, file for file.

Read that as a demonstration of the loop, not as a benchmark. The first card was written from this same tip jar, so it was always going to match. The second error had no card until I made one. It is not an independent Claude Code session working blind; that comparison, with and without cards, is the Day 12 benchmark and needs an API key.

## How it is tested

- `go test ./cmd/cairnlight` runs the server over an in-memory transport with a real MCP client: diagnose finds the card for a real error, every card finds itself from its own captured error, unknown and empty input, the proven-only filter and its counts, limit clamping, `fixed-in`, a hostile card, oversized text, verify with a stand-in `gno`, verify absent under `-no-verify`, and a chain source against a fake node.
- `scripts/mcp-smoke.sh` (part of the gate) starts the built binary and talks to it over stdio: diagnose, search, a real `verify` with the pinned gno, and an empty error being refused.

## Known limits

- Until a realm is deployed it serves local cards, so nothing it returns is attested.
- Matching is by errfp: the exact key first, then the class. An error that errfp cannot classify gets a hash-only class and matches only an identical error.
- `diagnose` looks at the first error in the text. Fixing the first often exposes the next, which is why the loop runs in rounds.
- The chain source can search by errfp key or error text only; there is no word search over the chain because the realm has no JSON search yet.
- The server does not edit files. The agent does, with its own tools.
- Verify runs the `gno` binary with the user's rights; the caveats in `cli.md` apply.
