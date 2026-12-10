# The realm (v0)

`gno/r/cairnlight/v0` is the on-chain part: it stores fix cards and the
questions people ask, and runs the protocol that decides whether a card is
proven (attestations, stakes, votes, reputation).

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
| `Attest(cur, card, hash, version, reproduces, passes, gas)` | yes, takes the attached ugnot | any account, called directly | hash matches the card, target version, not the author, once per version, stake at least 1,000,000 ugnot, no verdict yet |
| `Retract(cur, attestationID)` | yes | the verifier | still pending |
| `Withdraw(cur)` | yes, sends coins | anyone with a balance | balance above zero; zeroed before sending |
| `Vote(cur, card, up)` | yes | anyone but the card's author | one vote each, rate limited |
| `Accept(cur, question, card)` | yes | the asker | card linked, nothing accepted yet |
| `SetTargetVersion(cur, version)` | yes | the admin only | version format |
| `FundBounty(cur, fingerprint)` | yes, takes the attached ugnot | any account, called directly | ugnot only, at least 1,000,000, valid fingerprint, no proven card on it yet, at most 50 funders, rate limited |
| `RefundBounty(cur, bountyID)` | yes (credits, `Withdraw` sends) | a funder | expired (200,000 blocks after the first contribution), caller has money in it, not paid |
| `PostRuns(cur, release, rows)` | yes | the admin only | release name, at most 50 `cardID:verdict:gas` rows, all checked before any is written |
| `PostBench(cur, model, arm, gnoVersion, tasks, passed, logHash)` | yes | the admin only | model name charset and length, arm in without/cards/cards-heldout, 1 to 1,000 tasks, passed within range, logHash 64 hex or empty, at most 200 runs |
| `GetBenchRun`, `BenchRuns` | no | anyone | return copies |
| `GetBounty`, `BountyShare`, `OpenBounties`, `GetRun`, `Releases`, `Drift` | no | anyone | return copies |
| `GetAttestation`, `AttestationIDsFor`, `Claimable`, `Reputation`, `IsProven`, `TargetVersion` | no | anyone | |
| `GetCard`, `GetQuestion` | no | anyone | return copies |
| `CardIDsFor/ByTag/ByAuthor`, `QuestionIDsFor/ByNorm/ByTag/ByAuthor` | no | anyone | limit clamped to 1..100, scan capped at 500 entries |
| `CardJSON(id)`, `LookupJSON(errText)`, `KeyJSON(key)` | no | anyone | JSON for the command line ([`cli.md`](cli.md)); hand-built with full escaping, lists capped at 20 |
| `CardCount`, `QuestionCount`, `Render` | no | anyone | |

## Pages

`Render` serves these in gnoweb (path inside the realm):

| Path | Shows |
|---|---|
| (home) | a search form, counts, the five newest cards, the five newest unanswered questions |
| `card/<id>` | one card: status, the error it fixes, explanation, broken and fixed code, the test, the attestation table, the keys it is filed under |
| `err/<fingerprint>` | cards and questions filed under an errfp key (a class key also lists its subjects), paged by 10 |
| `search?q=` | a fingerprint (`gno:...`), a tag, or a pasted error |
| `u/<address>` | reputation, cards and questions of one account |
| `unanswered` | questions with no linked card, paged |
| `bench` | Cairnlight-Bench runs, with a note that the admin posts them |
| `bounties` | open proof-bounties; a fingerprint's `err/` page also shows its bounty |
| `drift/<a>..<b>` | cards whose verdict differs between two releases, with gas; names are checked before use |

A pasted error is normalized on-chain exactly as `Ask` does it (paths, line
numbers, addresses and durations removed) and looked up against the cards whose
author called `AttachError` and against the cards linked to questions with the
same normalized error. One match shows the whole card on the search page; several
show a list. The search form is a `<gno-form path="search">`; gnoweb turns it into
a POST that lands on `:search?q=...`.

What is rendered from user text goes through `sanitize.InlineText` (titles,
fingerprints, versions) or `sanitize.Block` (explanations). Code is put in a
fenced block whose fence is longer than any run of backticks inside it. The
search box's value is HTML-escaped by hand, since the form is built as HTML.
Paths are parsed to numbers before use and never echoed back.

