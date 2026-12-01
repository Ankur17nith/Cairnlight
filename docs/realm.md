# The realm (v0)

`gno/r/cairnlight/v0` is the on-chain part: it stores fix cards and the
questions people ask, and nothing else yet. There is no proof logic in it.
Cards are drafts; attestations and the `proven` state arrive on Day 5.

Package path in the repo: `gno.land/r/cairnlight/cairnlight/v0`. The deploy
script rewrites that, and the `errfp` import, to the deployer's namespace.

## What a card and a question hold

A **card** is broken code, fixed code, a test, one or more errfp fingerprints, tags
and the Gno version the author wrote it against. Its `ContentHash` is the
SHA-256 of the three files, each length-prefixed, so moving a character from one
file to the next changes the hash. Day 5 attestations will sign that hash.

A **question** is an error somebody hit with no fix yet. The realm runs the raw
output through `errfp.Primary` and stores the normalized line and its hash, so
the form on the site and the command-line tool store the same thing. The
fingerprint class key (the template lookup) is worked out off-chain and passed in,
because the template table is too big to keep on-chain; the realm checks its shape
but not that it is right.

## Exported functions

| Function | Writes | Who may call it | Checked |
|---|---|---|---|
| `PostCard(cur, title, explanation, broken, fixed, test, fingerprints, tags, gnoVersion)` | yes | anyone | sizes, printable text, `broken != fixed`, 1 to 8 fingerprints starting `gno:`, tags `[a-z0-9-]`, version `vN.N.N` |
| `Ask(cur, title, body, errText, fingerprint, tags)` | yes | anyone | sizes, `errText` at most 512 bytes and must contain an error line |
| `LinkCard(cur, questionID, cardID)` | yes | the question's asker or the card's author | both exist, not linked twice, at most 20 links per question |
| `GetCard`, `GetQuestion` | no | anyone | return copies |
| `CardIDsFor/ByTag/ByAuthor`, `QuestionIDsFor/ByNorm/ByTag/ByAuthor` | no | anyone | limit clamped to 1..100, scan capped at 500 entries |
| `CardCount`, `QuestionCount`, `Render` | no | anyone | |

## Review against the Gno security notes

- **Identity.** Authors come only from `cur.Previous().Address()`, read in the
  three crossing functions and passed to unexported ones. Nothing a caller passes
  can name the author.
- **No state handed out.** No exported function returns a pointer into the
  stores or an `avl.Tree` (its `Set` and `Remove` are exported, so a returned tree
  would let any caller write as this realm). `GetCard` and `GetQuestion` copy the
  struct and its slices; there is a test that edits the copy and checks the store.
- **Panics.** A panic inside a crossing call cannot be recovered by the caller in
  Gno, so the crossing functions do no work themselves. That also made it possible
  to unit-test every rejection against the unexported functions. The filetests
  call the real entry points and check the error text.
- **Rendering.** `Render` prints two counts and fixed text. It writes nothing a
  caller typed, so there is nothing to inject. The pages that show card text
  (Day 6) will go through the sanitizer.
- **Unbounded growth.** Every string has a cap, lists have a cap, lookups scan at
  most 500 index entries. Nothing deletes, and nothing is stored per call that a
  caller can inflate beyond the caps.
- **`chain/runtime/unsafe`** is not used.

## Measured

From `gno test -v` on v1.8.0, which counts VM gas. These are the VM's numbers, not
a real transaction's, and a real call also pays for storage and signature
checks, which I have not been able to measure without a funded key.

- `PostCard` with a tiny card: 1.9M gas, and the filetest reports 6.5 KB of new
  storage for it. A card with three 4 KB files will use about that plus 12 KB.
- `Ask` runs errfp on the error: roughly 8M gas in the unit tests for a 3-line error with
  noise; it grows with the length (about 60k gas per byte, see `gno-port.md`), which is
  why `errText` is capped at 512 bytes.
- A block allows 3,000M gas, so none of these comes close.

## Known limits

- The class key on a question is trusted, not checked. Someone can file a
  question under a key that does not match its text. `NormHash` can't be faked,
  because the realm derives it, which is why the exact-match lookup exists.
- No spam control yet: anyone can post cards, and the only cost is gas. Rate
  limits and the verifier stake come on Day 5.
- Not deployed. The deploy script (`WHAT=realm`) is written and has not been
  run, since it needs a funded key and a namespace.
