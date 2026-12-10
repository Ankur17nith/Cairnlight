# Cairnlight: build plan (15 days)

Working notes, not the public README. Spec: `spec.md`.
Rule of the plan: work proceeds one day's block at a time.

## Progress

- **Day 1 done (2026-11-29).** Logo B (dots) adopted; repo scaffolding, pinned toolchain, gate and CI; 41-case error corpus; `p/errfp` normalizer with tests; FE-1 site shell with a Lighthouse baseline. Differences from the plan: the corpus has 41 cases rather than about 40 because two snippets turned out to be valid code; the licence is MIT, chosen by default.

- **Day 2 done (2026-11-30).** Template extractor and generator (`internal/extract`, `cmd/gen-templates`): 2,367 templates from gno v1.8.0 and the Go 1.25.9 it is built with. Matcher and stable fingerprint IDs in `p/errfp`. Coverage report (`docs/fingerprint-coverage.md`). FE-2: RPC client, polling hook, sample fixtures, live chain chip. Measured: on the 41-case tuning set, 39 by template, 2 by built-in rule, 0 fallback; on a 17-case held-out set written after the matcher was frozen, 15 of 17 by template on first contact and 16 of 17 after two extractor fixes found by reviewing the results (the held-out set is no longer untouched after that). 26 web tests and the Go tests pass; the chain chip showed block 1,507,529 against a node reporting 1,507,530 seconds later.
  - Differences from the plan: the extractor also walks Go's `go/types`, `go/parser` and `go/scanner`, because the type-checker messages are Go's, not Gno's; a held-out set was added; two hand-written supplement entries (`p/errfp/supplement.go`); vitest added to the web app.
  - Found along the way: `vm/qeval` takes `<pkgpath>.<expression>` joined by a dot, not a newline. `IsNameTaken("cairnlight")` returns false on onyx-1 as of this run, so the name is free but not reserved until registered.
- **Day 3 done except the deploy (2026-12-01).** `p/errfp` now runs inside the Gno VM: `gno/p/errfp/v0/errfp.gno` is a byte-for-byte copy of the Go source (no build tags needed), a generated parity test checks Go against the Gno VM on 80 inputs (41 corpus, 17 held-out, 22 edge cases), and I checked the test can fail by breaking the Gno copy two ways. Four filetests and gas measurements are in; `Primary` now stops at the first error line, which took a typical call from 22.6M to 12.1M gas (checked against the old implementation on 24,183 inputs). FE-3: the boot screen, with 14 browser checks passing (docs/perf-baseline.md). Lighthouse with the intro playing: mobile and desktop 100, mobile Speed Index 1.5 s to 2.4 s.
  - **Blocked, not done:** deploying `p/errfp/v0` to onyx-1. `CAIRNLIGHT_DEPLOY_MNEMONIC` was not set and no namespace has been given. `scripts/deploy-onyx.sh` is written and tested as far as it can be without a funded key (see `docs/deploy-onyx.md`). The "package visible on gnoweb" part of Day 3's done-when is therefore not met.
  - Differences from the plan: the template table and matcher stay off-chain (reasons in `docs/gno-port.md`); filetests live in the package directory, not a `filetests/` subfolder, which `gno test` doesn't discover; the Gno tests are now part of `make gate`.
  - Found along the way: `gnokey add -recover` wants the seed phrase first and the password twice after it; a mislabelled test input (646 bytes called 2.3 KB) briefly produced a wrong claim about gas scaling, corrected before anything was committed. Gas is linear in input length, about 60k per byte.
- **Day 4 done except the deploy (2026-12-01).** Realm v0 (`gno/r/cairnlight/v0`): `PostCard`, `Ask` and `LinkCard`, size caps, `avl` indexes by fingerprint, tag, author and normalized-error hash, events, a numbers-only `Render`. Identity comes only from `cur.Previous()` and no exported function returns state. 20 unit tests plus five filetests on the real entry points (oversize, no fingerprint, noise-only error, missing question, a successful post); `gno test` and `gno lint` clean. Review against the security notes is in `docs/realm.md`. Measured in the VM: a tiny `PostCard` is 1.9M gas and +6.5 KB of storage. FE-4: dotted sphere (drag, pointer glow, Pause, idles off-screen and under reduced motion) and the paste-an-error input with corner brackets. 12 browser checks pass (`scripts/web-hero-check.cjs`); Lighthouse mobile and desktop 100 on all four, CLS still 0.015.
  - **Blocked, not done:** deploying the realm (and errfp) needs the namespace and funded key below. `WHAT=realm` in `scripts/deploy-onyx.sh` is written; its namespace rewrite was checked by hand, and the deploy itself has not been run.
  - Differences from the plan: the realm path is `gno.land/r/cairnlight/cairnlight/v0` (namespace, then package); the pasted-error box matches by words against sample cards, because the real fingerprinting is Go code and is not in the browser yet; lookups scan at most 500 index entries and sort the result, because a class prefix spans several subjects and the avl order is not id order (a test caught this).
  - Found along the way: `gno` fetches missing dependencies from the **mainnet** RPC by default, and `gno mod download` skips test-only imports, so `gno test` quietly reached for mainnet. The repo now sets a local `GNOHOME`, fills it from onyx-1 (`scripts/gno-deps.sh`, plus `scripts/gno-fetch.py` for the test-only ones), and I compared the fetched files with the pinned checkout: identical apart from the deploy-metadata block that the chain adds to `gnomod.toml`. A panic inside a crossing call cannot be recovered by its caller, which is why the entry points are thin wrappers.
