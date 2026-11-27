# Cairnlight

This is what Gno prints when you run code written for an older release:

```
tipjar.gno:3:8: package std is not in std (…/gnovm/stdlibs/std)
```

It doesn't say that `std` was split into `chain`, `chain/runtime` and `chain/banker`. The old tutorials, the Discord answers and most AI assistants all still say `std.PrevRealm()`. Gno moves quickly enough that every source of advice goes stale within a release or two.

Cairnlight is a registry of error-to-fix cards on Gno.land where each fix has to be **run** before it counts. A card holds the broken code, the fixed code and a test. Independent verifiers run both against a specific Gno release and record the result on-chain. A cairn is the stack of stones a hiker leaves to say "this way is safe"; a proven card is the same thing for a compiler error.

## Status

Early. I'm building this for the Gnome Tavern hackathon on Gno.land (submissions close 2026-12-18), so there's a plan and a spec but very little code yet. What exists today:

- a proof of concept in [`poc/`](poc/): three versions of one tiny realm, run through a real `gno` built from `gnolang/gno` master (the Nov 26 commit, d825b6e). The broken ones fail with the error above; the fixed one passes `gno test` in about a second.
- 730 error-message templates pulled out of the Gno sources, in [`poc/gnovm_error_templates.txt`](poc/gnovm_error_templates.txt). It's a rough extraction, good enough to size the problem.
- the logo and its generator ([`docs/brand.md`](docs/brand.md)).

Nothing is deployed yet, so there is no live link to try.

## What it will do

- Fingerprint an error message so the same mistake maps to the same ID however the paths and line numbers differ.
- Keep fix cards on-chain, with the broken code, the fix and a test that anyone can re-run.
- Mark a card proven only after independent verifiers have run it on the current release. Re-check every card when a new release ships and show which fixes stopped working.
- Let people put GNOT on an error; it pays out by itself when a proven card appears.
- Serve proven fixes to AI coding agents over MCP, and measure with `gno test` how well models write Gno with and without them.

The full design, with the parts I'm unsure about called out, is in [`docs/spec.md`](docs/spec.md). The day-by-day plan is in [`docs/PLAN.md`](docs/PLAN.md).

## Layout

```
docs/       spec, plan, frontend notes, brand notes, early research
poc/        the proof of concept and the extracted error templates
scripts/    tooling (logo generator for now)
web/        site assets (logo files for now)
```

## Known limits

- Everything above the "Status" line is a plan, not a feature.
- The verifier protocol is not designed to resist a determined group of colluding verifiers; the stake-and-slash part is meant to make that expensive, not impossible.
- It targets the current Gno test network (onyx-1), which can be reset.

## License

Not chosen yet; it will be added with the first real code.
