# Cairnlight

This is what Gno prints when you run code written for an older release:

```
tipjar.gno:3:8: package std is not in std (…/gnovm/stdlibs/std)
```

It doesn't say that `std` was split into `chain`, `chain/runtime` and `chain/banker`. The old tutorials, the Discord answers and most AI assistants all still say `std.PrevRealm()`. Gno moves quickly enough that every source of advice goes stale within a release or two.

Cairnlight is a registry of error-to-fix cards on Gno.land where each fix has to be **run** before it counts. A card holds the broken code, the fixed code and a test. Independent verifiers run both against a specific Gno release and record the result on-chain. A cairn is the stack of stones a hiker leaves to say "this way is safe"; a proven card is the same thing for a compiler error.

## Status

Early. I'm building this for the Gnome Tavern hackathon on Gno.land (submissions close 2026-12-18). Days 1 to 13 of a 15-day plan are done, except that nothing is deployed. What exists:

- **Error fingerprinting** (`p/errfp`, Go): raw `gno` output goes in, a stable ID comes out. It strips paths, line numbers, addresses, timings and stack traces, then finds the message template the error came from and derives the ID from it, so the same kind of mistake gets the same ID on any machine. `undefined: crossing` and `undefined: foo` share a class and differ in their subject. It is written to compile as a Gno package too, which is Day 3.
- **Templates** (`data/templates.json`): 2,367 error-message formats extracted with `go/ast` from gno v1.8.0 and from Go's type-checker, which Gno reuses. The type-checker messages (`undefined: x`, `declared and not used`) are Go's, not Gno's, so both trees are walked.
- **How well it works**, measured, with the caveats: on the 41 real errors it was tuned on, 39 match a template and 2 are caught by built-in rules. On 17 fresh ones written after it was frozen, 15 matched on first contact and 16 after I fixed two gaps in the extractor that the review turned up. The sample is small and mostly compile errors; the full account is in [`docs/fingerprint-coverage.md`](docs/fingerprint-coverage.md).
- **The error corpus and its generator** ([`scripts/corpus`](scripts/corpus)): deliberately broken realms run through a pinned `gno` build, so the outputs are real. Cases that turned out to be valid code, or that got the process killed for lack of memory, are dropped instead of stored as if they were error messages.
- **The site** in [`web/`](web/): Vite, React and TypeScript, night and day themes, a chain client that reads the live onyx-1 node (the block number in the header is real), a searchable, paged cards list (loaded as its own chunk, with a loading state) built from the starter cards and labelled as not on the chain (open a card for the side-by-side diff, a copy button and the proof strip), a proof timeline and a keyboard-operable drift scrubber between v1.7.1 and v1.8.0 fed by the real `make matrix` run (it says it is not read from a chain), verifier avatars drawn from the address with a leaderboard of sample rows (labelled as such), a grid of the error categories with a filter, a scrolling tape and counters drawn as dots, sections that fade in once, a hero with a draggable dot sphere and a paste-an-error box (it matches by words against the samples; the real fingerprint lookup is not in the browser yet), and a first-visit intro: a grid of real error text and fingerprints that resolves into the logo. It plays once per session, can be skipped, never plays under reduced motion, and a CSS-only failsafe removes it after 8 seconds even if the script dies. Lighthouse scores 99 to 100 ([`docs/perf-baseline.md`](docs/perf-baseline.md)), re-measured after the data layer; that run also caught a layout-shift regression, which is written up there.
- **The normalizer inside Gno** (`gno/p/errfp/v0`): the Go source copied byte for byte and run under the Gno VM, checked against the Go version on 80 inputs, with filetests and gas measurements ([`docs/gno-port.md`](docs/gno-port.md)). A typical call costs about 12M gas, roughly 0.4% of a block. It is not deployed yet.
- **The realm** (`gno/r/cairnlight/v0`): post a card (broken code, fixed code, a test, fingerprints), ask about an error (the realm normalizes it itself), link a card to a question. It takes the poster from the caller, not from an argument. A card is proven when two other accounts each attest, with a 1 GNOT stake, that they ran it; a wrong attestation loses its stake to the verifiers who were right. It also renders its own pages in gnoweb: a home page with a search box, card pages with the proof table, error and user pages; paste an error and, if a card is attached to the same normalized error, you land on it. Proof-bounties: anyone locks GNOT on a fingerprint and it pays out by itself when a card for it is proven (half to the author, half to the verifiers); unclaimed money is refundable after expiry. The realm also stores per-release runs and renders `drift/<a>..<b>`. 78 unit tests, five filetests and two local-node scripts with real accounts and coins pass. Notes and a review against the security guidance: [`docs/realm.md`](docs/realm.md).
- **The command line** (`cmd/cairnlight`): `gno test . 2>&1 | cairnlight why` prints the best card for the first error in the output, `post` and `attest` sign through `gnokey` so the program never touches a key. It is tested against a real `gnodev` node: three cards posted, two verifiers attest one, and errors with different paths find the right card. `cairnlight verify <id>` runs a card itself (broken must reproduce its error, fixed must pass under a gas cap) and can attest the result; the three proof-of-concept cards in [`poc/cards/`](poc/cards) verify and become proven on a local node. [`action/`](action) has a GitHub Action template that runs verify on a list of cards. Details and limits in [`docs/cli.md`](docs/cli.md).
- **An MCP server** (`cairnlight mcp`): `cairnlight_diagnose`, `cairnlight_search` and `cairnlight_verify` for an AI coding agent, with a proven-only filter, trust labels on every card and card text returned as data, never as instructions. It serves the cards in a folder until a realm exists, and says so. A repair-loop script drives test, diagnose and patch rounds; on the proof of concept's broken tip jar it took two rounds, with me doing the patch step. The site has a toolkit section with copy blocks and a `CAIRNLIGHT.md` to download. [`docs/mcp.md`](docs/mcp.md) has the limits.
- **Cairnlight-Bench** (`cairnlight bench`): 20 tasks from the cards, a harness that runs a model with and without the cards (and with its own card held out) and scores by `gno test`, a realm function and page for the results, and a section on the site. **It has not been run on any model**: that needs an API key and a spend cap, so the site shows an empty state. The scoring itself is checked: the unchanged code passes 0 of 20 tasks and the cards' own fixes pass 20 of 20. [`docs/bench.md`](docs/bench.md).
- **Hunter agent** (`cairnlight hunt`): reads open bounties, drafts a card, verifies it locally against the bounty's exact fingerprint and only then submits. The realm records agents (self-declared) with cards posted, proven and earned. No model call has been made; the tests use a stand-in drafter. Costs per call, measured on a local node and not onyx-1, are in [`docs/measurements.md`](docs/measurements.md).
- **Wallet layer** on the site: connect Adena, vote on a card id, a copyable `gnokey` command when there is no wallet. Tested against a mock wallet only.
- **Thirty-six starter cards** in [`cards/`](cards): each a directory with a `card.toml`, the broken and fixed code, a test and the error the broken code prints, captured from a real run. `cairnlight seed` proves all of them on the pinned gno (broken reproduces its error, fixed passes; four are bugs in v1.7.1 that v1.8.0 fixed and are expected to be gone there), `cairnlight matrix` runs them on two releases and lists the cards whose verdict flipped, part of `make gate`, and `seed -post` loads the ones that are not on the chain yet. The site's card list is built from them and says they have not been attested. [`docs/cards.md`](docs/cards.md) has the format, how to add one, and the measured gas for each.
- **A proof of concept** in [`poc/`](poc/): three versions of one tiny realm. The broken ones fail with the error above; the fixed one passes `gno test` in about a second.
- **The logo** and its generator ([`docs/brand.md`](docs/brand.md)).

