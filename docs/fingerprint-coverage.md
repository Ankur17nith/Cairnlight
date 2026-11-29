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

## Tuning set

Templates: gno v1.8.0, go1.25.9. Corpus: 41 real outputs from gno v1.8.0. Only the first error line of each output is classified.

**39 of 41 (95%) matched an extracted template.** Classified by a built-in rule (a failing test, or a panic message that is the program's own): 2. Fell back to an ID derived from the normalized line, so the same message still gets the same ID: 0.

Matched by source: gno 14, goparser 1, goscanner 1, gotypes 19, os 4,

| case | category | by | ID | template or line |
|---|---|---|---|---|
| 01-std-import | tool | template | `gno:tool:a01b1091` | `package %s is not in std (%s)` |
| 02-std-origcaller | unknown | template | `gno:unknown:81fe908b` | `open %s: no such file or directory` |
| 03-old-crossing-call | typecheck | template | `gno:typecheck:1ba61c8e` | `undefined: %s` |
| 04-old-cross-in-test | typecheck | template | `gno:typecheck:d30cf1c7` | `cannot use %s as %s value in %s: %s` |
| 05-runtime-origincaller-missing | typecheck | template | `gno:typecheck:1ba61c8e` | `undefined: %s` |
| 06-runtime-previousrealm-missing | typecheck | template | `gno:typecheck:1ba61c8e` | `undefined: %s` |
| 07-banker-missing-realm-arg | tool | template | `gno:tool:e9d2f36b` | `%s arguments in call to %s` |
| 08-bad-cur-name | preprocess | template | `gno:preprocess:d386067e` | `a crossing function's first realm argument must have name `cur`` |
| 10-cross-undefined-cur | typecheck | template | `gno:typecheck:1ba61c8e` | `undefined: %s` |
| 11-bad-cur-name-in-helper | preprocess | template | `gno:preprocess:d386067e` | `a crossing function's first realm argument must have name `cur`` |
| 12-cross-noncrossing-func | tool | template | `gno:tool:e9d2f36b` | `%s arguments in call to %s` |
| 14-package-name-mismatch | package | template | `gno:package:835edbd3` | `package name %q does not match path element %q` |
| 15-missing-gnomod | tool | template | `gno:tool:a784ca82` | `gnowork.toml file not found in current or any parent directory and gnomod.toml doesn't exists in current directory` |
| 16-bad-gno-version | panic | template | `gno:panic:c7f962da` | `unsupported gno version %v in package %v` |
| 17-unknown-import | unknown | template | `gno:unknown:81fe908b` | `open %s: no such file or directory` |
| 18-import-cycle-self | preprocess | template | `gno:preprocess:b5c57c57` | `import cycle detected: %q (through %v)` |
| 19-import-os | import | template | `gno:import:099cad24` | `could not import %s (%s)` |
| 20-import-net-http | unknown | template | `gno:unknown:81fe908b` | `open %s: no such file or directory` |
| 21-import-reflect | unknown | template | `gno:unknown:81fe908b` | `open %s: no such file or directory` |
| 22-goroutine | unknown | template | `gno:unknown:a0109473` | `goroutines are not permitted` |
| 23-select-statement | unknown | template | `gno:unknown:51d77c10` | `channels are not permitted` |
| 24-time-sleep | typecheck | template | `gno:typecheck:1ba61c8e` | `undefined: %s` |
| 25-undefined-identifier | typecheck | template | `gno:typecheck:1ba61c8e` | `undefined: %s` |
| 26-unused-variable | typecheck | template | `gno:typecheck:8603f54c` | `declared and not used: %s` |
| 27-unused-import | typecheck | template | `gno:typecheck:c802055e` | `%q imported and not used` |
| 28-type-mismatch | typecheck | template | `gno:typecheck:62290a8a` | `cannot use %s as %s value in %s` |
| 29-missing-return | typecheck | template | `gno:typecheck:7bfefcc4` | `missing return` |
| 30-too-many-arguments | tool | template | `gno:tool:e9d2f36b` | `%s arguments in call to %s` |
| 31-assign-to-constant | typecheck | template | `gno:typecheck:36a74435` | `cannot assign to %s (neither addressable nor a map index expression)` |
| 32-duplicate-declaration | tool | template | `gno:tool:84d526e0` | `%s redeclared in this block` |
| 33-syntax-missing-brace | parse | template | `gno:parse:5bf85b13` | `expected %v, found %v` |
| 34-syntax-unterminated-string | parse | template | `gno:parse:12b43e37` | `string literal not terminated` |
| 35-unexported-field-access | typecheck | template | `gno:typecheck:947dd396` | `%s.%s undefined (%s)` |
| 36-avl-wrong-key-type | typecheck | template | `gno:typecheck:62290a8a` | `cannot use %s as %s value in %s` |
| 37-test-assertion-fails | test | rule | `gno:test:failed` | `--- FAIL: %s (%s)` |
| 38-panic-custom | panic | rule | `gno:panic:custom` | `panic: %s` |
| 39-nil-map-write | panic | template | `gno:panic:1d43a896` | `runtime error: uninitialized map index` |
| 40-index-out-of-range | panic | template | `gno:panic:91aa5a83` | `runtime error: slice index out of bounds: %d (len=%d)` |
| 41-nil-pointer | panic | template | `gno:panic:675ae456` | `runtime error: nil pointer dereference` |
| 42-divide-by-zero | panic | template | `gno:panic:3f099de7` | `runtime error: division by zero` |
| 43-emit-odd-attrs | panic | template | `gno:panic:090fc758` | `cannot pair attributes due to odd count` |

Cases that share an ID (same class of error):

- `gno:preprocess:d386067e`: 08-bad-cur-name, 11-bad-cur-name-in-helper
- `gno:tool:e9d2f36b`: 07-banker-missing-realm-arg, 12-cross-noncrossing-func, 30-too-many-arguments
- `gno:typecheck:1ba61c8e`: 03-old-crossing-call, 05-runtime-origincaller-missing, 06-runtime-previousrealm-missing, 10-cross-undefined-cur, 24-time-sleep, 25-undefined-identifier
- `gno:typecheck:62290a8a`: 28-type-mismatch, 36-avl-wrong-key-type
- `gno:unknown:81fe908b`: 02-std-origcaller, 17-unknown-import, 20-import-net-http, 21-import-reflect

## Held-out set

Templates: gno v1.8.0, go1.25.9. Corpus: 17 real outputs from gno v1.8.0. Only the first error line of each output is classified.

**16 of 17 (94%) matched an extracted template.** Classified by a built-in rule (a failing test, or a panic message that is the program's own): 1. Fell back to an ID derived from the normalized line, so the same message still gets the same ID: 0.

Matched by source: gno 4, gotypes 12,

| case | category | by | ID | template or line |
|---|---|---|---|---|
| 01-too-many-return-values | tool | template | `gno:tool:9a5333e5` | `%s return values` |
| 02-not-enough-return-values | tool | template | `gno:tool:9a5333e5` | `%s return values` |
| 03-mismatched-types | typecheck | template | `gno:typecheck:b09cb222` | `invalid operation: %v (mismatched types %v and %v)` |
| 04-undefined-method | typecheck | template | `gno:typecheck:947dd396` | `%s.%s undefined (%s)` |
| 05-non-boolean-condition | typecheck | template | `gno:typecheck:ec1811a0` | `non-boolean condition in if statement` |
| 06-break-outside-loop | typecheck | template | `gno:typecheck:61ab5c16` | `break not in for, switch, or select statement` |
| 07-constant-overflow | typecheck | template | `gno:typecheck:62290a8a` | `cannot use %s as %s value in %s` |
| 08-call-non-function | typecheck | template | `gno:typecheck:d3163f50` | `invalid operation: cannot call %s: %s` |
| 09-interface-not-implemented | typecheck | template | `gno:typecheck:d30cf1c7` | `cannot use %s as %s value in %s: %s` |
| 10-duplicate-case | typecheck | template | `gno:typecheck:79ceb334` | `duplicate case %s in expression switch` |
| 12-unused-label | typecheck | template | `gno:typecheck:09fdc612` | `label %s declared and not used` |
| 13-unknown-struct-field | typecheck | template | `gno:typecheck:94fd15a0` | `unknown field %s in struct literal of type %s` |
| 14-import-after-declaration | parse | template | `gno:parse:02259de9` | `imports must appear before other declarations` |
| 15-assign-to-string-index | typecheck | template | `gno:typecheck:36a74435` | `cannot assign to %s (neither addressable nor a map index expression)` |
| 16-type-assertion-fails | panic | template | `gno:panic:3cae6fcc` | `%s is not of type %s` |
| 17-panic-with-error-value | panic | rule | `gno:panic:custom` | `panic: %s` |
| 18-slice-bounds-out-of-range | panic | template | `gno:panic:116ae55d` | `runtime error: slice bounds out of range [%d:%d] with capacity %d` |

Cases that share an ID (same class of error):

- `gno:tool:9a5333e5`: 01-too-many-return-values, 02-not-enough-return-values