- **Day 5 done except the deploy (2026-12-02).** The proof protocol in the realm: `Attest` (bound to the card's content hash and the target version), the two-matching-attestations rule for `proven` and `disputed`, BN-1 stakes with slashing and pull-payment `Withdraw`, `Retract`, `Vote`, `Accept`, `Reputation`, per-address rate limits, an admin-set `TargetVersion`. 38 unit tests and 5 filetests; each of five deliberate breakages of the code failed at least one test. A new integration script (`scripts/gno-integration.sh`, now in the gate) runs a real-account flow on a local gno.land node: refused without a stake, as the author, with a wrong hash, and from a script; two accounts prove a card; a late attestation is refused; `Withdraw` pays out once. Details and limits in `docs/realm.md`. FE-5 and FE-6: the scrolling tape, four dot-matrix counters that count up, reveal-on-scroll for every section, and anchor links on section titles. 12 browser checks in `scripts/web-reveal-check.cjs` pass, and the 12 hero checks still do; no layout shift while scrolling (0.0000 added after load).
  - **Blocked, not done:** "deployed" and "one card goes draft → proven by two keys" **on onyx-1**. There is still no namespace and no funded key (`CAIRNLIGHT_DEPLOY_MNEMONIC` is not set in this environment). The same flow does run, with two accounts, on a local node.
  - Differences from the plan: no `r/sys/users` identity (identity is the address; it is listed in `docs/realm.md` as not done); "reputation" does not gate anything yet; the first two matching attestations decide, so a verdict is fast but a lone honest verifier outvoted by two colluders is slashed (also in the limits).
  - Found along the way: in a unit test or filetest the caller is never an account, so an `IsUserCall` guard and `OriginSend` cannot be exercised there, which is why the local-node script exists. Loading the realm into that node needs its dependencies loaded explicitly (`loadpkg` for avl and seqid). One Lighthouse desktop run showed a layout shift of 0.083 on the hero; three re-runs gave 0.015, 0.015 and 0.003, and I did not find what caused the first.
- **Day 6 done except onyx-1 (2026-12-03).** Realm pages (`Render` with `p/nt/mux`): home with a search form, `card/<id>`, `err/<fingerprint>`, `search?q=`, `u/<address>`, `unanswered`, paging. New `AttachError`: a card's author says which error it fixes, the realm normalizes it and indexes the card by hash, so a pasted error finds the card without any off-chain step. 53 unit tests and 5 filetests; hostile titles, code and query strings are tested and three deliberate breakages of the sanitizing each failed a test. Checked three ways: unit tests, `vm/qrender` on a local node (in the gate), and a real browser against `gnodev`'s gnoweb: an error pasted with Windows paths into the home page's form landed on the search page with the proven card. FE-7: the error-categories grid (9 tiles, dot icons that pulse, category chips and a text filter) with 11 browser checks. Lighthouse mobile 99, desktop 100, CLS 0.015 and 0.005.
  - **Blocked, not done:** looking at the pages on onyx-1's gnoweb, which needs the deploy.
  - Differences from the plan: the lookup by pasted error matches only identical normalized text (identifiers are kept), so `declared and not used: a` and `... b` are different on-chain; class-level matching needs the off-chain template table and moves to the CLI. FE-7 shows the nine categories errfp uses, not one tile per error class: the sample data has two classes, and per-category template counts are not something the extractor records. Card counts on the tiles come from the sample data and say so.
  - Found along the way: `<gno-form path="x">` becomes a POST form with a hidden path field and gnoweb sends it to `:x?...`, which is how the search works. The local node put a storage deposit of 100 ugnot per byte on a write (1,157 bytes, 115,700 ugnot for one `AttachError`); onyx-1's rate is not measured. **A slip:** my first `gno lint` after adding the mux and sanitize imports ran before their cache was filled and probably fetched them from the mainnet RPC (read-only, public packages; the cached files equal the pinned checkout's apart from the deploy-metadata block). `scripts/gno.sh` now fills the cache from onyx-1 before every lint and test, so it cannot happen again.