## The proof protocol

A verifier runs a card's broken code, fixed code and test on a Gno release and
calls `Attest(card, contentHash, gnoVersion, reproduces, passes, gasUsed)` with
at least 1 GNOT (1,000,000 ugnot) attached. The coins are the **stake**.

- The hash must equal the card's `ContentHash`, so an attestation is about the
  exact files that were posted. The version must equal the realm's
  `TargetVersion` (v1.8.0 until the admin moves it).
- The card's author cannot attest. A verifier can attest a card once per
  version, and that slot stays used even if they retract.
- Two attestations from different verifiers that agree decide the card. Both
  positive (`reproduces && passes`) means **proven**; both negative means
  **disputed**. Whichever side reaches two first wins, and no more attestations
  are taken for that version.
- The losing side's stakes are split among the winners, with the remainder to
  the earliest. Winners also get their own stake back. Losers get nothing.
- Nothing sends coins during a verdict. Stakes and winnings go to a claimable
  balance and the owner takes them with `Withdraw`, which zeroes the balance
  before the transfer. `held` tracks every ugnot taken in and not yet paid out;
  a test checks that pending stakes plus claimable balances always equal it.
- `Retract` returns the stake of a still-pending attestation.
- `Vote` (up or down, one per address, changeable) and `Accept` (the asker marks
  a linked card as the answer) are opinions and reputation. They never change a
  card's status.
- `Reputation` is +1 for a confirmed attestation, +1 for a proven card's author
  and for an accepted answer (not your own), -1 for a slashed attestation.
- Rate limits: per address, per 100 blocks: 10 `PostCard`, 10 `Ask`, 20
  `Attest`, 30 `Vote`.

`Attest` insists on `cur.Previous().IsUserCall()`. Through another realm or a
script run by an account, the coins attached to the transaction may not have
reached this realm, and the stake would be a number with nothing behind it. A
script-run attempt is refused in `gno/integration/proof_flow.txtar.head`.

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
- **`chain/runtime/unsafe`** is used in two places: `unsafe.OriginSend()` in
  `Attest`, behind the `IsUserCall` guard above, and `unsafe.CurrentRealm()` in
  `Render`, only to read the realm's own path for links. Identity still comes from
  `cur.Previous()` everywhere.
- **Pull payments.** The verdict path moves no coins, so a recipient that fails
  cannot block a verdict. `Withdraw` zeroes the balance first.

## Proof-bounties

Anyone locks GNOT on an exact fingerprint with `FundBounty`; others can top it up. When a card listing that fingerprint becomes proven, `settle` calls `releaseBounties` in the same transaction: half of the pot (plus the indivisible remainder) goes to the card's author and the rest is split equally between the verifiers who proved it. Nobody triggers it and there is no admin path to the money.

- Payments are pulls. Release and refund only add to `claimable`; `Withdraw` sends. `held` counts bounty money from the moment it is locked, and a test checks that pending stakes, claimable balances and open bounties always add up to `held`.
- The bounty is marked paid before anyone is credited, so a second proof cannot pay it again, and a later bounty cannot be opened on a fingerprint that already has a proven card.
- It expires 200,000 blocks after the first contribution. A top-up does not move the expiry, because otherwise a dust top-up could keep money locked forever. After expiry nothing is released; each funder takes back their own part with `RefundBounty`, and when the last part is out a new bounty can start.
- Dust: contributions under 1,000,000 ugnot are refused, and a bounty has at most 50 funders so it stays cheap to refund.
- It matches the fingerprint string exactly. A bounty on `gno:typecheck:1ba61c8e/crossing` is not released by a card filed under the class alone.

## Hunter agents

`RegisterAgent(name)` flags the caller as a program, once per address. The flag is self-declared, so every page says "declared"; the realm cannot tell a bot from a person. What it can count is the record: cards the address posted, how many were proven by two other verifiers, and the bounty author share it was paid. These come from the normal settlement path, so an agent gets no shortcut: it earns only when independent verifiers prove its card. `Render("bench")` lists agents under the benchmark table. `BountiesJSON(limit)` and `AgentJSON(addr)` give the CLI parseable reads. Up to 100 agents, names 1 to 40 bytes.

