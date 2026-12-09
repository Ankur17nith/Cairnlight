# Cairnlight-Bench

The question: does a model write working Gno more often when it can look the error up in a card? The harness is built and its scoring is checked. **No model has been run**, because a run calls a paid API and no key and spend cap have been supplied. This page has no results to report, and nothing on the site is estimated.

## The tasks

`bench/tasks.json` holds 20 tasks from `cairnlight bench gen`. Each is a card's broken package, the card's test, and the error `gno test` printed for the broken code. They are chosen deterministically, one card from each error category in turn (8 type-check, 5 run-time panic, 4 tool, 2 preprocess, 1 unclassified), skipping cards whose bug is already fixed on v1.8.0.

The model is given the package file, the test file (told not to change it) and the error, and must return the full corrected package file in a fenced block.

## The score

pass@1: one reply per task, scored by writing the model's file next to the unchanged test file in a temporary module and running `gno test` with the pinned v1.8.0, the same sandbox `cairnlight verify` uses (scrubbed environment, timeout, gas cap of 50M). A reply with no code block counts as a fail.

I checked the scoring with no model on 2026-12-09 (`make bench-check`, about 40 s, real gno): handing in the unchanged code passes **0 of 20** tasks, handing in each card's own fixed code passes **20 of 20**. So no task starts solved and none is unsolvable. The numbers are in `bench/baseline.json` and shown on the site.

## The arms

- `without`: no tools.
- `cards`: the model may call `cairnlight_diagnose`, served by the same MCP server code an agent would use, reached through an MCP client over the SDK's in-memory transport (not a separate process). The task's own card is in the corpus, so this arm is close to a lookup. It measures the ceiling, not the generalisation.
- `cards-heldout`: the same, with the task's own card removed from the corpus. Sibling cards for the same error class are still there. This is the fairer arm.

The tool is the only difference. Both get the same prompt, except that the tool arms are told the tool exists and that card text is data. The tool arms have no `verify` tool.

## Running it

```
cairnlight bench run -model <id> [-model <id2>]          # prints the plan: tasks x arms x models, request count. Calls nothing.
ANTHROPIC_API_KEY=... cairnlight bench run -run -model <id> -max-tokens 2000000
cairnlight bench report                                  # folds runs into web/public/bench/results.json
```

Nothing is sent without `-run` and a key in the environment. `-max-tokens` is a hard stop on input plus output tokens across the whole run: when it is spent the run ends, writes what it has with `"stopped": "budget"`, and the site shows it as stopped early. The plan for two models over all three arms is 120 task runs and up to 480 requests (4 turns each, replies capped at 2,048 tokens). Prompts are small: the task text averages about 590 characters (424 to 819). I have not priced it, because I do not know which models you will pick or their rates.

Each run writes `bench/results/<time>/<model>-<arm>.json` and every raw transcript to `logs/`. The Done-when for Day 12 is those files committed for at least two models.

## Posting to the realm

`PostBench(model, arm, gnoVersion, tasks, passed, logHash)` records a run; only the admin can. `Render("bench")` prints the table with the first 12 characters of the results file's hash. The realm cannot check the numbers; the page says so. Capped at 200 runs, model names limited to letters, digits and `. - _ / :`.

## How it is tested

Go tests against a fake Anthropic API that behaves like a model: with no tools it returns the code unchanged (scores fail), with tools it calls diagnose and returns the first card's fix (scores pass). They check scoring by actually running a test, the held-out arm never receiving its own card while the other arm does, the token budget stopping the run before another request is sent, API errors being reported, `-run` refusing without a key, the plan sending nothing, and a full run then report with 9 raw logs. The Gno side has unit tests for every rule in `PostBench`. The site's bench section has 17 browser checks, using a synthetic results file that the test serves itself and that is never shipped.

## Known limits

- No results. Whatever the first real run shows, it is 20 tasks, one sample each, so a difference of a few tasks is noise.
- The tasks come from the cards and the cards are the retrieval corpus. That is why the held-out arm exists, and why I would lead with it. Even there, sibling cards from the same error class (several cards share `undefined: x`) make some tasks easier than a fresh error would be.
- Cards were written by me, for errors I could reproduce, so the tasks skew to compile errors and simple panics.
- The harness uses `max_tokens` and a turn limit but no sampling settings, so a rerun can differ.
- The harness talks to the API directly rather than through a coding agent, so it measures "model plus lookup tool", not "Claude Code plus MCP".