- **Day 7 done except onyx-1 (2026-12-04).** The command line, `cmd/cairnlight`: `why` (stdin to best card, exit 0/1/2), `post` and `attest` (signing through `gnokey`, `-dry-run`, content hash re-checked before an attestation is signed). The realm got three read functions for it (`CardJSON`, `LookupJSON`, `KeyJSON`). Tested with a fake node in Go and with `scripts/cli-integration.sh` (now in the gate): a throwaway `gnodev` node, three cards posted, two verifier keys attest one, three corpus-style errors with different paths find the right cards, an unknown error exits 1. FE-8: opening a card shows broken and fixed code side by side from a line diff, a proof strip, a one-shot scan line and a copy button; 14 browser checks in `scripts/web-card-check.cjs`, 86 web tests.
  - **Blocked, not done:** "renders a real card from onyx-1" (FE-8) and any on-chain run of the CLI on onyx-1; there is still no namespace or funded key. The CLI runs against a local node only.
  - Differences from the plan: `why` looks up the exact normalized error and the errfp key, not the whole class, so it will not yet find a card for `undefined: bar` from one filed under `undefined: foo`; `attest` records flags and does not run the test (that is Day 8's `verify`); the MCP and CLI both sit on the same JSON read functions instead of a separate indexer.
  - Found along the way: `gnokey` prints a call's return value as `(1 uint64)` with no `DATA:` prefix; `abci_query` nests its answer under `ResponseBase`; `gnokey add -recover -insecure-password-stdin` could not take the dev mnemonic from a pipe in this setup, so the script uses fresh keys funded with `-add-account`; killing a subshell does not kill the `gnodev` inside it, and my first runs left a node holding the port, which made later runs talk to a stale chain until I used `exec`. A post with an attached error cost 16.9M gas and 11,470 bytes of storage locally.
- **Day 8 done except onyx-1 (2026-12-05).** `cairnlight verify <id>` (`cmd/cairnlight/verify.go`): fetch, content-hash check, then broken must reproduce a fingerprint the card is filed under and fixed must pass its test within a gas cap, each in a fresh temp module with a scrubbed environment, a timeout that kills the whole process group, capped output and cleanup. `-attest` sends what it measured. The three starter cards are now files in `poc/cards/` (real code and real captured errors). In the local-node script (`scripts/cli-integration.sh`, in the gate) two accounts run `verify -attest` on all three with the real `gno` and the cards become proven; a card with a non-compiling fix reports false and exits 1. Measured: fixed versions used 364,134 / 356,042 / 355,905 gas, 1 to 2 s per `gno test`. A reusable composite action is in `action/`. FE-9: a five-step proof timeline and a drift scrubber (native range input, arrow keys and Home/End work), 11 browser checks in `scripts/web-drift-check.cjs`, earlier browser checks still pass, CLS 0.0149 at load, 0.0000 added while scrolling; 91 web tests.
  - **Blocked, not done:** "attest on onyx-1" (no namespace, no funded key, `CAIRNLIGHT_DEPLOY_MNEMONIC` unset). The same attestations happen on the local node.
  - Differences from the plan: the action only reports; it never attests, because a key does not belong in a shared workflow, and it has not run on GitHub's runners (the YAML parses and its commands are the ones I ran locally). The scrubber's verdicts are example data, labelled as such in the page: v1.7.1 has not been run against any card yet (that is Day 10). Cards are a single package file plus one test file.
  - Found along the way: my first timeout test hung for 30 s: killing `gno` did not stop a child that kept the output pipe open, so the runner now kills the process group and sets a wait delay. The err.txt files are captured from real runs with machine paths rewritten.
- **Day 9 done except onyx-1 (2026-12-06).** Card format (`card.toml`, a small TOML subset with the realm's limits, `internal/card`) and `cairnlight seed`: prove every card directory locally, `-capture` writes `err.txt` from a real run, `-export` writes the site's data, `-post` posts only the cards not already on the chain (matched by normalized error and content hash), and waits out the realm's post limit. 20 cards in `cards/`; all 20 prove on gno v1.8.0 (gas 350,574 to 373,603 for the fixed versions; the whole seed run takes about 40 s). `make gate` now proves every card. In the local-node script: three cards loaded with `seed -post`, two accounts attest each with `verify -attest`, the seeding of the rest stops at the realm's 10-posts-per-100-blocks limit with a clear message and non-zero exit, and a seeded card is found by its error with `why`. FE-10: the cards feed (card data loaded as a separate chunk with a real loading state, staggered arrival, search, paging, keyboard, reduced motion); 14 browser checks on the card page and 19 on the feed, earlier checks still pass, CLS 0.0148; 96 web tests.
  - **Blocked, not done:** "posted to onyx-1" (no namespace, no funded key) and FE-10's "pages through real seeded cards" in the sense of cards read from the chain: the feed pages through the 20 real card files, which are labelled as not on the chain.
  - Differences from the plan: 20 cards, not "from real breakages" in the sense of user reports: I wrote each to produce one specific error and checked the output (see `docs/cards.md`). MaxSend and the package-name rule are not among them because I could not reproduce them as a single-file card. A few cards are ordinary Go compile errors that Gno users meet; they are there to make the registry useful, not because they are Gno-specific. No CI job on GitHub proves the cards (the gate does, locally).
  - Found along the way: the realm's per-account post limit (10 per 100 blocks, my own Day 5 design) stops a bulk load by one account, which a first local run showed; `seed` now waits it out. Four of my first cards were wrong in the way the verifier is meant to catch: the title promised one error and the first line of output was another (`os.Getenv` and `time.Sleep` are undefined, not "unsupported"; a redeclaration card reported an error from its test; an avl card used a two-value `Get` that does not exist). `seed -capture` made each visible; I fixed the cards rather than the checker.
- **Day 10 done except onyx-1 (2026-12-07).** Fifteen more cards (35; four are real v1.7.1 VM bugs with `fixed-in = "v1.8.0"`). `cairnlight matrix` runs every card on two releases: v1.7.1 against v1.8.0, 35 cards in about 1m56s, 4 flips, all proven to gone, the fixed code costs 28 more gas on 1.8.0, and the other 31 are identical (same type checker). BN-2 in the realm: `FundBounty`, automatic release in `settle` (half to the author, half to the winning verifiers), pull payments, expiry refunds, a funder cap and minimum, no double release; 12 bounty unit tests including a conservation check, and a local-node script with real accounts (`bounty_flow`). Drift in the realm: admin-posted runs and `Render("drift/<a>..<b>")`. FE-11: the scrubber reads the real matrix (4 bugs gone, +28 gas), halftone avatars (deterministic per address, blink, reduced motion) and a leaderboard of sample rows, 12 browser checks on avatars and the earlier ones pass; 111 web tests.
  - **Blocked, not done:** bounties and drift are not on onyx-1 (no namespace, no funded key), and the leaderboard has no live data for the same reason.
  - Differences from the plan: drift data in the realm is posted by the admin, not computed on-chain. The expiry refund is only unit-tested. Of 35 cards the site lists 31, since the four `fixed-in` cards have no bug on the pinned release.
- **Day 11 done except onyx-1 (2026-12-08).** `cairnlight mcp`, an MCP server on the official Go SDK (v1.1.0) with `cairnlight_diagnose`, `cairnlight_search` and `cairnlight_verify`. Proven-only by default with a trust label on every card (`attested`, `verified-locally`, `unproven`), a count of what was held back, `fixed-in` honoured, card text only in named data fields beside a fixed notice, control characters stripped, fields cut at 4,096 bytes, and verify takes a card ref, never code. 14 Go tests over a real in-memory MCP client, including every card finding itself from its own captured error, plus a stdio smoke test in the gate. Repair loop (`scripts/repair-loop.sh`): the broken tip jar went from failing to identical-to-`poc/fixed` in two rounds, with me doing the patch step; the second error had no card, so I added `cross-old-call-syntax` (36 cards now). FE-13a: toolkit section with four copy blocks, the tool list and a `CAIRNLIGHT.md` download; 14 browser checks, the earlier ones still pass, 115 web tests.
  - **Blocked, not done:** the "done when" was a Claude Code session fixing the tip jar. I did that myself inside this session, from the tool output only; an independent session needs the MCP server installed in a client, which I cannot start here. The chain source is tested against a fake node only, since nothing is deployed.
  - Differences from the plan: it serves local cards, not the chain. The first diagnose card was derived from the same tip jar, so that demonstration is friendlier than a real one.
- **Day 12 done except the model runs (2026-12-09).** Cairnlight-Bench: `cairnlight bench gen` (20 tasks from the cards, spread over categories, deterministic), `bench run` (three arms: no cards, cards, cards with the task's own card held out; tool use through an MCP client on the same server code; scored by `gno test` on the unchanged test file; plan-only unless `-run` and `ANTHROPIC_API_KEY`; a hard token budget; raw transcripts saved), `bench report`, and `bench check`, which scores the unchanged code and each card's own fix with the real gno: **0 of 20 and 20 of 20** (2026-12-09, about 40 s). Realm: `PostBench` (admin only, strict checks, capped at 200) and `Render("bench")`, 4 unit tests. FE-12: bench section that shows only the results file's numbers, with an empty state, animated bars (off under reduced motion) and a stopped-early marker; 17 browser checks, earlier ones pass, 121 web tests. 9 Go tests against a fake Anthropic API.
  - **Blocked, not done:** results for at least two models with and without the cards, committed with raw logs. It needs an Anthropic API key and a spend cap from the owner (supply the key as `ANTHROPIC_API_KEY` in the environment settings, and the model ids to test). I made no API calls. Nothing on the site or in the docs is a result.
  - Differences from the plan: the harness calls the API directly with the MCP tools bridged in, not through Claude Code. The held-out arm is an addition, because the tasks come from the cards.
- **Day 13 done except onyx-1 (2026-12-10).** Hunter agent, measurements, hardening, wallet. Realm: `RegisterAgent` (self-declared, shown as "declared"), per-agent posted, proven and earned counted on the normal settlement path, `BountiesJSON`, `AgentJSON`, a "Hunter agents" table on `Render("bench")`; stress and error-path tests. CLI: `cairnlight hunt` (plan only without `-run`; drafts through `-draft-cmd` or a model with a token budget; verifies locally against the bounty's exact fingerprint before submitting); 5 tests with a stand-in gno and drafter. Measured on a local node, not onyx-1: `PostCard` 12.5 M gas and 0.97 GNOT deposit, the settling `Attest` 17.7 M gas and 2.07 GNOT, in `docs/measurements.md`. Limits reviewed and kept; caps added for agents. FE-14: wallet layer (Adena detection, connect, `DoContract` for `Vote`, slide-in toasts, a copyable `gnokey` fallback, error text for Adena's documented codes), 5 unit tests and 14 browser checks against a mock `window.adena`; the header was fixed for phone width.
  - **Blocked, not done:** "scan runs on a real onyx-1 realm" and "one write works end to end" on a real wallet and chain: nothing is deployed on onyx-1 and I have no Adena wallet here. The write path is proven against a mock wallet and the local-node vote flow only. The site still reads fixtures, so the vote panel takes a card id instead of sitting on each card. Costs on onyx-1 are unmeasured.
  - Differences from the plan: `scan` became `hunt` (as the plan moved it). The DoContract request leaves gas fields out because Adena's docs do not document them.
- **Day 14 done (2026-12-10).** Docs and polish. README rewritten (problem, real error, a two-minute try-it checked on a fresh clone, status, known limits), `docs/architecture.md` (with a diagram), `docs/security.md` (threat model), `docs/bench-method.md`, `docs/demo-script.md` (timed shots; I ran the repair-loop shots and corrected them to two rounds), `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, and a link checker in the gate (`scripts/check-links.py`). FE-13b: Ask form (sends `Ask` through the wallet, or prints the gnokey command), a seven-question FAQ built on `<details>`, footer links; 14 more browser checks. FE-15: axe-core over the page in both themes at desktop and phone width found one real contrast failure, fixed; Lighthouse mobile 94 to 96 and desktop 100 (it was 99 to 100 on mobile at the shell; TBT is noisy and I did not isolate the cause); JS 69 KB gzip against the 150 KB budget; README screenshots from `scripts/web-screenshots.cjs`.
  - **Not done:** no screen-reader test (axe finds only part of the problems). `npm audit` shows 6 dev-tooling advisories, none in the shipped code. The "fresh clone to a working lookup" was checked with the MCP lookup because the CLI `why` needs a node.
- **Day 15 prepared, not finished (2026-12-10).** Submission pack: `docs/submission.md` (a rules check against what exists, the owner's order of operations, the DoraHacks text, share-copy drafts), `docs/video-plan.md`, `docs/deploy-site.md`, a 1200x630 social image (`scripts/brand/make-og.cjs`) and link-preview tags that the build adds when `VITE_SITE_URL` is set, README screenshots. Nothing was recorded, rendered, tagged, deployed, submitted or posted.
  - **Blocked, not done:** (1) the video: no style reference, and the planning tool `brag-slim` is not available here; (2) a public URL for the site and the realm: nothing is deployed; (3) the `v0.1.0` tag, which is outward-facing and left to the owner with the exact commands in `docs/submission.md`; (4) the DoraHacks submission, which the owner makes.
  - **Found while checking the rules:** the GitHub repository is **private** (GitHub API, 2026-12-10). The hackathon needs a public repo, so the owner must switch it. I did not.
- **Still needed from the owner, to deploy `p/errfp` and for Day 4 onward (anything on-chain):** (1) the Gno namespace to deploy under, which must belong to the deployer address; (2) a funded onyx-1 deployer key, supplied as the environment variable `CAIRNLIGHT_DEPLOY_MNEMONIC` in the environment settings, never in chat. Use a throwaway testnet key funded from the faucet, because anyone who can run commands in the environment can read it. Without them nothing on-chain can be deployed, which blocks Day 5's "deployed" criterion too. Also needed: (3) the repository switched to public, (4) an Anthropic API key and spend cap for the model runs, (5) the video style reference, (6) the submission itself. See `docs/submission.md`.

## Deadline math

Submissions close **2026-12-18 01:00 UTC** (06:30 IST). Day 15 is "submission-ready".
Start by **Dec 2** at the latest to keep a two-day buffer; starting Nov 28 leaves five.

## Stack

| Layer | Choice | Why |
|---|---|---|
| On-chain | Gno, `gno = "0.9"`, `cur realm` crossing style | The only option. Syntax verified against master d825b6e. |
| `errfp` (fingerprints) | Go, restricted to the stdlib subset Gno supports | One source compiles as a Go library and deploys as a `p/` package. Parity test proves they agree. |
| Template extractor | Go (`go/ast`) | Walks gnovm + gno.land sources for error format strings. Beats my grep (730 rough hits). |
| CLI, verifier, MCP | Go, one static binary | gno-mcp is Go; reuse `gnolang/gno` v1.8.0 client and the official `modelcontextprotocol/go-sdk`. No second toolchain. |
| Bench harness | Go + Anthropic HTTP API | Keeps the repo single-language. Needs an API key (Day 12). |
| Frontend | Direction fixed in `frontend-reference.md`. Default: Vite + React + TS static site reading the chain over RPC. | Same stack Beacon shipped; Adena via `window.adena`. |
| CI | GitHub Actions: `go test`, `gno test`, `gno lint`, nightly drift job | Cards re-prove themselves on every Gno release. |
| Video | `brag-slim` skill + `ffmpeg` + headless Chromium | Both available in the dev environment. A style reference is needed before Day 15. |

## Repo layout

```
cairnlight/
  p/errfp/            Go + Gno shared source (single copy, build-tagged)
  r/cairnlight/          the realm (gno.mod, *.gno, *_test.gno, filetests/)
  cmd/cairnlight/        CLI: why, post, verify, attest, scan, mcp
  internal/           extractor, verifier, bench, chain client
  cards/              one folder per fix card: card.toml, broken/, fixed/, fix_test.gno
  bench/              task set + results
  web/                frontend (after sign-off)
  docs/               architecture, security, bench method, demo-script, plan
  scripts/            gate.sh, commit.sh, seed.sh
```

## Working agreements

- **Commits:** small, one idea each, imperative lowercase subject, author is the repo owner (set per-repo with `git config`). No co-author trailers, no tool names, no session links. `scripts/commit.sh` runs the gate and refuses to commit on red.
- **Gate (`scripts/gate.sh`):** `go vet`, `go test ./...`, `gno lint` and `gno test` on every package, card proof run on changed cards.
- **Docs voice:** see the next section. Applies to README, docs/, commit messages, and the video script.
- **Numbers:** only ones a command produced. Each lives next to the command that made it.

## Writing so it reads like a person wrote it

1. Open the README with the problem and a pasted real error, not a tagline.
2. First person where it's natural ("I pinned v1.7.1 and v1.8.0 because...").
3. A **Known limits** section with things that actually don't work yet.
4. Concrete over adjectival. "Fingerprints 730 VM error templates" beats "comprehensive coverage".
5. Banned words: seamless, robust, leverage, powerful, cutting-edge, comprehensive, empower, unlock, supercharge, "in today's".
6. No emoji headings, no feature-grid of three cards, no "Why Cairnlight?" bullet wall. Vary sentence length. Allow a joke if it's true.
7. Every claim links to a file, a test or a command. Real screenshots only.
8. Dated notes ("measured 2026-12-09 on onyx-1") instead of timeless marketing.

## Daily plan

Each day: tasks, then **done when**, then the planned commit slices.

### Day 1: Foundations and the fingerprint core
- BR-1 Logo: already done (see "Logo" below and `docs/brand.md`). FE-1 uses it.
- Repo init, licence, `.gitignore`, `gate.sh`, `commit.sh`, CI skeleton, README stub that states real status.
- Pin Gno toolchain to v1.8.0 in a Makefile target (build `gno` from the tag).
- Capture an **error corpus**: ~40 real stderr outputs from deliberately broken realms (extend the PoC: `std` imports, `crossing()`, bad `cur`, missing `Render`, name/path mismatch, etc.).
- `p/errfp` v0 in Go: normalizer (paths, `file:line:col`, addresses, numbers, pkgpaths) with table tests against the corpus.
- **Done when:** `go test ./p/errfp` green on the corpus; `make toolchain` builds gno v1.8.0.
- Commits: `init repo`, `add gate and commit scripts`, `pin gno toolchain to v1.8.0`, `add error corpus`, `normalize error text`, `add errfp table tests`.

### Day 2: Template extractor and matcher
- `internal/extract`: `go/ast` walk over gnovm + gno.land for `errors.New`, `fmt.Errorf`, `panic(...)`, typecheck codes; emit `templates.json`.
- Compile templates to matchers (`%d`, `%q`, `%s`, `%v`); stable ID `gno:<code>:<hash>`.
- Coverage report: how many corpus errors map to a template.
- **Done when:** `templates.json` generated from v1.8.0; corpus match rate printed and committed; unmatched errors get a generic fallback ID.
- Commits: `extract error templates`, `compile templates to matchers`, `stable fingerprint ids`, `report corpus coverage`.

### Day 3: errfp inside Gno, with a parity test
- Port errfp to the Gno-supported stdlib subset; build tags so one source serves both.
- `gno test` + filetests; parity test: Go and Gno fingerprints identical over the full corpus.
- Get a key and onyx-1 faucet funds; reserve the namespace (needs the owner's input, see "Inputs").
- Deploy `p/errfp/v0` to onyx-1.
- **Done when:** parity test green; package visible on gnoweb with source.
- Commits: `make errfp buildable under gno`, `add parity test`, `add errfp filetests`, `deploy notes for onyx-1`.

### Day 4: Realm v0 (cards and questions)
- `r/cairnlight`: types, `avl` indexes (by fingerprint, tag, author), `seqid` ids.
- `PostCard`, `Ask`, `LinkCard`, size caps (4 KB per file), `chain.Emit` events.
- Never return mutable trees; table of exported funcs reviewed against `gno-security.md`.
- **Done when:** `gno test ./r/cairnlight` green; filetests for caps and ownership.
- Commits: one per function, plus `add storage indexes`.

### Day 5: Proof-of-fix state machine
- `Attest`, content-hash binding, k-of-n `proven` rule on `TargetVersion`, `Vote`, `Accept`, reputation, `r/sys/users` identity, per-address rate limits.
- **BN-1 Verifier stake and slashing:** verifiers lock GNOT to attest; an attestation contradicted by the majority loses its stake, a confirmed one earns a share. Pull-payment withdrawals only.
- Adversarial tests: self-attest, replay, wrong hash, stale version, sybil-name edge.
- Deploy realm to onyx-1.
- **Done when:** state machine covered by tests incl. the attack cases; deployed; one card goes draft → proven by two keys.
- Commits: `add attestations`, `bind attestations to content hash`, `proven rule`, `vote and accept`, `rate limits`, `security tests`.

### Day 6: `Render()` pages in gnoweb
- Router (`p/nt/mux`): home, `err/<fp>`, `card/<id>`, `search?q=`, `u/<name>`, unanswered queue.
- `<gno-form path="search">` lookup (verified live on onyx-1 last week), mdtable/pager for lists.
- Check output with gnoweb locally (gnodev) and on onyx-1.
- **Done when:** pasting a real error into the home-page form lands on its card page.
- Commits: `add router`, `add error page`, `add card page`, `add search form`, `add lists with paging`.
- *FE slot opens here once the frontend is finalised.*

### Day 7: CLI: `cairnlight why`, `post`, `attest`
- Go CLI on the v1.8.0 client: read via `vm/qeval`/`qrender`, write via signed txs, key handling that never logs secrets.
- `cairnlight why` reads stderr on stdin, fingerprints locally, prints the proven card or the URL.
- Integration test against local gnodev.
- **Done when:** `gno test 2>&1 | cairnlight why` prints the right card for the corpus errors.
- Commits: `add cli skeleton`, `read cards over rpc`, `why command`, `post command`, `attest command`, `integration test`.

### Day 8: The verifier
- `cairnlight verify <card>`: fetch card, check hash, temp modules, run broken (must reproduce the fingerprint) and fixed (must pass), timeouts, gas cap, scratch dir cleanup.
- Reusable GitHub Action template.
- **Done when:** the three PoC cards verify end to end and attest on onyx-1.
- Commits: `fetch and hash-check cards`, `run broken in sandbox`, `run fixed in sandbox`, `attest result`, `action template`.

### Day 9: Seed content, part 1
- Card format (`card.toml`), `cairnlight seed` bulk loader, CI proof for every card.
- Write the first 20 cards from real breakages (`std` split, `crossing()`, `cur.Previous()`, banker, avl, MaxSend, package name rule...).
- **Done when:** 20 cards proven locally and posted to onyx-1.
- Commits: loader, then batches of ~5 cards.

### Day 10: Seed part 2 and the drift engine
- 15 more cards (target 30 total; 40 only if time allows).
- **BN-2 Proof-bounties:** anyone locks GNOT on an error fingerprint. The bounty releases **by itself** when a card for that fingerprint becomes `proven` (author and verifiers split it). No poster click, no admin. Top-ups from many people allowed; unclaimed funds refundable after expiry.
- Run the verify matrix on **v1.7.1 vs v1.8.0**; drift data model; `Render("drift/<a>..<b>")`.
- **Done when:** the drift page lists real flips between the two tags.
- Commits: batches of cards, `verify matrix`, `drift model`, `drift page`.

### Day 11: MCP server
- Tools `cairnlight_diagnose`, `cairnlight_search`, `cairnlight_verify`, built on `modelcontextprotocol/go-sdk`; proven-only filter; card text returned as data, never instructions.
- Repair-loop script (error → diagnose → patch → retest).
- **Done when:** a Claude Code session fixes a broken tip jar using only `cairnlight_diagnose` + `gno test`.
- Commits: `mcp scaffold`, `diagnose tool`, `search tool`, `verify tool`, `proven-only filter`, `repair loop script`.

### Day 12: Cairnlight-Bench
- 20 tasks generated from cards; harness runs each with and without the MCP, scored by `gno test` pass@1; results schema and `PostBenchRun`; `/bench` page.
- **Needs an Anthropic API key and a spend cap.** Report whatever it measures.
- **Done when:** results for at least two models, with and without Cairnlight, committed with raw logs.
- Commits: `task generator`, `harness`, `scoring`, `post results`, `bench page`.

### Day 13: Hunter agent, hardening, measurements
- **BN-3 Bounty-hunter agent:** an AI agent with its own on-chain address (flagged `agent`) watches open bounties, drafts a card, runs the verifier on it, and submits. It earns GNOT only when independent verifiers prove its card. Its pass rate and earnings show on the bench page. (`cairnlight scan` moves to the stretch list.)
- Measure storage deposit and gas per call on onyx-1; tune size/rate limits; error-path tests; a stress pass.
- **Done when:** scan runs on a real onyx-1 realm; measured costs written into docs.
- Commits: `scan command`, `measure gas and deposits`, `tighten limits`, `error path tests`.

### Day 14: Docs, README, demo script
- README in the voice above (problem, pasted real error, try-it-in-2-minutes, honest limits).
- `docs/architecture.md`, `security.md`, `bench-method.md`, `CHANGELOG.md`, `SECURITY.md`, `CONTRIBUTING.md`, diagram, `docs/demo-script.md` (timed shots, exact commands).
- **Done when:** a fresh clone follows the README to a working lookup; links all resolve.
- Commits: one doc per commit.

### Day 15: Video and submission
- **Get the video style reference first.**
- Plan with `brag-slim` (`brag-plan.md`), capture real runs (gnoweb page, CLI, MCP repair, drift, bench), cut with ffmpeg, captions, share copy.
- Final rules check (testnet link, public repo, naming, README, video), tag `v0.1.0`, DoraHacks text.
- **Done when:** video file + submission text ready; the owner submits.

## Economy layer (added 2026-11-27)

Why: the other builds put money on-chain (escrow, bounty boards, a trading agent). A knowledge tool alone can read as "tooling, not a dApp". These three additions make Cairnlight a smart-contract product with real value flows, without becoming a sixth bounty board.

| Task | Day | What is different from the existing builds |
|---|---|---|
| BN-1 Verifier stake and slashing | 5 | Gives the attestation protocol real economic security (answers the collusion and sybil risk noted in the spec). |
| BN-2 Proof-bounties | 10 | Payout is triggered by **executable proof** on the chain, not by a poster clicking "release". |
| BN-3 Hunter agent | 13 | An AI agent that earns from verified work, not from trading. Ties the AI layer to the money layer. |

**Rule:** the bounty is a feature, not the product. The README leads with the error-to-proven-fix flow.

**Space made for it:** seed cards 40 → 30, rate limits folded into BN-1, `cairnlight scan` moved to stretch.

**Risks, said plainly:** six other entries have escrows and judges will compare mine to theirs, so the escrow gets the heaviest tests (pull payments only, no double release, expiry refunds, griefing and dust cases) and runs on testnet only. GNOT custody bugs are the most expensive kind. If time is short, cut BN-3 first, then BN-1; keep BN-2.

**Frontend effect:** FE-8 shows a bounty strip on the fix card, FE-10 adds a bounty column and filter, FE-11 shows stake on verifier cards, FE-12 shows the hunter agent's record.

## Frontend lane (spec: `frontend-reference.md`)

Direction is final: the nearhackathon.com style, rebuilt in Cairnlight's own identity. Each day below also carries **one FE task** (two on days 5 and 14). The first five FE tasks don't need the chain, so they run alongside the early backend days; the data-bound ones wait for the realm.

| Day | FE task | Done when |
|---|---|---|
| 1 | **FE-1** Scaffold (Vite + React + TS), design tokens, fonts, day/night theme, page shell, header with the logo, pixel-grid background, reduced-motion hook | logo in the header and favicon; page renders in both themes; Lighthouse baseline recorded |
| 2 | **FE-2** Data layer: RPC client for `vm/qrender`/`vm/qeval`, types, fixtures so the UI runs offline, polling hook | components read fixtures; a live call to onyx-1 works |
| 3 | **FE-3** Boot screen: glyph grid, equaliser bars, Skip, 8 s failsafe, once per session | skip works; reduced-motion bypasses it |
| 4 | **FE-4** Hero: dotted sphere on canvas (drag, light-radius glow, Pause), headline, error input with caret, corner brackets | steady 60 fps on a mid laptop; stops off-screen |
| 5 | **FE-5** Signal tape + at-a-glance counters (dot-matrix numerals, count-up) and **FE-6** reveal system (`IntersectionObserver`, section labels, anchors) | every section reveals once; no layout shift |
| 6 | **FE-7** Error-classes grid with animated dot-matrix icons and filter | one card per error class from fixtures/chain |
| 7 | **FE-8** Fix card page: side-by-side diff, proof strip, scan animation, copy button | renders a real card from onyx-1 |
| 8 | **FE-9** How-it-proves timeline and drift scrubber (v1.7.1 → v1.8.0) on fixtures | scrubber works with keyboard |
| 9 | **FE-10** Live cards feed: skeleton pulse, staggered arrival, pagination, search | pages through real seeded cards |
| 10 | **FE-11** Verifier avatars (address-derived halftone, idle blink) and leaderboard; wire drift to live data | avatars deterministic per address |
| 11 | **FE-13a** Toolkit section: CLI/MCP install blocks with copy, CAIRNLIGHT.md download | copy buttons work |
| 12 | **FE-12** AI bench section: animated bars, with/without, honest empty state | shows measured numbers only |
| 13 | **FE-14** Wallet layer: Adena detection, slide-in toasts, `gnokey` fallback, error states | one write (vote or attest) works end to end |
| 14 | **FE-13b** FAQ accordion, Ask form, footer, and **FE-15** polish: responsive, a11y, perf budget, Lighthouse, Playwright screenshots | JS ≤ 150 KB gzip; no a11y blockers |
| 15 | **FE-16** Deploy static site, OG image, README screenshots, assets for the video | public URL works |

Heavier than the backend alone, so the cut order if time runs short is: FE-11, drift animation, boot screen. Lookup, fix card and reduced-motion never get cut.

## Logo (BR-1, done early on 2026-11-27)

The name is **Cairnlight**. A cairn is a small stack of stones hikers leave to mark a path others have already walked safely. That is what a proven fix is: something earlier travellers verified, left where the next one can see it. The light is the lit cell on top, the same amber used across the site.

The mark is a three-stone cairn on a 16×16 pixel grid with a slight lean (hand-stacked, not machine-straight) and a lit spark above it. It is built on the same grid as the dot-matrix look in `frontend-reference.md`, so it works as a favicon, in the header, and as the thing the boot screen resolves into. A second variant swaps the spark for a check mark and is meant for the "proven" badge, not as the main logo.

Files, generator, colours and usage rules: `docs/brand.md`. Everything is produced by `scripts/brand/make_logo.py`, so it can be regenerated.

Still to do later: the boot-screen reveal animation (FE-3) and the 1200×630 social image with the final site font (FE-16).

## Inputs needed from the owner, and when

| Input | When | Why |
|---|---|---|
| Git author name + email for commits | before Day 1 | commits are authored as the owner |
| Gno namespace you want (e.g. `gno.land/r/<name>/cairnlight`) | Day 3 | deploy path |
| Funding for the onyx-1 key (faucet) | Day 3 | deploys cost GNOT |
| Anthropic API key + spend cap | Day 12 | bench runs |
| Video reference | Day 15 | styling the film |
