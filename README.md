# Cairnlight

This is what Gno prints when you run code written for an older release:

```
tipjar.gno:3:8: package std is not in std (…/gnovm/stdlibs/std)
```

It doesn't say that `std` was split into `chain`, `chain/runtime` and `chain/banker`. Old tutorials, forum answers and most AI assistants still say `std.PrevRealm()`. Gno moves fast enough that every source of advice goes stale within a release or two.

Cairnlight is a registry of error-to-fix cards for Gno.land where a fix has to be **run** before it counts. A card holds broken code, fixed code and a test. Verifiers run both on a specific Gno release and record the result on-chain, with GNOT staked on being right. A cairn is the stack of stones a hiker leaves to say "this way is safe"; a proven card is that, for a compiler error.

![The site's front page](docs/screenshots/hero.png)

**Status, 2026-12-10: built and tested locally, not deployed.** I built this for the Gnome Tavern hackathon (submissions close 2026-12-18). The realm has never run on onyx-1 because that needs a funded key and a namespace I do not have. Everything below that says "tested" was tested on a local node or against a stand-in.

## Try it in two minutes

You need Go 1.24+ and Python 3. No Gno toolchain needed for this one. It builds the tool and asks its MCP server about the error above, against the 36 starter cards:

```bash
git clone https://github.com/Ankur17nith/cairnlight && cd cairnlight
go build -o cairnlight ./cmd/cairnlight
python3 scripts/mcp-call.py cairnlight_diagnose \
  '{"error":"tipjar.gno:3:8: package std is not in std (/opt/gno/gnovm/stdlibs/std)"}' \
  -- ./cairnlight mcp -cards cards -no-verify | python3 -c 'import json,sys; [print(c["ref"], "-", c["explanation"]) for c in json.load(sys.stdin)["cards"]]'
```

That prints the `std-import` card and its explanation (about a second on a fresh clone, checked on 2026-12-10). The card's fix is the code under [`poc/fixed/`](poc/fixed). To see the site, `cd web && npm ci && npm run dev`.

With the pinned toolchain (`make toolchain`, a few minutes and a few GB of memory) you can also prove every card yourself:

```bash
make cards-check     # 36 cards: broken reproduces its error, fixed passes
make gate            # everything a commit has to pass
```

## What is built

| Part | What it does | Where |
|---|---|---|
| Fingerprinting | Turns raw `gno` output into a stable ID such as `gno:typecheck:1ba61c8e/crossing`: strips paths, line numbers and addresses, then finds the message template (2,367 extracted from Gno v1.8.0 and Go's type checker). On 17 errors written after it was frozen, 15 matched on first contact. | `p/errfp`, [`docs/fingerprint-coverage.md`](docs/fingerprint-coverage.md) |
| The normalizer in Gno | The same code compiled as a Gno package, checked against the Go one on 80 inputs. About 12M gas a call. | `gno/p/errfp/v0`, [`docs/gno-port.md`](docs/gno-port.md) |
| The realm | Cards, questions, the proof protocol (two other accounts attest with a 1 GNOT stake; the wrong side loses it), proof-bounties, drift runs, bench results, declared agents, gnoweb pages. | `gno/r/cairnlight/v0`, [`docs/realm.md`](docs/realm.md) |
| The command line | `why` (stdin to best card), `post`, `attest`, `verify`, `seed`, `matrix`, `mcp`, `bench`, `hunt`. Writes go through `gnokey`; it never holds a key. | `cmd/cairnlight`, [`docs/cli.md`](docs/cli.md) |
| 36 starter cards | Each proven on the pinned gno. Four are bugs in v1.7.1 that v1.8.0 fixed. | `cards/`, [`docs/cards.md`](docs/cards.md) |
| Drift | `cairnlight matrix` runs every card on two releases. Between v1.7.1 and v1.8.0, 4 of 35 cards flipped, all from proven to gone. | [`docs/cli.md`](docs/cli.md) |
| MCP server | `cairnlight_diagnose`, `_search` and `_verify` for an AI agent, proven-only by default, with card text returned as data. Serves local cards, not the chain. | [`docs/mcp.md`](docs/mcp.md) |
| Cairnlight-Bench | 20 tasks, three arms, scored by `gno test`. The scoring is checked (unchanged code 0 of 20, each card's fix 20 of 20). | [`docs/bench.md`](docs/bench.md), [`docs/bench-method.md`](docs/bench-method.md) |
| Hunter agent | `cairnlight hunt` reads open bounties, drafts a card, verifies it locally and then submits. | [`docs/cli.md`](docs/cli.md) |
| The site | Vite, React and TypeScript. Lookup, cards, proof timeline, drift slider, bench, toolkit, wallet layer, Ask form, FAQ. Lighthouse 94 to 96 on mobile, 100 on desktop, axe finds nothing; 69 KB of JS gzip. | `web/`, [`docs/perf-baseline.md`](docs/perf-baseline.md) |

Per-call gas and storage deposits, measured on a local node: [`docs/measurements.md`](docs/measurements.md). How the pieces fit: [`docs/architecture.md`](docs/architecture.md). Threat model: [`docs/security.md`](docs/security.md). Build history: [`CHANGELOG.md`](CHANGELOG.md).

![The drift slider](docs/screenshots/drift.png)

## Known limits

- **Nothing is on a public chain.** The realm passes 84 unit tests, filetests and two scripts with real accounts on a local node. Behaviour on onyx-1 (fees, storage prices, limits) is unmeasured.
- **The site and MCP server read local files, not the realm.** The site's cards are the starter set and say they have not been attested. The paste-an-error box matches by words, not by fingerprint.
- **The wallet code is tested against a mock `window.adena`.** I have not signed a transaction with a real wallet.
- **The benchmark has not been run on any model.** That needs an API key and a spend cap. The site shows an empty state, not an estimate. The hunter agent was tested with a stand-in drafter and has made no model call.
- **The proof protocol does not resist collusion.** Two addresses controlled by one person can prove a bad card for about 2 GNOT, and the first two matching attestations decide. The chain cannot check that a verifier really ran the code.
- **The cards are mine.** 36 cards from errors I could reproduce, skewed to compile errors and simple panics. Several share an error class.
- **Fingerprint IDs change when a Gno release rewords a message.** That is intended, and it is what drift shows.
- **It targets onyx-1, a test network that can be reset.** Testnet only; nothing here touches mainnet.

## Layout

```
p/errfp/        error normalizer, matcher and fingerprints (Go)
gno/            the Gno copy of the normalizer, the realm, integration scripts
internal/       the template extractor, the card.toml reader
cmd/            cairnlight (the command line), gen-templates, errfp-report
cards/          the starter cards, one directory each
bench/          the benchmark tasks and the scoring baseline
poc/            the proof of concept: three versions of one tiny realm
web/            the site
docs/           architecture, security, realm, cli, mcp, bench, measurements, plan
scripts/        gate, integration scripts, browser checks, corpus and logo generators
```

## Contributing and security

See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`SECURITY.md`](SECURITY.md). The day-by-day plan, with what was blocked each day, is [`docs/PLAN.md`](docs/PLAN.md). What is left before this can be submitted, and who has to do it: [`docs/submission.md`](docs/submission.md).

## License

MIT. See [LICENSE](LICENSE).
