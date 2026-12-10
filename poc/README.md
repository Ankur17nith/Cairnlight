# Proof of concept

Three versions of one tiny realm (a tip jar), kept as the first real evidence for the problem Cairnlight addresses. Run with the pinned Gno v1.8.0 (`make toolchain`, then `.tools/bin/gno test .` inside each directory).

| Directory | Code | Result |
|---|---|---|
| `broken/` | `import "std"`, `std.GetOrigCaller()`, `std.PrevRealm().Addr()`, `crossing()` | `package std is not in std (…/gnovm/stdlibs/std)`, `FAIL [setup failed]` |
| `broken2/` | modern imports, old `crossing()` | `gno lint`: `undefined: crossing (code=gnoTypeCheckError)` |
| `fixed/` | `import "chain/runtime/unsafe"`, `unsafe.OriginCaller()`, `func Tip(cur realm)`, `cur.Previous().Address()`, the test calls `Tip(cross(cur))` | `--- PASS: TestTip`, 364,134 gas, about 1.2 s |

`gnovm_error_templates.txt` is a rough first extraction of 730 message templates from the Gno VM sources. The real extractor is `cmd/gen-templates`, which produces the 2,367 templates in `data/templates.json`; this file is kept only as the starting point.

`scripts/repair-loop.sh poc/broken` runs the repair loop on `broken/`: it takes two rounds, one error in the package and a different one in its test.