## Measured

Gas and storage deposit per call, from a local node, are in [`measurements.md`](measurements.md).

From `gno test -v` on v1.8.0, which counts VM gas. These are the VM's numbers, not
a real transaction's, and a real call also pays for storage and signature
checks, which I have not been able to measure without a funded key.

- `PostCard` with a tiny card: 1.9M gas, and the filetest reports 6.5 KB of new
  storage for it. A card with three 4 KB files will use about that plus 12 KB.
- `Ask` runs errfp on the error: roughly 8M gas in the unit tests for a 3-line error with
  noise; it grows with the length (about 60k gas per byte, see `gno-port.md`), which is
  why `errText` is capped at 512 bytes.
- A block allows 3,000M gas, so none of these comes close.

## How it is tested

- `gno test`: unit tests for every rule above, including the attack cases (self
  attestation, wrong hash, stale version, replay after retracting, a late
  attestation after a verdict, a stake below the minimum), the stake arithmetic
  and the conservation check. I broke the code five ways (no self check, no hash
  check, no slashing, no `held` accounting, no replay check) and each break made
  at least one test fail.
- `gno/integration/bounty_flow.txtar.head`: two accounts lock money on one fingerprint, a script-run attempt and bad amounts are refused, a refund before expiry is refused, two verifiers prove the card, the author and verifiers are credited 3,000,000 and 2,500,000 ugnot each, a paid bounty cannot be refunded, a solved fingerprint takes no new bounty and `Withdraw` pays once.
- `gno/integration/proof_flow.txtar.head`, run by `scripts/gno-integration.sh` on
  an in-memory gno.land node from the pinned checkout: a real account posts a
  card, is refused without a stake, as the author and with a wrong hash, two
  other accounts attest and the card is proven, a script-run attempt is refused,
  a late attestation is refused, and `Withdraw` pays the stake out once and
  refuses the second time. Removing the `IsUserCall` guard makes it fail.

## Known limits

- Bounties do not stop a funder from also writing the card and running the verifiers from other accounts, which only moves their own money around. It is not theft, but it means a bounty is only as meaningful as the verifiers are independent (see the collusion note below).
- Expiry refunds are covered by unit tests only. The local node cannot skip 200,000 blocks, so the account-level script checks funding, release, the refusal to refund a paid bounty and `Withdraw`, not the expiry path.
- `PostRuns` is centralized: the admin posts what `cairnlight matrix` measured. The realm cannot check it.

- Pasting an error finds a card only when its normalized text is identical. The
  normalizer keeps identifiers, so `declared and not used: total` and
  `declared and not used: count` are different errors on-chain. Matching the
  whole class needs the template table, which is off-chain; the CLI and site
  will do that (Day 7 and later) and search by the class key.
- `AttachError` is a claim by the card's author, and the error text is not
  inside the content hash, so attestations do not cover it.
- The class key on a question is trusted, not checked. Someone can file a
  question under a key that does not match its text. `NormHash` can't be faked,
  because the realm derives it, which is why the exact-match lookup exists.
- Collusion is not prevented. Two addresses controlled by one person can prove a
  bad card, and the stake only makes each address cost 1 GNOT. A single honest
  verifier who attests first and is then outvoted by two colluders is slashed.
  The rule favours speed over care: the first two matching attestations decide.
- The rate limits are per address, so many addresses are not slowed at all.
- There is no check that an account is a registered name (`r/sys/users`); I did
  not wire that in. Identity is the address.
- The admin (the deployer) can change `TargetVersion`. Nothing else is privileged.
- Whether a verifier really ran the code is not checked on-chain. The protocol
  trusts two independent reports, not a proof of execution.
- Not deployed on onyx-1: the deploy script (`WHAT=realm`) is written and has
  not been run, since it needs a funded key and a namespace. The local node run
  uses a test genesis, not the testnet's rules for fees or storage deposits.
