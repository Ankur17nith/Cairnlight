# Cairnlight

This is what Gno prints when you run code written for an older release:

```
tipjar.gno:3:8: package std is not in std (…/gnovm/stdlibs/std)
```

It doesn't say that `std` was split into `chain`, `chain/runtime` and `chain/banker`. The old tutorials, the Discord answers and most AI assistants all still say `std.PrevRealm()`. Gno moves quickly enough that every source of advice goes stale within a release or two.

Cairnlight is a registry of error-to-fix cards on Gno.land where each fix has to be **run** before it counts. A card holds the broken code, the fixed code and a test. Independent verifiers run both against a specific Gno release and record the result on-chain. A cairn is the stack of stones a hiker leaves to say "this way is safe"; a proven card is the same thing for a compiler error.

## Status

Early. I'm building this for the Gnome Tavern hackathon on Gno.land (submissions close 2026-12-18). Day 1 of a 15-day plan is done. What exists:

- **`p/errfp`**: Go code that turns raw `gno` output into text that is the same on any machine, by stripping paths, line numbers, addresses, memory pointers, timings, quoted values and stack traces. It is tested against 41 real error outputs from `gno` v1.8.0 (in [`testdata/corpus`](testdata/corpus)) and checked for idempotence and for staying stable when paths and line numbers change. It doesn't produce the final fingerprint IDs yet; that is Day 2.
- **The error corpus and its generator** ([`scripts/corpus`](scripts/corpus)): 43 deliberately broken realms run through a pinned `gno` build. Two turned out to be valid code and are skipped, and an infinite-recursion case was dropped: it used so much memory that the kernel killed the process, which leaves no error message to store.
- **The site shell** in [`web/`](web/): Vite, React and TypeScript, night and day themes, the logo, a pixel grid background. It builds and scores 99 to 100 on Lighthouse ([`docs/perf-baseline.md`](docs/perf-baseline.md)). It has no working features yet and is not deployed.
- **A proof of concept** in [`poc/`](poc/): three versions of one tiny realm. The broken ones fail with the error above; the fixed one passes `gno test` in about a second.
- **The logo** and its generator ([`docs/brand.md`](docs/brand.md)).

No realm is deployed yet, so there is nothing live to try.

## What it will do

- Fingerprint an error message so the same mistake maps to the same ID however the paths and line numbers differ.
- Keep fix cards on-chain, with the broken code, the fix and a test that anyone can re-run.
- Mark a card proven only after independent verifiers have run it on the current release. Re-check every card when a new release ships and show which fixes stopped working.
- Let people put GNOT on an error; it pays out by itself when a proven card appears.
- Serve proven fixes to AI coding agents over MCP, and measure with `gno test` how well models write Gno with and without them.

The full design, with the parts I'm unsure about called out, is in [`docs/spec.md`](docs/spec.md). The day-by-day plan is in [`docs/PLAN.md`](docs/PLAN.md).

## Layout

```
p/errfp/        error normalizer (Go, written so it can also compile as a Gno package)
testdata/       the error corpus
poc/            the proof of concept and the extracted error templates
web/            the site
docs/           spec, plan, frontend and brand notes, early research
scripts/        gate, commit helper, pinned gno wrapper, corpus and logo generators
```

## Working on it

```bash
make toolchain   # builds the pinned gno (v1.8.0) into .tools/
make corpus      # regenerates the error corpus with it
make gate        # vet, tests, and the site's typecheck and build
```

## Known limits

- Apart from the normalizer, nothing under "What it will do" exists yet. It is a plan, not a feature list.
- The verifier protocol is not designed to resist a determined group of colluding verifiers; the stake-and-slash part is meant to make that expensive, not impossible.
- It targets the current Gno test network (onyx-1), which can be reset.

## License

MIT. See [LICENSE](LICENSE).
