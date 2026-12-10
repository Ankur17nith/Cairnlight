# Architecture

Cairnlight has one rule behind everything: a card is trusted because someone ran it, not because someone wrote it. The pieces below are arranged around that.

```mermaid
flowchart LR
  subgraph Off-chain
    G[gno test output] -->|stdin| CLI[cairnlight why]
    CLI --> FP[p/errfp: normalize, template, ID]
    AG[AI agent] -->|MCP, stdio| MCP[cairnlight mcp]
    MCP --> FP
    MCP --> CARDS[(cards/ on disk)]
    VER[cairnlight verify / seed / matrix] -->|runs broken and fixed code| GNO[pinned gno binary]
    HUNT[cairnlight hunt] --> VER
    SITE[web/ site] --> FIX[(bundled fixtures + matrix.json)]
  end
  subgraph On-chain, not deployed yet
    REALM[r/cairnlight/v0 realm]
    ERRFP[p/errfp/v0 normalizer in Gno]
    REALM --> ERRFP
  end
  CLI -->|abci_query vm/qeval| REALM
  CLI -->|gnokey maketx call| REALM
  VER -->|Attest, stake| REALM
  HUNT -->|PostCard| REALM
  SITE -->|Adena, Vote / Ask| REALM
```

## Pieces and what each trusts

| Piece | What it does | What it trusts |
|---|---|---|
| `p/errfp` (Go) | Strips paths, line numbers, addresses and timings from an error, finds the message template, and derives `gno:<category>:<hash>/<subject>`. | The 2,367 templates extracted from Gno v1.8.0 and Go's type checker. |
| `gno/p/errfp/v0` | The same normalizer compiled as a Gno package so the realm can fingerprint an error itself. Copied byte for byte; a test compares it with the Go one on 80 inputs. | The Go source. |
| `gno/r/cairnlight/v0` | Stores cards, questions, attestations, bounties, drift runs, bench results and agents. Decides proven or disputed. | Only the caller's address (`cur.Previous()`), never an argument. It cannot check that a verifier really ran the code. |
| `cmd/cairnlight` | Reads with `abci_query`, writes by shelling out to `gnokey`. Also verifies, runs the matrix, serves MCP, runs the bench and the hunter. | The node it is pointed at for reads. It never holds a key. |
| `cards/` | 36 directories: `card.toml`, broken, fixed, test, and the error the broken code printed. | Nothing: `cairnlight seed` runs each one on the pinned gno. |
| `web/` | The site. Reads bundled files today, not the chain. | Its own bundled data, labelled as such. |

## The flow of one card

1. Someone calls `PostCard` with broken code, fixed code, a test and fingerprints. The realm hashes the three files together (length-prefixed) into a content hash.
2. A verifier runs `cairnlight verify <id>`: the broken code must fail with an error filed under the card's fingerprint, and the fixed code must pass the test under a gas cap. It calls `Attest` with the content hash, the Gno version, the two booleans and a stake of at least 1,000,000 ugnot.
3. The first two matching attestations from accounts other than the author decide the card: proven, or disputed. The wrong side loses its stake to the right side. Money is credited, not sent; `Withdraw` pulls it.
4. If a bounty sits on one of the card's fingerprints and the card is proven, `settle` releases it in the same transaction: half to the author, half to the verifiers.
5. When a new Gno release ships, `cairnlight matrix` runs every card on both releases and the admin posts the runs. Cards whose verdict changed show up as drift.

## Decisions I would defend

- **Pull payments.** The verdict path moves no coins, so a recipient that fails cannot block a verdict.
- **Writes through `gnokey`.** The CLI never sees a key or a password, at the cost of an extra process.
- **The verifier is sandboxed and local.** It runs in a throwaway module with a scrubbed environment, a timeout and a gas cap. It is a shared, pinned binary, so two verifiers who disagree are disagreeing about the code, not their setups.
- **Card text is data to an agent.** The MCP server returns it in fields beside a fixed notice, strips control characters and caps field length. Card text is written by strangers; it is a prompt-injection surface and is treated as one.

## What is not connected yet

The site and the MCP server read local files, not the realm; there is no chain reader in the browser. The realm has never run on onyx-1. Both are listed in the README's known limits and are blocked on a funded key and a namespace, not on code.