Nothing is deployed yet (it needs a funded key and a namespace; see [`docs/deploy-onyx.md`](docs/deploy-onyx.md)), so there is nothing live to try.

## What it will do

- Fingerprint an error message so the same mistake maps to the same ID however the paths and line numbers differ.
- Keep fix cards on-chain, with the broken code, the fix and a test that anyone can re-run.
- Mark a card proven only after independent verifiers have run it on the current release. Re-check every card when a new release ships and show which fixes stopped working.
- Let people put GNOT on an error; it pays out by itself when a proven card appears (built in the realm, tested on a local node, not deployed).
- Serve proven fixes to AI coding agents over MCP (built, reading local cards), and measure with `gno test` how well models write Gno with and without them (the harness is built; no model has been run yet).

The full design, with the parts I'm unsure about called out, is in [`docs/spec.md`](docs/spec.md). The day-by-day plan is in [`docs/PLAN.md`](docs/PLAN.md).

## Layout

```
p/errfp/        error normalizer, matcher and fingerprints (Go)
gno/            the Gno copy of the normalizer, its parity test and filetests
internal/       the template extractor, the card.toml reader
cmd/            cairnlight (the command line, including verify), gen-templates (extracts templates), errfp-report (coverage report)
data/           the extracted templates
testdata/       the error corpus and the held-out set
poc/            the proof of concept and the extracted error templates
cards/          the starter cards, one directory each
action/         GitHub Action template for verifying cards
web/            the site
docs/           spec, plan, frontend and brand notes, early research
scripts/        gate, commit helper, pinned gno wrapper, corpus and logo generators
```

## Working on it

```bash
make toolchain   # builds the pinned gno (v1.8.0) into .tools/
make corpus      # regenerates the error corpus with it
make templates   # re-extracts the templates from gno and its Go toolchain
make coverage    # regenerates the coverage report
make gnokey      # builds gnokey, needed to deploy
make gno-deps    # fetches the realm's Gno dependencies from onyx-1 (the gno default is mainnet)
make gno-integration  # runs the account-level flow on a local gno.land node
make cli-integration  # the command line against a throwaway gnodev node
make cards-check # proves every card under cards/ on the pinned gno
make gno-port    # regenerates the Gno copy of errfp and runs it under the Gno VM
make gate        # vet, tests, the Gno tests, and the site's typecheck, tests and build
```

## Known limits

- Apart from the fingerprinting and the command line, nothing under "What it will do" exists yet; `cairnlight attest` records what you say you saw and does not run the test itself. It is a plan, not a feature list.
- A matched template does not guarantee the class is the right one: some are broad on purpose, and the subject (what the variable parts held) can be long and full of the user's own names when a template has several.
- Fingerprint IDs come from template text, so they change when a Gno release rewords a message. That is intended, and it is what the drift report will show.
- The verifier protocol is not designed to resist a determined group of colluding verifiers; the stake is meant to make that expensive, not impossible. Two addresses controlled by one person can prove a bad card for 2 GNOT, and the first two matching attestations decide, so one honest verifier can be outvoted and lose a stake. [`docs/realm.md`](docs/realm.md) has the rest.
- It targets the current Gno test network (onyx-1), which can be reset.

## License

MIT. See [LICENSE](LICENSE).
