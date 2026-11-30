# errfp inside Gno

Done 2026-11-30 (Day 3). The normalizer runs inside the Gno VM, checked against the Go version on 80 inputs. It is **not deployed yet**: that needs a funded key and a namespace from the owner (see `docs/deploy-onyx.md`).

## What runs on-chain, and what doesn't

On-chain: `Normalize`, `Lines`, `Primary` and `Hash`, 8.5 KB of source (8,512 bytes). Off-chain only: the template table (`templates_gen.go`, 136 KB, 135,693 bytes), the matcher and the class IDs.

I left the matcher out on purpose. The table is about sixteen times the size of the normalizer, packages are stored on-chain at a price per byte, and the matchers are compiled when the package initialises. I haven't measured what that would cost, and I didn't want to find out by deploying it. So the plan for the realm is: the command-line tool works out the class ID with the full matcher, and the realm stores that ID alongside the hash of the normalized first line. The chain doesn't check that the ID is the right class for the text. A verifier can recompute it off-chain and flag a card that lies; the hash is what stops the text being swapped afterwards.

## One source, two files

Go reads `.go` files and Gno reads `.gno` files, and `errfp.go` imports only `strings` and `crypto/sha256`, both of which Gno has. So `gno/p/errfp/v0/errfp.gno` is a byte-for-byte copy of `p/errfp/errfp.go`: no rewrite, no build tags. `TestGnoCopyIsTheGoSource` fails if the two ever differ, and `make gno-port` re-copies and re-runs everything.

## How parity is checked

The expected values in the Gno test (`parity_test.gno`, generated) are computed by the **Go** implementation. `gno test` then runs the **Gno VM** against them: `Normalize`, `Primary`, `Hash` of the primary line, and the number of lines. There are 80 cases: the 41 tuning outputs, the 17 held-out outputs, and 22 edge cases chosen to be where two implementations of the same idea tend to disagree (Windows paths, CRLF line endings, Unicode, nested and unterminated quotes, hex pointers, an input of a few kilobytes, text that is already normalized). All 80 agree.

A test that has never failed isn't proven, so I broke the Gno copy on purpose, twice, in a scratch directory:

- dropping the backslash-to-slash conversion fails the Windows edge cases and nothing else;
- swapping the nibbles in `Hash` fails every case.

The unmodified copy passes. Four filetests (`z_*_filetest.gno`) sit beside the package and double as documentation; I checked one fails when its expected output is wrong. A Go test (`TestGnoParityTableIsCurrent`) fails if the table is out of date.

One thing I got wrong first: I put the filetests in a `filetests/` subfolder. `gno test` doesn't discover them there, and run directly the folder fails to set up for lack of a `gnomod.toml`. The earlier "ok" was only the package test. They belong in the package directory.

## What it costs in gas

Measured in the Gno VM under `gno test` (gno v1.8.0), one call per test; a test that does nothing costs 605,541. The figures are for the call alone, with that subtracted. Gas inside `gno test` isn't identical to gas in a transaction, so read these as a guide to scale, not a fee quote.

| Call | Input | Before | After |
|---|---|---|---|
| `Hash` | 40 characters | 21.9k | 21.9k |
| `Primary` | one line, 87 bytes | 3.87M | 3.86M |
| `Primary` | typical 5-line output, 400 bytes | 22.6M | **12.1M** |
| `Primary` | one line of 646 bytes | 42.1M | 42.0M |
| `Normalize` | the same typical output | 22.7M | 20.9M |

"Before" and "after" bracket one change. `Primary` used to split the whole output and normalize every line even though it returns only the first; it now stops at the first error line. On a typical output that nearly halves the cost. Nothing else got cheaper, because on a single line the cost is the line itself.

How the cost of one line grows with its length (a line of plain words, `Primary`, after the change):

| Bytes | Gas | Per byte |
|---|---|---|
| 106 | 6.1M | 58k |
| 286 | 18.1M | 63k |
| 526 | 34.0M | 65k |
| 1,006 | 66.2M | 66k |
| 1,966 | 131.4M | 67k |

It is linear, at roughly 60k gas per byte (a short, path-heavy line came out at 44k).

For scale: onyx-1 allows 3,000,000,000 gas per block and 1 MB per transaction (read from `consensus_params` on 2026-11-30), so a typical `Primary` is about 0.4% of a block, and a 1 KB line (66M) is about 2.2%. That is fine for an occasional call and not fine to do on every read. The realm should cap how much error text it accepts (I'd start at 512 bytes, about 33M gas) and work on the first line only.

The change to `Primary` is safe because the original implementation is kept in the tests as an oracle. `TestLinesMatchTheReferenceOnEveryPrefix` compares the two on 24,183 inputs: every prefix of every corpus output, with Unix and Windows line endings.

## Not done, or not known

- Nothing is deployed, so "package visible on gnoweb with source" isn't met. The deploy script exists and is tested as far as it can be without a funded key.
- The storage deposit for deploying isn't known. The package is 8.5 KB, and the figure comes from the chain.
- Gas in a real transaction hasn't been measured, for the same reason.
- Nothing optimizes `normalizeLine` itself. The 44k gas per byte is mostly one-byte-at-a-time builder writes; there is room to improve it if the realm ends up calling it a lot.
