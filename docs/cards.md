# Cards

A card is a directory under `cards/` with a `card.toml` and the files it names. `cairnlight seed` reads them, runs each one, and can post the ones that are not on the chain yet.

```
cards/nil-map-write/
  card.toml     title, gno release, tags, explanation, file names
  broken.gno    the code that fails
  fixed.gno     the code that passes
  test.gno      the test, run against both (written to main_test.gno)
  err.txt       the error the broken code prints, captured from a real run
```

```toml
title = "assignment to entry in nil map"
gno = "v1.8.0"
tags = ["runtime", "panic"]
broken = "broken.gno"
fixed = "fixed.gno"
test = "test.gno"
error = "err.txt"
explanation = """
A map declared with var is nil, and writing to it panics. Create it with make first.
"""
```

`card.toml` is a small subset of TOML: strings, lists of strings and `"""` multi-line strings (literal, no escapes). Anything else is rejected, and so is an unknown key or a file name with a slash in it. The limits are the realm's (title 120 bytes, explanation 2,000, each file 4,096, error text 512, 8 tags), so a card the realm would refuse fails to load, not at post time.

## Adding a card

1. Write `broken.gno`, `fixed.gno` and `test.gno` and a `card.toml`. The test has to compile and pass against the fixed code. Against the broken code it only has to reach the error you want to document: if the test itself produces an earlier error, that is the error the card gets.
2. `cairnlight seed -capture <slug>` runs the broken code and writes `err.txt` from what `gno test` printed: the first error line on, machine paths removed, at most 512 bytes.
3. Look at `err.txt`. If it is not the error the title promises, fix the card. (Two of my first cards were wrong in exactly this way: the title said one thing and the first error was another.)
4. `cairnlight seed <slug>` (or `make cards-check` for all of them) runs the card. It passes when the broken code fails with the error in `err.txt`, and the fixed code passes under the gas cap.

## Proving and posting

```
cairnlight seed                    # prove every card on the local gno; exit 1 if any does not
cairnlight seed -export out.json   # also write the cards as the site's data
cairnlight seed -post -key <name>  # post the ones that are not on the chain yet
```

`-post` only runs after every card has proven. For each card it asks the realm for cards with the same normalized error and skips it if one has the same content hash, so running it twice posts nothing new. The realm allows 10 posts per 100 blocks per account; when that is hit, `seed` waits (`-retry-wait`, default 5 minutes, up to `-retries` times) and carries on, or with `-retry-wait 0` stops and says how far it got.

`make gate` runs `seed` over all of `cards/` on the pinned gno, so a card that stops proving fails the gate. That is the only continuous check at the moment: there is no CI job for it on GitHub, because that would need a gno build there and I have not set that up.

## The twenty cards

Run on gno v1.8.0 on 2026-12-06. Gas is what `gno test` reported for the fixed code.

| Card | Title | Class | Gas |
|---|---|---|---|
| `assign-to-constant` | cannot assign to a constant | `gno:typecheck:36a74435` | 351,419 |
| `avl-key-type` | avl.Tree takes string keys | `gno:typecheck:62290a8a` | 355,379 |
| `banker-needs-realm` | not enough arguments in call to banker.NewBanker | `gno:tool:e9d2f36b` | 373,603 |
| `crossing` | undefined: crossing | `gno:typecheck:1ba61c8e` | 356,042 |
| `declared-not-used` | declared and not used | `gno:typecheck:8603f54c` | 351,318 |
| `divide-by-zero` | division by zero | `gno:panic:3f099de7` | 354,920 |
| `emit-odd-attributes` | chain.Emit needs key/value pairs | `gno:panic:090fc758` | 354,140 |
| `goroutine` | goroutines are not permitted | `gno:unknown:a0109473` | 352,262 |
| `imported-not-used` | imported and not used | `gno:typecheck:c802055e` | 350,848 |
| `missing-return` | missing return | `gno:typecheck:7bfefcc4` | 350,843 |
| `nil-map-write` | assignment to entry in nil map | `gno:panic:1d43a896` | 357,849 |
| `origincaller` | undefined: runtime.OriginCaller | `gno:typecheck:1ba61c8e` | 355,905 |
| `os-getenv` | undefined: os.Getenv | `gno:typecheck:1ba61c8e` | 350,960 |
| `previousrealm-missing` | undefined: runtime.PreviousRealm | `gno:typecheck:1ba61c8e` | 366,306 |
| `realm-param-name` | realm parameter must be named cur | `gno:preprocess:d386067e` | 356,042 |
| `redeclared` | function redeclared in this block | `gno:tool:84d526e0` | 350,747 |
| `std-import` | package std is not in std | `gno:tool:a01b1091` | 364,134 |
| `time-sleep` | undefined: time.Sleep | `gno:typecheck:1ba61c8e` | 350,574 |
| `too-many-arguments` | too many arguments in call | `gno:tool:e9d2f36b` | 351,662 |
| `type-mismatch` | cannot use an untyped number as a string | `gno:typecheck:62290a8a` | 350,810 |

Eleven are type-check errors, four are classed as tool errors (the `std` import, two argument-count errors and a redeclaration), three are run-time panics, one is a preprocess error and one is the goroutine card, whose message errfp files as unknown.

## Known limits

- These are not "real breakages from users". I wrote each broken file to produce one specific error and checked the output; some mirror what I hit porting the proof of concept (`std`, `crossing`, `OriginCaller`, `PreviousRealm`, the banker), others are ordinary compile errors that anyone new to Gno meets. The plan's list also names MaxSend and the package-name rule; those are not in yet because I could not reproduce them as a single-file card, and I would rather leave them out than invent them.
- A card is one package file plus one test file, run as `gno.land/r/verify/card`. Errors that depend on the module path or a second file cannot be a card yet.
- Several cards share a class (`gno:typecheck:1ba61c8e` is "undefined: x" for every x). The subject separates them on the chain; the class page lists them together.
- Nothing is posted yet. The numbers above are from a development machine, not attestations.
