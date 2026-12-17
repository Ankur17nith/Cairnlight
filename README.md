<div align="center">

# Cairnlight

**A registry of Gno error-to-fix cards where a fix has to be run before it counts.**

[![CI](https://github.com/Ankur17nith/Cairnlight/actions/workflows/ci.yml/badge.svg)](https://github.com/Ankur17nith/Cairnlight/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Ankur17nith/Cairnlight/actions/workflows/codeql.yml/badge.svg)](https://github.com/Ankur17nith/Cairnlight/actions/workflows/codeql.yml)
[![Secret scan](https://github.com/Ankur17nith/Cairnlight/actions/workflows/gitleaks.yml/badge.svg)](https://github.com/Ankur17nith/Cairnlight/actions/workflows/gitleaks.yml)
![License MIT](https://img.shields.io/badge/license-MIT-blue)
![Go 1.25](https://img.shields.io/badge/go-1.25-00ADD8)
![Gno v1.8.0](https://img.shields.io/badge/gno-v1.8.0-5a4fcf)
![Status](https://img.shields.io/badge/status-pre--alpha%2C%20testnet%20only-orange)

</div>

![The site's front page](docs/screenshots/hero.png)

**Demo video (2:37):** https://youtu.be/GJI1iYV8spo · **Site:** https://ankur17nith.github.io/Cairnlight/ · **Realm on onyx-1:** [gno.land/r/nym-cairnlight001/cairnlight/v0](https://onyx.testnets.gno.land/r/nym-cairnlight001/cairnlight/v0)

## Contents

- [Cairnlight in 60 seconds](#cairnlight-in-60-seconds)
- [Try it in two minutes](#try-it-in-two-minutes)
- [What works, and what does not](#what-works-and-what-does-not)
- [How it works](#how-it-works)
- [Architecture](#architecture)
- [Tech used](#tech-used)
- [Trust model](#trust-model)
- [Evidence in numbers](#evidence-in-numbers)
- [Run the benchmark without Anthropic](#run-the-benchmark-without-anthropic)
- [Known limits](#known-limits)
- [Repository](#repository)
- [Development](#development)
- [Contributing, security, license](#contributing-security-license)

## Cairnlight in 60 seconds

Running code written for an older Gno release gives you this:

```
tipjar.gno:3:8: package std is not in std (…/gnovm/stdlibs/std)
```

It does not say that `std` was split into `chain`, `chain/runtime` and `chain/banker`. Old tutorials, forum answers and most AI assistants still say `std.PrevRealm()`. Gno moves fast enough that advice goes stale within a release or two.

| | |
|---|---|
| **Problem** | Advice about Gno errors goes stale between releases, and nothing marks which fix still works. |
| **What it does** | Stores error-to-fix cards. A card is broken code, fixed code and a test. Verifiers run both on a named Gno release and record the result on-chain, with GNOT staked on being right. |
| **Who uses it** | Developers who hit an error and want a fix that was run; AI coding agents that call it over MCP; people who run verifiers or post bounties for cards they need. |
| **Name** | A cairn is the stack of stones a hiker leaves to say "this way is safe". A proven card is that, for a compiler error. |
| **Security** | Pull payments only, entry points that cannot panic across a crossing call, card text always handled as data. See [Trust model](#trust-model) and [`docs/security.md`](docs/security.md). |
| **Where it runs** | The site is live at [ankur17nith.github.io/Cairnlight](https://ankur17nith.github.io/Cairnlight/) (static, reads local cards). The realm is **deployed on the onyx-1 test network** at `gno.land/r/nym-cairnlight001/cairnlight/v0` (deployed 2026-12-17; 33 of the 36 starter cards posted, all drafts because no two verifiers have attested them). Testnet only. |
| **Trade-off** | Two accounts agreeing is not proof of honesty. The protocol does not resist one person running both accounts (see [Known limits](#known-limits)). |
| **What is proven** | 36 cards each reproduce their error and pass when fixed, on Gno v1.8.0. The realm passes its tests. The benchmark's scoring is checked without a model. |
| **What is not done** | The benchmark has one weak result (below), no attested (proven) card on the chain, and no wallet test beyond one connect and one question. |

I built this for the Gnome Tavern hackathon on Gno.land and submitted it on 2026-12-17. The demo video is at https://youtu.be/GJI1iYV8spo; its script and the files that build it are in [`video/`](video/).

## Try it in two minutes

You need Go 1.25+ (use the latest patch release; CI builds with 1.26) and Python 3. No Gno toolchain is needed for this. It builds the tool and asks its MCP server about the error above, against the 36 starter cards:

```bash
git clone https://github.com/Ankur17nith/Cairnlight && cd Cairnlight
go build -o cairnlight ./cmd/cairnlight
python3 scripts/mcp-call.py cairnlight_diagnose \
  '{"error":"tipjar.gno:3:8: package std is not in std (/opt/gno/gnovm/stdlibs/std)"}' \
  -- ./cairnlight mcp -cards cards -no-verify
```

The output is the `std-import` card with its explanation (about a second on a fresh clone, checked 2026-12-10). The fix is the code under [`poc/fixed/`](poc/fixed).

To see the site, open the live one above, or run it:

```bash
cd web && npm ci && npm run dev
```

With the pinned toolchain (`make toolchain`: a few minutes and a few GB of memory) you can prove every card yourself:

```bash
make cards-check     # 36 cards: broken reproduces its error, fixed passes
make gate            # everything a commit has to pass
```

| Drift between two releases | Cards and what each is worth |
|---|---|
| ![The drift slider](docs/screenshots/drift.png) | Between Gno v1.7.1 and v1.8.0, 4 of 35 cards flipped from proven to gone. |

## What works, and what does not

| Part | Status | Where |
|---|---|---|
| Error fingerprinting (Go) | Works. 2,367 message templates extracted from Gno v1.8.0 and Go's type checker. | `p/errfp`, [`docs/fingerprint-coverage.md`](docs/fingerprint-coverage.md) |
| The normalizer inside the Gno VM | Works. Checked against the Go version on 80 inputs. | `gno/p/errfp/v0`, [`docs/gno-port.md`](docs/gno-port.md) |
| The realm | Works on a local node: cards, questions, proof protocol, bounties, drift runs, bench results, declared agents, gnoweb pages. | `gno/r/cairnlight/v0`, [`docs/realm.md`](docs/realm.md) |
| Command line | Works: `why`, `post`, `attest`, `verify`, `seed`, `matrix`, `mcp`, `bench`, `hunt`. Writes go through `gnokey`; it never holds a key. | `cmd/cairnlight`, [`docs/cli.md`](docs/cli.md) |
| 36 starter cards | Works. Each proven on the pinned Gno. Four are v1.7.1 bugs fixed in v1.8.0. | `cards/`, [`docs/cards.md`](docs/cards.md) |
| MCP server | Works. `cairnlight_diagnose`, `_search`, `_verify`; proven-only by default. Serves local cards, not the chain. | [`docs/mcp.md`](docs/mcp.md) |
| Cairnlight-Bench | Harness works, scoring checked. One model run on 2026-12-17: 19 of 20 without and with cards, no difference shown. | [`docs/bench.md`](docs/bench.md), [`docs/bench-method.md`](docs/bench-method.md) |
| Hunter agent | Works against a stand-in drafter. No model call has been made. | [`docs/cli.md`](docs/cli.md) |
| The site | Works. Wallet layer tested against a mock, and on 2026-12-17 with a real Adena wallet: connect and one `Ask` on onyx-1. | `web/`, [`docs/perf-baseline.md`](docs/perf-baseline.md) |
| Deployment on onyx-1 | Done 2026-12-17: `gno.land/p/nym-cairnlight001/errfp/v0` and the realm. 33 of the 36 starter cards are posted, all drafts. | [`docs/deploy-onyx.md`](docs/deploy-onyx.md) |
| Site and MCP reading the realm | **Not done.** They read local files. | [`docs/STATUS.md`](docs/STATUS.md) |
| Outside review of the realm | **Not done.** | |
| Mainnet | **Not planned.** Testnet only. | |

What is left and who has to do it: [`docs/STATUS.md`](docs/STATUS.md) and [`docs/submission.md`](docs/submission.md).

## How it works

1. **Fingerprint.** `p/errfp` strips paths, line numbers and addresses from raw `gno` output, finds the message template and produces a stable ID such as `gno:typecheck:1ba61c8e/crossing`.
2. **Post.** Someone posts a card under that ID: broken code, fixed code and a test, with the Gno release it targets.
3. **Prove.** Two accounts other than the author run the card and attest with a 1 GNOT stake each. If both say it holds, the card is proven. If they disagree, the majority takes the loser's stake.
4. **Pay.** A bounty on a fingerprint is released to the author of the first proven card. Payouts are credited and pulled with `Withdraw`; nothing is pushed.
5. **Drift.** `cairnlight matrix` runs every card on two releases. A card that stops reproducing is shown as gone, not silently kept.
6. **Use.** `cairnlight why` takes an error on stdin and prints the best card. The MCP server gives the same lookup to an AI agent, proven cards only by default.

## Architecture

```
 raw gno error ─▶ p/errfp (fingerprint) ─▶ card lookup ─▶ fix
                                              ▲
 cards/ ─▶ cairnlight verify ─▶ gno test      │
              │                                │
              └─▶ gnokey ─▶ realm (cards, attestations, bounties, drift) ─▶ gnoweb
                                              │
 AI agent ─▶ cairnlight mcp (local cards) ────┘     site (web/) reads the same cards
```

The full walkthrough, with the storage layout and the call order of a settlement, is in [`docs/architecture.md`](docs/architecture.md).

## Tech used

| Layer | Choice |
|---|---|
| Realm and normalizer | Gno v1.8.0 (pinned in `.tools/`), tested also on v1.7.1 |
| CLI, MCP server, bench | Go 1.25, one dependency (the MCP Go SDK v1.9.1) |
| Site | Vite, React 18, TypeScript, vitest |
| Browser checks | Playwright scripts in `scripts/web-*-check.cjs`, axe-core 4.14.1 |
| CI | GitHub Actions: build and test, CodeQL, gitleaks, dependabot |
| Licenses of everything above | [`NOTICE.md`](NOTICE.md) |

## Trust model

- **What the chain checks.** Who called, how much was staked, that an address cannot attest its own card, that each address attests once, and rate limits. Gas and storage deposits are the brake on spam.
- **What the chain cannot check.** That a verifier really ran the code. It stores their statement.
- **Money.** Every credit is withdrawn by its owner. A test checks that no call creates or loses money.
- **Card text.** Cards are untrusted input. The realm escapes them in its pages; the MCP server returns them as data with a length cap; the site renders them as text.
- **Keys.** The CLI holds none. Writes shell out to `gnokey`. The deploy key is read only from `CAIRNLIGHT_DEPLOY_MNEMONIC`, never from a file in the repository.
- **Not covered.** Collusion. See below.

Threat model, with each item and the test that covers it: [`docs/security.md`](docs/security.md).

## Evidence in numbers

All numbers measured on 2026-12-10 unless a document says otherwise.

| What | Result |
|---|---|
| Go tests | 135, all pass |
| Realm tests | 84 unit tests, 9 filetests, 2 scripts with real accounts on a local node |
| Site tests | 127 in 15 files (vitest), plus browser checks for the hero, boot, toolkit, feed, bench, verifiers, drift, wallet and Ask form |
| Starter cards | 36 proven on v1.8.0; v1.7.1 vs v1.8.0 matrix: 35 cards, 4 flipped to gone |
| Benchmark scoring | Unchanged code 0 of 20; each card's own fix 20 of 20 |
| Fingerprint coverage | 39 of 41 on errors used to tune it; 15 of 17 on errors written after it was frozen |
| Site | Lighthouse mobile 94 to 96, desktop 100; layout shift 0.017 or less; 68,956 bytes of JS gzip against a 150 KB budget; axe clean in 4 configurations |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Secret scan | No matches over the full git history (checked 2026-12-10) |

Which test backs which claim:

| Claim | Test |
|---|---|
| Two matching attestations prove a card | `TestTwoVerifiersProveACard` |
| The majority takes the loser's stake | `TestMajorityTakesTheLosersStake` |
| An address cannot prove its own card | `TestOneAddressCannotProveItsOwnCard` |
| No call creates or loses money | `TestNothingIsCreatedOrLost`, `TestBountiesNeverCreateOrLoseMoney` |
| Balance is zeroed before it is sent | `TestWithdrawZeroesBeforeSending` |
| A bounty releases once | `TestBountyReleasesOnce` |
| A top-up does not extend a bounty's expiry | `TestBountyTopUpDoesNotExtendExpiry` |
| Rate limits hold | `TestRateLimits` |
| Hostile card text cannot break out of a page | `TestHostileTextCannotBreakOutOfTheCardPage`, `TestFenceIsLongerThanAnyBacktickRun` |
| Readers cannot change stored cards | `TestGetCardReturnsACopy` |
| Agent counters follow settlement | `TestAgentRecordFollowsSettlement` |
| Many cards, bounties and agents stay bounded | `TestStressManyCardsBountiesAndAgents` |
| The MCP server finds a card for every starter card's own error | `TestDiagnoseEveryCardFindsItself` |
| Card text from MCP stays data | `TestHostileCardTextStaysData` |
| A verify child process sees no secrets | `TestChildSeesNoSecretsAndLeavesNoFiles` |

Gas and storage deposit per call, measured on a local node (not onyx-1):

| Call | Gas | Storage deposit |
|---|---|---|
| `PostCard` (tiny card) | 12.5M | 0.97 GNOT |
| `Attest` (first) | 11.8M | 0.74 GNOT |
| `Attest` (second, settles) | 17.7M | 2.07 GNOT |
| `FundBounty` (top-up) | 10.7M | 0.50 GNOT |
| `RegisterAgent` | 5.9M | 0.21 GNOT |
| `Withdraw` | 7.55M | 0.001 GNOT |

Details and caveats: [`docs/measurements.md`](docs/measurements.md).

## Run the benchmark without Anthropic

The benchmark and the hunter agent speak two protocols: the Anthropic Messages API (default) and any OpenAI-compatible chat-completions server. A key is not needed for a local server.

Free and local, with Ollama:

```bash
ollama pull qwen2.5-coder:7b
./cairnlight bench run -run -api openai -api-base http://localhost:11434/v1 -model qwen2.5-coder:7b
```

A hosted OpenAI-compatible provider with a free tier:

```bash
export LLM_API_KEY=...        # your key; never commit it
./cairnlight bench run -run -api openai -api-base https://api.groq.com/openai/v1 -model <model>
```

Without `-run` the command only prints a plan and spends nothing. Small models often do not call tools reliably, which scores as a failure, so treat a first result as a smoke test. Method, arms and scoring: [`docs/bench.md`](docs/bench.md).

## Known limits

- **The realm is on onyx-1 but nearly empty.** It was deployed on 2026-12-17 and holds 33 draft cards. Nobody has attested any of them, so nothing has been proven on the chain yet. Gas figures from onyx-1 are simulations of the deploy, not of the card, proof and bounty calls; those are still local-node numbers.
- **The site and MCP server read local files, not the realm.** The site's cards say they have not been attested. The paste-an-error box matches by words, not by fingerprint.
- **The wallet has been tried once with a real wallet.** On 2026-12-17 a new Adena wallet connected to the live site and sent one `Ask` that reached onyx-1 (the realm then showed 1 question). Voting, other wallets and failure cases are tested only against a mock `window.adena`.
- **The benchmark has one model run and it shows no benefit from the cards.** `openai/gpt-oss-120b` on Groq's free tier, 2026-12-17: 19 of 20 with no tools and 19 of 20 with the card tool (arm `cards-heldout`) on `openai/gpt-oss-120b`, one sample per task, 2026-12-17. The same task failed in both, and the model called the tool in only 2 of 20 tasks, so this run shows no effect of the cards. The model already knows most of these errors, so the tasks are too easy for it (a ceiling effect); a weaker model or harder tasks may differ. I did not run the `cards` arm, only `without` and `cards-heldout`, and used one model and one sample.
- **The proof protocol does not resist collusion.** Two addresses controlled by one person can prove a bad card for about 2 GNOT, and the first two matching attestations decide. The chain cannot check that a verifier really ran the code.
- **The cards are mine.** 36 cards from errors I could reproduce, skewed to compile errors and simple panics. Several share an error class.
- **A fingerprint that contains a comma cannot be posted.** `PostCard` takes fingerprints as a comma-separated list, so three cards, `init-with-arguments` (fingerprint `gno:preprocess:cc41a264/init.1<VPBlock(<n>,<n>)>`) `shadowed-const-crash` (its panic text contains "nil, not") and `unexported-field` ("size, but does have"), were rejected on onyx-1 on 2026-12-17 and are not on the chain. I found this by posting the starter cards; no local test had a fingerprint with a comma. The fix is a different list separator or escaping, which needs a new realm version, so it is not in the deployed realm.
- **Fingerprint IDs change when a Gno release rewords a message.** That is intended, and it is what drift shows.
- **No outside audit.** The realm has had my review and tests only.
- **It targets onyx-1, a test network that can be reset.**

## Repository

```
p/errfp/        error normalizer, matcher and fingerprints (Go)
gno/            the Gno copy of the normalizer, the realm, integration scripts
internal/       the template extractor, the card.toml reader
cmd/            cairnlight (the command line), gen-templates, errfp-report
cards/          the starter cards, one directory each
bench/          the benchmark tasks and the scoring baseline
poc/            the proof of concept: three versions of one tiny realm
web/            the site
docs/           architecture, security, realm, cli, mcp, bench, measurements, status
scripts/        gate, integration scripts, browser checks, corpus and logo generators
.github/        CI, CodeQL, secret scan, dependabot, issue and PR templates
```

The documentation index is [`docs/README.md`](docs/README.md).

## Development

```bash
make toolchain   # pin and build Gno v1.8.0 into .tools/
make gate        # gofmt, vet, Go tests, realm tests, card proofs, site tests and build, link check
make help        # every target
```

`make gate` takes several minutes and a few GB of memory. Copy `.env.example` if you need any of the `CAIRNLIGHT_*` variables; it holds no secrets.

## Contributing, security, license

- Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md). Conduct: [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Reporting a vulnerability: [`SECURITY.md`](SECURITY.md).
- Release notes: [`CHANGELOG.md`](CHANGELOG.md).
- License: MIT, see [`LICENSE`](LICENSE). Third-party licenses: [`NOTICE.md`](NOTICE.md).
