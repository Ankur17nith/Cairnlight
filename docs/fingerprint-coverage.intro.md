# How well do the templates cover real errors?

Measured 2026-11-30 (Day 2). Everything below is reproducible with `make coverage`. The tables further down are generated; this part is written by hand, because how the numbers were arrived at matters as much as the numbers.

## What is being measured

The matcher turns a raw `gno` error into a stable ID by finding the template (a format string such as `undefined: %s`) the message came from. Templates are extracted from source: Gno's own packages for its errors, and Go's `go/types`, `go/parser` and `go/scanner` for the type-checker errors that Gno reuses unchanged. A few messages can't be recovered from source and are listed by hand in `p/errfp/supplement.go`, each with the reason.

A message ends up in one of three buckets:

- **template**: it matched an extracted (or supplemented) template;
- **rule**: a built-in rule claimed it. Two exist: a failing test (`--- FAIL: …`), and a `panic:` whose text is in no template, which is the program's own message;
- **fallback**: nothing fit; the ID is derived from the normalized line itself, so the same message still gets the same ID.

## Two sets, and why

- **Tuning set** (41 outputs, `testdata/corpus`): written first, and used while building the matcher. It was run, the misses were read, and the matcher was changed to fix them. A good score here proves little.
- **Held-out set** (17 outputs, `testdata/heldout`): 18 new broken realms written *after* the matcher was frozen, one of which turned out to be valid code. Ordinary mistakes: wrong return counts, mismatched types, missing methods, a `break` outside a loop. They were not used to tune anything.

## What happened

**Tuning set.** The first run classified 29 of 41 (71%): 28 by template and 1 by the failing-test rule. The other 12 fell back. Four causes, handled differently:

1. `undefined: %s` was missed six times: its template existed, but my "specific enough" test counted characters and the template had one too few. I changed the test to count letters.
2. Four `open …: no such file or directory` errors are operating-system text that appears in no format string. Added to the supplement list.
3. One parser message (`expected '}', found 'EOF'`) is assembled across several statements. Supplement.
4. One `panic: boom` is the program's own text, so it has no template. It became the "custom panic" rule.

After those, the tuning set is fully covered. That is expected, since it is the data I tuned on.

**Held-out set, first run** (matcher frozen): all 17 were classified, but reading each result showed this was less good than it looked:

- 15 matched a template and 2 were claimed by the catch-all "custom panic" rule.
- One of those two was a **real miss**: a failed type assertion (`int is not of type string`) is a VM runtime panic, and the catch-all hid it.
- One template matched, but was garbled (`%vcannot call %s: %s`).

Both came from the extractor, not the matcher. The VM builds that panic text in a local variable before raising it (`ex := fmt.Sprintf(...)`, then `typedRuntimeError(ex)`), and go/types builds `invalidOp+"cannot call %s: %s"` from a constant. I made the extractor resolve package-level string constants and local string variables, with tests, and regenerated the templates (2,350 → 2,367).

**Held-out set, after those two fixes:** 16 of 17 by template, 1 by rule (the genuine program panic), none fell back. Because I changed things after seeing the held-out results, this set is no longer fully untouched. The honest first-contact number is 15 of 17.

## What these numbers do not say

- **A match is not a guarantee the class is right.** I read every held-out match. All are the message I would expect, but several are broad on purpose: `undefined: %s` covers any undefined name, and `cannot use %s as %s value in %s` covers ordinary type mismatches and a constant overflow alike. The **subject** (the text the variable parts held) is what tells them apart, and with templates that have several variable parts it can get long and full of the user's own names.
- **The sample is small and skewed.** 58 outputs, almost all compile-time errors from one tool. Errors that happen at deploy time, transaction errors from the chain, and runtime panics in realm code are under-represented. Treat these figures as "it works on the common compile errors", not as a coverage guarantee.
- **IDs depend on the template text.** When a Gno release rewords a message, the ID changes. That is intended: it is what the drift report will show. It also means IDs are only comparable within one release.
- **Templates only cover messages written as format strings in source.** Anything assembled at run time in more complicated ways is missing until it is found and added to the supplement.
