# Demo video script (2:49)

Made 2026-12-17. The order follows the films I looked at before writing it: the problem first, then how it works, then the product doing the thing, then what is measured and what is not done.

`scene` = drawn in `scenes/scenes.html`. `site` = the real site, recorded frame by frame from the Pages build. `recording` = my own screen recording, cropped.

| # | Seconds | On screen | Narration |
|---|---|---|---|
| 1 | 17.0 | scene `problem`: `gno test .` on `poc/broken` with Gno v1.8.0, the real error boxed. Then what it does not say (std was split into `chain`, `chain/runtime`, `chain/banker`) and what old answers still say (`std.PrevRealm().Addr()`, struck out). | Gno moves fast. Run code written for the last release, and you get this. It doesn't tell you the standard library was split into new chain packages. Old tutorials, forum answers, and most AI assistants still give you the old answer. |
| 2 | 6.0 | scene `stale`: three sources of advice, each stamped STALE. | Advice goes stale within a release or two. And nothing tells you which fix still works. |
| 3 | 12.6 | scene `title`: the logo builds dot by dot, the name, the line, the meaning of "cairn". | This is Cairnlight: a registry of error fixes for Gno, where a fix has to be run before it counts. A cairn is the stack of stones a hiker leaves, to say: this way is safe. |
| 4 | 21.4 | scene `how`: fingerprint, card, prove, settle, each column arriving with its words. | Here's how it works. The raw error is fingerprinted into a stable ID, with paths and line numbers stripped out. A card under that ID holds broken code, fixed code, and a test. Two other accounts run it, and each one stakes tokens on the result. If they disagree, the majority takes the loser's stake. |
| 5 | 6.0 | site: the hero; the error typed into the lookup and its card shown. | This is the live site. Paste an error, and you get a fix that was actually run. |
| 6 | 9.0 | site: Browse by error, the nine classes. | Every error gets a class and a stable fingerprint, so the same mistake finds the same card, whatever file or line it came from. |
| 7 | 9.2 | site: How a fix gets proven, the five steps. | A fix only counts when the broken code reproduces the error, and the fixed code passes, checked by verifiers who are not the author. |
| 8 | 15.4 | site: the drift slider moved from v1.7.1 to v1.8.0; four rows turn to "bug is gone". | When a new release ships, every card runs again. Between v1.7.1 and v1.8.0, four of 35 cards stopped reproducing, because the release fixed the bug. They're shown as gone, not silently kept. |
| 9 | 12.7 | recording: the Ask form on the live site, Adena approving, "Transaction Submitted", the site's "Sent. Transaction eb6f29d…8397". | Stuck on an error nobody has covered? Ask on chain. This is a real question, sent from the live site with the Adena wallet, to the realm on the onyx-1 test network. |
| 10 | 6.0 | recording: `gnokey query vm/qrender` against onyx-1: 33 cards, 0 proven, 1 question. | Reading the realm back from the chain: 33 cards, and that one question. |
| 11 | 12.2 | scene `cli`: `gno test . 2>&1 \| cairnlight why` against the realm on onyx-1, with its real output; the three MCP tools. | From your terminal, pipe a failing test into the cairnlight command. AI coding agents get the same lookup over MCP, with proven cards only, by default. |
| 12 | 13.7 | site: the bench section, 19 of 20 in both arms, and its smoke-test note. | Do the cards actually help a model? I ran a first benchmark on one open model: 19 of 20 tasks, with and without the cards. No difference shown yet, and I'd rather say that than invent one. |
| 13 | 12.2 | scene `numbers`: 36, 33, 350+, pull. | 36 cards reproduce and pass on v1.8.0. More than 350 tests run on every commit, and every payout is pulled, never pushed. |
| 14 | 13.0 | scene `limits`: the three things that are not done. | What's not done yet: no card is proven on chain, because that needs two outside verifiers. The site still reads local cards. And two accounts agreeing is not proof of honesty. |
| 15 | 8.0 | scene `close`: the name, the line, the site, the code and the realm path. | Cairnlight. Fixes that were run, not guessed. |

## What was changed in the recordings

- Both recordings are cropped to the page or the terminal: no browser tabs, address bar, dock, clock or system notifications.
- The terminal prompt's user and host name are painted over; `~/Cairnlight$` is left.
- The page header, which shows the wallet's short address, is cropped out of the Adena recording.
- In the Adena recording, the paragraph above the form was the old text ("Posting is off in this build because nothing is deployed on onyx-1"), which was wrong by then and is fixed on the site. It is painted over with the site's current text. Nothing about the transaction is changed: the form, the wallet panel and the transaction hash are as recorded. The recording is cut from 21 s to 12 s: 0 to 8.8 s and 10.0 to 13.4 s.

## Numbers in the narration

| Said | Source |
|---|---|
| 4 of 35 cards stopped reproducing between v1.7.1 and v1.8.0 | `docs/cards.md`, measured 2026-12-07 |
| 33 cards and 1 question on the realm | the `gnokey query` in shot 10, 2026-12-17 |
| 19 of 20, with and without cards | `bench/results/20261217-164552/` |
| 36 cards reproduce and pass on v1.8.0 | `make cards-check` |
| more than 350 tests | 135 Go, 84 realm unit tests, 9 filetests, 132 site tests (README) |
