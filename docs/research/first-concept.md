# Best idea: **Cairnlight**: answers for Gno builders, on-chain and findable

> Paste a Gno error, get a vetted answer. A Stack Overflow-style Q&A realm for Gno builders. Answers link to real on-chain code, it runs entirely in gnoweb with no custom frontend, and every answer is a public page that search engines and AI assistants can read.

Researched 2026-11-26. Every claim below is linked to its source.

---

## 1. The pain, from the people who will judge you

The judges are Gno.land team members. In April 2026 that team ran a developer-onboarding UX audit (issues #5458 to #5467). Cairnlight targets problems they wrote down themselves:

| Pain (their words) | Source | Status today |
|---|---|---|
| Q&A happens on Discord, where "messages are ephemeral and not indexed by search engines". Identical questions get asked repeatedly. There is no Discourse or StackExchange equivalent. GitHub Discussions has 16 threads with 0-1 comments. | [UX-8 #5466](https://github.com/gnolang/gno/issues/5466) | Handed to DevRel. "None moved" by the 2026-09-15 sync. Closed without a fix. |
| "Faucet incidents are discovered late through Discord complaints." | [UX-9 #5467](https://github.com/gnolang/gno/issues/5467) | Moved to #6278 |
| boards2, the flagship community app, is **empty on mainnet**: "Currently there are no boards." | [#6274](https://github.com/gnolang/gno/issues/6274) | Still empty on mainnet and onyx (2026-10-28) |
| Developers guess `gas-wanted` values, and error messages are raw and technical. The first deploy took a non-Go developer 2-3 hours. | [UX-2 #5460](https://github.com/gnolang/gno/issues/5460) | Partial. Gas UX moved to #6276. |
| Builders can't showcase what they ship, and "hackathon teams can't demo without custom frontends". `mdform` has **zero mentions in docs**. | [UX-5 #5463](https://github.com/gnolang/gno/issues/5463) | Partial |
| Upgrade strategies: "not started". Versioning docs: partial. | [UX-6 #5464](https://github.com/gnolang/gno/issues/5464) | Open |
| AI assistants confuse Gno with Go. A "GEO scoreboard" that grades how AI assistants answer Gno questions is **still open**. | [#5769](https://github.com/gnolang/gno/issues/5769) | Open |
| The live Discussions page: the Q&A category is nearly dead (0-5 comments per thread). | [Discussions](https://github.com/gnolang/gno/discussions) | — |

Pain Miner (the CLI from your repo, run live) found **0** Hacker News posts about "gno.land" in the last year. Gno knowledge is invisible on the open web, which confirms the "not indexed" pain from the outside.

## 2. Uniqueness check

| Checked against | Result |
|---|---|
| 22 current DoraHacks builds (your CSV) | No Q&A or knowledge realm. The closest is Erratabank (paid corrections to *guides*), which is a different object. |
| `gnolang/gno/examples` (all 124 packages and realms, cloned) | No Q&A, voting or accepted-answer realm. `boards2` is a threaded forum with no votes, accepted answers or error index, and it's empty. `p/moul/helplink` only builds call links. |
| awesome-gno | No Q&A app. |
| Crowded clusters to avoid | Escrow/bounty (6 builds), tavern/game (5), AI/MCP wrappers (6). Cairnlight is in none of them. |

## 3. Why Cairnlight can win, by judging criterion

| Criterion | Weight | How Cairnlight scores |
|---|---|---|
| Technical quality | 40% | A real realm with votes, accepted answers, an error-fingerprint index and reputation. Uses the current `cur realm` crossing syntax, `avl` storage and `r/sys/users` identity, with filetests. |
| User appeal | 20% | The 142 registered hackers have Gno questions **right now**, so they are users on day one. Runs in gnoweb with nothing to install. |
| Creativity | 20% | Error-fingerprint lookup, answers that cite on-chain code, and reputation other realms can read. Nothing like it exists on any chain's native UI. |
| Docs + demo | 20% | A natural 3-minute story: "I got this error → pasted it → answer in 5 seconds." |
| Retention prize | up to 3× | Unique users and transactions come from real asking, answering and voting. **Adoption**: other realms call `cairnlight.Reputation(addr)` or link "Ask about this realm". **Community**: the Q&A *is* the community. |

## 4. Product

### Core features (MVP)
1. **Ask / Answer / Vote / Accept**: Stack Overflow semantics. Score = upvotes − downvotes, and the asker accepts one answer.
2. **Error fingerprints (the killer feature)**: a question can carry the raw error text. The realm normalizes it (strips addresses, numbers, pkgpaths and line numbers) and hashes it to a fingerprint. `gno.land/r/<you>/cairnlight:err/<fp>` lists every question and answer for that error class.
   - A 30-line companion CLI `cairnlight why`, run as `gnokey maketx … 2>&1 | cairnlight why`, opens the right page. Not Gno code, but it's the "aha" in the demo.
3. **Answers cite on-chain code**: an answer may attach `pkgpath` references (`gno.land/p/nt/avl/v0`). These render as gnoweb source links, so readers can verify them. This is a Gno-only trick, since source is on-chain.
4. **Identity and anti-spam**: voting requires a name registered in `r/sys/users`, displayed via `users.ResolveAddress`. Rate limits are per address per block window.
5. **Zero-frontend UX** (verified, see section 9A): the error and search box is a plain `<gno-form path="search">`. The POST redirects to `Render("search?err=…")`, which works today with no wallet. Ask and Answer use `mdform` with `exec`, which gives a pre-filled `gnokey` command, or Adena through GnoConnect. Vote and Accept use `p/moul/txlink`. This doubles as the missing documentation for `mdform` (UX-5).
6. **Tags**: `crossing`, `gas`, `avl`, `testing`, `upgrade`, `faucet`, `gnokey`, `gnoweb` and so on, with tag pages and an "unanswered" queue.

### Stretch (pick 1-2)
- **Reputation as a public good**: `func Reputation(addr address) int` and `func TopAnswerers(n int)`. DAOs, Kourt-style courts and other realms can gate on it. This is the adoption hook.
- **Optional bounty**: lock GNOT on a question and pay it to the accepted answer. Keep it optional; don't lead with escrow, which is the crowded cluster.
- **"Ask about this realm" badge**: a one-line snippet any realm adds to its `Render()`. It pre-fills the realm's pkgpath as a tag.
- **AI grounding**: answers are already raw Markdown via gnoweb ("Ask AI" menu, sitemap shipped per #5769). Add a tiny gno-mcp tool or recipe, "search Cairnlight", so agents ground Gno answers in vetted content ([#5661](https://github.com/gnolang/gno/issues/5661) direction).
- **GEO scoreboard** (the open item in #5769): an off-chain script asks AI assistants the top-voted Cairnlight questions monthly, grades them against accepted answers, and posts scores on-chain.

### Seeding (decides user appeal)
Launch with **30-50 real Q&As** you write yourself, each citing docs or issues. Examples:
- "cannot cross-call non-crossing function": what `cur realm` means
- "How much `-gas-wanted`?"
- "`avl.Tree` vs map: why does storage cost explode?"
- "How do I 'upgrade' a realm?" (versioned paths and state handoff; [#5464](https://github.com/gnolang/gno/issues/5464) says this is undocumented)
- "Faucet not working: which network is live?" (onyx-1)
- "How do filetests work?"
- "Why does my `Render()` 404 on mainnet?"

An empty Q&A site is boards2's failure mode, so don't repeat it.

## 5. Architecture (Gno)

```
gno.land/p/<you>/errfp/v0      # pure package: Normalize(errText) string, Fingerprint(errText) string  ← reusable, importable
gno.land/r/<you>/cairnlight/v0    # the realm
  store.gno     questions/answers/votes in avl.Tree (seqid IDs), byTag, byErrFP, byAuthor indexes
  public.gno    Ask(cur realm, title, body, tags, errText string) / Answer(cur realm, qid, body, refs string)
                Vote(cur realm, postID, dir int) / Accept(cur realm, qid, aid) / Reputation(addr) int
  render.gno    Render(path): "" home | "q/<id>" | "tag/<t>" | "err/<fp>" | "u/<name>" | "unanswered"
                uses mdform for forms, txlink for buttons, md/mdtable for layout, pager for lists
  *_test.gno + filetests/   vote-once, accept-only-by-asker, fingerprint stability, size limits, spam limits
cli/cairnlight  (Go, ~30 LOC)   reads stderr, computes the same fingerprint, opens gnoweb URL
```

Design notes:
- Cap body size (about 4 KB) to keep storage costs sane. Long code goes in a referenced `p/` package.
- Never return mutable `avl.Tree` pointers. This is a known Gno pitfall per the [security guide](https://docs.gno.land/resources/gno-security-guide).
- Make the fingerprint normalizer a separate `p/` package so others can import it. That counts for adoption.

## 6. Three-week plan (deadline 2026-12-18 01:00 UTC)

| Days | Deliverable |
|---|---|
| 1-3 | `p/errfp` with tests. Realm storage, Ask/Answer/Vote/Accept, unit tests. Deploy to onyx-1. |
| 4-7 | `Render()` pages, mdform forms, txlink buttons. Test end-to-end in gnoweb with Adena. |
| 8-10 | Error index, tags, unanswered queue, users integration, rate limits, filetests. |
| 11-13 | Write the 30-50 seed Q&As. Build the `cairnlight why` CLI. |
| 14-16 | One stretch item: Reputation API plus the "ask about this realm" badge. |
| 17-19 | Post in the #gnome-tavern-hackathon Discord channel: "stuck? ask on Cairnlight". Answer real questions; these are real users. |
| 20-21 | README with screenshots and a deploy link. 3-min demo video. Submit early. |

**Demo video (3 min):** (1) A deploy fails with a crossing error. (2) Pipe it to `cairnlight why`, and the gnoweb page opens with an accepted answer linking to on-chain source. (3) Fix the code and deploy succeeds. (4) Ask a new question from gnoweb, someone answers, accept and upvote with no custom frontend. (5) Show `Reputation()` read by another realm. (6) Show real usage: N questions from M hackers.

## 7. Risks and honest caveats
- **"Isn't this boards2?"** Pre-empt it in the README with a table: forum vs. resolved Q&A, votes and accepted answers, error index, reputation API.
- **Cold start.** Mitigated by seeding and posting in the hackathon channel. Don't fake usage, since team-funded wallets don't count and are disqualifying.
- **Spam and sybil voting.** Requiring `r/sys/users` registration helps but isn't bulletproof. State that.
- **No guarantee of winning.** No past Gno hackathon winners are published (see section 9).

## 9. Verification results (2026-11-26)

### A. gnoweb forms: VERIFIED in the source and live on onyx-1
| Form type | How it works | Verified how | Use in Cairnlight |
|---|---|---|---|
| `<gno-form path="x">` (no `exec`) | Browser POSTs, then gnoweb sends `303` to `/r/realm:x?field=value`, then the realm's `Render()` reads the query and returns the page | Source: `gnoweb/handler_http.go` `Post()`. **Live:** POSTed to `onyx.testnets.gno.land/r/gnoland/coins`, got a `303` to `coins:balances?address=…&coin=ugnot`, and the follow-up returned the rendered balance. | **Search and paste-your-error**: free, instant, no wallet, no transaction |
| `<gno-form exec="Func">` (mdform supports `exec`) | Renders inputs plus a copy-paste `gnokey maketx call` command ("Full Security" and "Fast" modes), pre-filled with `-chainid`/`-remote` | Source: `gnoweb/markdown/ext_forms.go` and `components/ui/command.html`. **Live:** onyx action pages output `-remote "https://rpc.onyx.testnets.gno.land"`. | Ask, Answer, Vote, Accept: always works through `gnokey` |
| Browser-wallet signing | gnoweb emits GnoConnect tags; per official docs, the Actions tab calls functions "via a connected wallet such as Adena" | **Live:** onyx pages emit `gnoconnect:chainid=onyx-1` and `gnoconnect:rpc`. Docs: `docs/builders/getting-started.md`, `docs/resources/gnoconnect.md` | One-click writes for Adena users |

**Still needs a manual 5-minute test:** the Adena extension clicking through a txlink or Action on onyx-1. A headless container can't install a browser extension. Note that the GnoConnect spec's "Run Calls" section is still marked TODO. **Fallback is safe:** the `gnokey` command path is built into gnoweb and verified live.
→ Design consequence: the **lookup is the hero feature** (zero friction), and writes use txlinks plus the generated `gnokey` command.

### B. Reddit (Pain Miner and its Reddit archive source, Arctic Shift)
- Direct Reddit and the Reddit fallback were blocked or rate-limited from this environment, but **Arctic Shift worked**.
- **r/gnoland** (1 year): 25 posts, all official weekly updates or announcements, with 0-1 comments each. The only community question was *"What is topaz or gno?"*, which is itself network confusion.
- **r/golang**: 4 Gno mentions, none of them technical Q&A.
- **Pain Miner extraction** (r/golang, r/cosmosnetwork, r/solidity, r/web3, r/ethdev; 1 year, score ≥ 5): 47 posts, **none about Gno development**. Adjacent signals: wallet-safety fear in r/cosmosnetwork ("Has my wallet been compromised?", "Stolen Staked ATOM"), and "Pitfalls for writing Go with Claude Code / AI tools" (62 comments in r/golang).
- Some keyword searches returned HTTP 422 (archive timeouts), so this sweep isn't complete.
- **Reading:** Gno builder knowledge is **absent from Reddit and Hacker News** and lives in Discord. That supports UX-8 ("not indexed"). It also means Reddit can't measure demand; the Gno team's own audit is the primary evidence.

### C. Past Gno winners
- **None published anywhere:** checked the Gno blog index, Game of Realms Phase 1 (2023), the GopherCon 2024 challenges, grant reports and the hackerspace repo.
- The DoraHacks org page refused automated fetches (HTTP 405).
- **Best calibration available:** Game of Realms judged on *communication & collaboration, documentation quality, quality, UX, following contribution guidelines*. That matches this hackathon's weights, so invest in README, tests and polish, not feature count.
- Grants went to infrastructure and real-use teams (Teritori, Berty, Onbloc/Adena, Flippando), which favors useful ecosystem tools over gimmicks.

## 8. Runner-up ideas (and why they lost)
| Idea | Pain source | Why not #1 |
|---|---|---|
| "Imported-by" reverse-dependency index plus adoption leaderboard | [#5464](https://github.com/gnolang/gno/issues/5464): "no reverse index exists anywhere in the repo". The judges' own retention criterion needs it. | Must be an off-chain indexer; a realm can't read other packages' source, so the Gno component is weak. |
| Realm upgrade / state-handoff kit (`p/` package plus guide) | #5464 item 6, "not started" | Deep technically, but a weak demo and low user appeal (20%). |
| Gas-estimate helper | [#6276](https://github.com/gnolang/gno/issues/6276) | Belongs in core tooling (`gnokey`), not a realm. Core PRs already exist. |

Build Cairnlight, and cover runner-up 2 as seeded Q&A content ("How do I upgrade a realm?").
