# Benchmark method

How [Cairnlight-Bench](bench.md) is meant to be read once it has results. [`bench.md`](bench.md) says how to run it; this page says what a result would and would not show. I wrote it before any model run, so I cannot adjust it to a result I like.

## The question

Does a model write working Gno more often when it can look an error up in a proven card? "Working" means `gno test` passes on its fix with the test file unchanged.

## What is compared

Three arms on the same 20 tasks and the same prompt, one reply per task, pass@1:

- `without`: no tools.
- `cards`: the diagnose tool, with the task's own card in the corpus. This is close to a lookup, so it shows the ceiling and nothing about a new error.
- `cards-heldout`: the diagnose tool with that card removed. **This is the number I would lead with.**

The tool is the only difference between arms.

## How I will report it

1. Each arm's passes out of 20, for each model, with the date and the Gno release. No rounding to percentages that imply more precision than 20 tasks have.
2. For `without` against `cards-heldout`: how many tasks went from fail to pass, and how many from pass to fail. Both counts. A tool that fixes three tasks and breaks two is worth less than "+1" suggests.
3. The raw transcripts, committed with the results file and its hash.
4. Runs stopped by the token budget are shown as stopped early and are not averaged in.

## What would count as a result

With 20 tasks and one sample each, a difference of three tasks is 15 points and well inside the noise of a model that answers differently on a rerun. I will not call anything a win under about six net tasks, and a win on `cards` alone is not one, because that arm contains each task's answer. I will say so if the result is flat or negative.

## Threats to validity

| Threat | Why it matters | What I did |
|---|---|---|
| The tasks come from the cards and the cards are the corpus | A model could look the answer up rather than reason about it | The held-out arm removes the task's own card |
| Sibling cards in the same error class | Several cards share `undefined: x`, so some held-out tasks are easier than a fresh error would be | Not fixed. Stated. |
| I wrote the cards | They skew to errors I could reproduce: compile errors and simple panics | Not fixed. Stated. |
| Model may have trained on the Gno repository | It could already know some fixes | Not controllable here. It would show up as a high `without` score. |
| Sampling | A rerun can differ | One sample per task, no sampling settings pinned. A repeat run would be the first improvement. |
| The harness is not a coding agent | It measures "model plus a lookup tool", not any product | Stated. |
| Scoring leakage | A model could change the test | The test file is the unchanged one, and the model returns only the package file. |

## Before any result exists

The scoring itself was checked without a model on 2026-12-09: the unchanged code passes 0 of 20 and each card's own fix passes 20 of 20. That shows no task starts solved and none is impossible. It says nothing about models.

## What I would do with more time

Repeat each task several times and report the pass rate with an interval; add errors that are not in any card; add a prompt-injection task, since card text is untrusted input and the tool arm is where it would land.
