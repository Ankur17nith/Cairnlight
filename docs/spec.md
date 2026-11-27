# Cairnlight v2: proven fixes for Gno, for humans and AI agents

> **Gno changes faster than anyone's knowledge.** The docs, Discord memory and AI models all go stale.
> Cairnlight is an on-chain registry of error→fix "cards". Each fix is an executable test that the
> **current Gno release re-proves**. Cairnlight can also show **what broke between releases**, and it serves
> **only proven fixes to AI coding agents**.

Built and checked on 2026-11-27 against `gnolang/gno` master (d825b6e, Nov 26), live onyx-1, and `gnoverse/gno-mcp` (Nov 23).

---

## 1. The pain, sharpened (with evidence)

v1 said "knowledge is siloed". The root cause is sharper: **Gno's API changes so fast that every knowledge
source, whether human docs, Discord answers or LLMs, goes stale, and the error messages don't tell you the fix.**

| # | Evidence | Source |
|---|---|---|
| P1 | **The `std` package is gone.** It is split into `chain`, `chain/runtime`, `chain/runtime/unsafe` and `chain/banker`. 0 example packages import `"std"`, while most older tutorials and LLM training data use `std.PrevRealm()` and `std.GetOrigCaller()`. | `gnovm/stdlibs/` (no `std/`), grep of `examples/` |
| P2 | **The crossing syntax changed again.** The VM now says `crossing() is reserved and deprecated` and expects `fn(cur, ...)` or `fn(cross(rlm), ...)`. | VM error templates (gnovm source) |
| P3 | **More breaking changes in 2026:** package name must match path (Jul), `v1.7.1` tx encoding ("upgrade your client"), `v1.8.0` MsgRun `MaxSend`, realm params with colons (Oct), and networks Test13 → Pearl → Topaz → Onyx plus mainnet. | r/gnoland weekly updates, gno-mcp `debug.md` |
| P4 | **Errors don't tell you the fix.** Old code gives `package std is not in std (…/stdlibs/std)` and `undefined: crossing (code=gnoTypeCheckError)`. | **Reproduced** with real `gno test`/`gno lint` (Appendix A) |
| P5 | **AI writes broken Gno.** An LLM-written first attempt at a fix used `runtime.OriginCaller()` / `runtime.PreviousRealm()` from memory. Neither exists, so it failed type-check (reproduced in Appendix A). The Gno team wants a "GEO scoreboard" grading AI answers ([#5769](https://github.com/gnolang/gno/issues/5769), open). r/golang "Pitfalls for writing Go with Claude Code / AI tools" drew 62 comments. | Appendix A, #5769, Pain Miner |
| P6 | **Error coverage gap.** The VM has **730 distinct error-message templates**. gno-mcp's debug guide (the official AI knowledge) maps about **25 signatures**, mostly tx/session/funding, not type-check or interrealm errors. | `poc/gnovm_error_templates.txt`, gno-mcp `skills/gno/references/debug.md` |
| P7 | **Docs go stale; upgrade guidance is "not started"; answers live in unindexed Discord.** | [UX-4](https://github.com/gnolang/gno/issues/5462), [UX-6 #5464](https://github.com/gnolang/gno/issues/5464), [UX-8 #5466](https://github.com/gnolang/gno/issues/5466) |
| P8 | **Hackathon winners must redeploy to mainnet** (retention prize) on a possibly different version. Nothing tells you what in your realm will break. | Hackathon rules |

**Who feels it:** every new Gno builder (including the 142 hackers right now), every AI coding agent writing Gno, and every builder upgrading a realm across releases.

## 2. What Cairnlight is (5 parts)

```
               ┌──────────────────────── off-chain ───────────────────────┐
 error text ─► │ cairnlight CLI ──► errfp (same code as on-chain pkg)          │
               │ cairnlight verify  ── runs `gno test` in sandbox ──┐          │
               │ cairnlight-mcp  (diagnose / search / scan / bench) │          │
               └───────────────▲───────────────────────────────┬┘──────────┘
                               │ reads (vm/qrender, qeval)       │ txs (Attest, PostCard…)
               ┌───────────────┴──────────────── on-chain (onyx-1) ▼────────┐
               │ p/<ns>/errfp/v0      normalize + fingerprint (pure, importable)
               │ r/<ns>/cairnlight/v0    cards, questions, attestations, drift,  │
               │                      reputation, bench results, Render()    │
               └──────────────────────────────────────────────────────────┘
                     ▲ gnoweb pages: humans, search engines, AI crawlers
```

### 2.1 `errfp`: error fingerprinting (the technical core)
- **Built from the VM's real error templates.** A generator walks the gnovm/gno.land source for message format strings (730 templates today) and compiles each into a matcher: `%d` becomes a number pattern, `%q`/`%s`/`%v` a generic value, and file paths, `:line:col`, addresses and pkgpaths are normalized.
- **Output:** a stable ID, `gno:<code>:<template-hash>`, using the structured `code=gnoTypeCheckError` when present. Examples:
  - `package std is not in std (…)` → `gno:stdlib-missing:std`
  - `undefined: crossing` → `gno:typecheck:undefined-ident:crossing`
- **One codebase, two runtimes.** Gno is Go, so the same `errfp` source compiles as a Go library (CLI/MCP) and deploys as `gno.land/p/<ns>/errfp/v0` (on-chain). This is a uniquely Gno-native trick that guarantees identical fingerprints everywhere.
- **Regeneration:** CI re-runs the generator on each Gno release, and new or removed templates show up as a diff (P3).

### 2.2 The Cairnlight realm: Fix Cards
A **Fix Card** holds:
- `fingerprints[]`
- `title`, `explanation`
- `broken.gno`, `fixed.gno`, `fix_test.gno` (each capped at 4 KB, stored on-chain)
- `content_hash` (sha256 over all files)
- `tags`, `author`
- `status` ∈ {draft, proven, stale, disputed}

Public API, using **verified current syntax** (`cur realm`, `cur.Previous().Address()`):
```go
func PostCard(cur realm, title, explain, broken, fixed, test, tags string) uint64
func Ask(cur realm, title, body, errText, tags string) uint64        // auto-fingerprints errText
func LinkCard(cur realm, questionID, cardID uint64)
func Attest(cur realm, cardID uint64, contentHash, gnoVersion string, reproduces, passes bool, gasUsed int64)
func Vote(cur realm, cardID uint64, up bool)
func Accept(cur realm, questionID, cardID uint64)                    // asker only
func SetTargetVersion(cur realm, gnoVersion string)                  // admin/DAO: the chain's current release
// read API for other realms / adoption:
func Reputation(addr address) int
func CardsFor(fingerprint string) []uint64
func Render(path string) string   // "", "err/<fp>", "card/<id>", "drift/<a>..<b>", "bench", "u/<name>", "search?q="
```
- **Storage:** `avl.Tree` indexes by fingerprint, tag, author and version. Getters never return mutable trees (security guide).
- **Identity:** names come from `r/sys/users.ResolveAddress`. Voting requires a registered name.
- **Events:** `chain.Emit("CardProven", "id", …)` so indexers and bots can subscribe.

### 2.3 Proof-of-Fix: the open verifier protocol
`cairnlight verify <cardID>` (anyone can run it; it's a GitHub Action template too):
1. Fetch the card through `vm/qrender`/`qeval` and check its `content_hash`.
2. Write `broken/` and `fixed/` into temporary modules.
3. **Check that broken reproduces:** run `gno lint`/`gno test` on `broken/`. The error's `errfp` must equal one of the card's fingerprints. This proves the card is really about that error.
4. **Check that fixed passes:** run `gno test` on `fixed/` with the card's test. Record pass and gas.
5. Send `Attest(card, hash, gnoVersion, reproduces, passes, gas)`.

A card becomes **proven** when ≥ k independent verifiers (default k = 2, excluding the author) attest `reproduces && passes` on the realm's `TargetVersion`. Verifiers earn reputation when they agree with the majority and lose it on contradicted attestations.

The PoC measured **about 1 second per `gno test`**, so 300 cards re-verify in minutes.

### 2.4 Drift engine: an executable changelog (P3, P7, P8)
- On each new Gno release, a CI job re-verifies every card and posts attestations for the new version.
- Cards that flip pass→fail or reproduce→not-reproduce are marked **stale** for that version.
- `Render("drift/v1.7.1..v1.8.0")` shows "these fixes stopped working" and "these errors appeared or vanished" (from the errfp template diff). **This is the upgrade guide UX-6 says was never written, generated automatically.**
- **`cairnlight scan <pkgpath>`:** pull a deployed realm's source (`vm/qfile`), run it under the target version, fingerprint every error, and link proven cards. In short: "your testnet realm will hit these 3 errors on mainnet, and here are the proven fixes."

### 2.5 AI layer
| Piece | What it does | Why it's not a gimmick |
|---|---|---|
| **cairnlight-mcp** (`cairnlight_diagnose`, `cairnlight_search`, `cairnlight_scan`, `cairnlight_verify`) | An agent's `gno test` fails, it calls `cairnlight_diagnose(stderr)`, and gets the fingerprint plus **only proven cards for the current version**, returned as structured data | Retrieval limited to execution-verified knowledge. It complements gno-mcp (which covers about 25 tx-level signatures) with the type-check and interrealm long tail. Upstream it as a gno-mcp tool for the **adoption** criterion. |
| **Repair loop** | Agent writes code, runs `gno test`, gets an error fingerprint, calls diagnose, applies the fix, retests (max N rounds) | The whole loop runs on real toolchain output, not LLM self-judgment |
| **AI draft cards** | For unanswered questions, an agent (on-chain address flagged `agent`) drafts a card **and runs the verifier on it before posting**. It stays `draft` until humans vote or accept and independent verifiers attest. | AI output is never trusted until executed. This fits gno-mcp's agent-identity work (#5661 T7). |
| **Cairnlight-Bench: an executable GEO scoreboard** (#5769) | Tasks are generated from proven cards (fix this so the test passes) plus spec-to-realm tasks. Models run **with and without** cairnlight-mcp. Score = pass@1 via `gno test`. Signed results go on-chain via `PostBenchRun(model, gnoVersion, passed, total, artifactsHash)` and render at `/bench`. | Answers the team's open question with **compile-and-test**, not LLM-as-judge. It also re-runs per release, so "model X regressed on v1.8 APIs" becomes visible. |

**Safety:** card text is untrusted. MCP returns it in data fields and never as instructions (gno-mcp's rule too). Snippets run only through `gno test`; GnoVM has no file, network or syscall access by design. Verifiers still use a container, timeouts and gas caps, and broken/fixed size limits stop resource abuse.

## 3. Why this can win

| Criterion | Cairnlight v2 |
|---|---|
| Technical quality (40%) | Template-derived fingerprinting, a multi-party attestation protocol with content hashing, version-drift tracking, an executable benchmark, and one errfp codebase that runs as both Go and Gno. Full filetests. |
| User appeal (20%) | Paste an error and get a *proven* fix, in gnoweb or right inside Claude Code or Cursor. Useful to every hacker this month and to every winner migrating to mainnet. |
| Creativity (20%) | "Knowledge that re-proves itself every release" doesn't exist on any chain. The executable changelog and the AI benchmark are both new. |
| Docs/demo (20%) | Demo numbers are real: errors fingerprinted, cards proven, drift between two versions, and model pass@1 with and without Cairnlight. |
| Retention | Gno releases every few weeks and each one creates new drift, so there's a reason to come back. Adoption: errfp imported by others, the gno-mcp tool, and `Reputation()` read by DAOs. |
| Uniqueness vs 22 builds | Ironclad (security rules) and OnyxSage (AI review) judge code quality; Cairnlight proves *fixes* and tracks *version drift*. No overlap with the escrow, tavern or MCP-hub clusters. |

## 4. Demo video (3 min)
1. Ask an AI agent to "write a tip jar realm". It writes `import "std"` and the test fails. (Real, Appendix A.)
2. The agent calls `cairnlight_diagnose`, gets fingerprint `gno:stdlib-missing:std` and a proven card ("std was split; use `cur.Previous().Address()`"), fixes it, and gets PASS.
3. gnoweb `/r/…/cairnlight:err/<fp>` shows the same card with "✅ proven on onyx-1 by 3 verifiers, gas 364k".
4. `/drift/v1.7.1..v1.8.0` shows cards that broke in the last release.
5. `/bench` shows models' pass@1 with and without Cairnlight (measured numbers only).
6. `cairnlight scan` on a testnet realm before its mainnet redeploy.

## 5. Scope: about 3 weeks (deadline Dec 18, 01:00 UTC)
| Tier | Content | Days |
|---|---|---|
| **MVP (must ship)** | `errfp` generator plus package (Go and Gno), realm (cards, ask, attest, vote, accept, Render pages, mux router, query search), `cairnlight verify` CLI, 40 seeded proven cards (std split, crossing, `cur.Previous()`, banker, avl, MaxSend, pkg-name rule…), deploy on onyx-1, filetests | 1-10 |
| **AI core** | cairnlight-mcp with diagnose and search, the repair-loop demo, a 20-task bench across 2 models with and without Cairnlight, on-chain results | 11-15 |
| **Stretch** | drift page across two versions (pin two gno commits), `cairnlight scan`, AI draft cards, upstream PR to gno-mcp | 16-19 |
| **Ship** | README, architecture diagram, demo video, post in the #gnome-tavern-hackathon Discord channel inviting verifiers and askers | 20-21 |

## 6. Risks (honest)
- **Scope is large.** Cut in order: AI draft cards, then scan, then drift. MVP plus diagnose plus bench is still a complete, winning story.
- **Bench cost:** it needs an LLM API key, so keep the task count small. Report only measured numbers. A no-improvement result still goes in the README.
- **Verifier collusion and sybils:** k-of-n plus reputation plus content-hash binding reduces this but doesn't solve it. Say so.
- **On-chain storage deposits** for snippets: 4 KB caps. Measure the deposit on onyx-1 early.
- **Generated fingerprints may over- or under-group errors.** Ship the template list and tests, and accept community "merge/split fingerprint" proposals.
- **Overlap perception with gno-mcp:** position it as a complement (proven community long-tail plus a benchmark) and offer the tool upstream.
- The DoraHacks build list may have grown since your CSV (the site blocks automated fetches), so re-check manually before submitting.

## Appendix A: proof of concept (real output, files in `poc/`)
Toolchain: `gno` built from gnolang/gno master d825b6e, `GNOROOT` pointed at the checkout.

| Variant | Code | Result |
|---|---|---|
| `broken/` | `import "std"`, `std.GetOrigCaller()`, `std.PrevRealm().Addr()`, `crossing()` | `package std is not in std (…/gnovm/stdlibs/std)`, FAIL [setup failed] |
| `broken2/` | modern imports, old `crossing()` | `gno lint`: `undefined: crossing (code=gnoTypeCheckError)` |
| first AI "fix" | `runtime.OriginCaller()`, `runtime.PreviousRealm()` | `undefined: runtime.OriginCaller (code=gnoTypeCheckError)` |
| `fixed/` | `import "chain/runtime/unsafe"`, `unsafe.OriginCaller()`, `func Tip(cur realm)`, `cur.Previous().Address()`, test calls `Tip(cross(cur))` | `--- PASS: TestTip`, `GAS: 364134`, about 1.2 s |

`gnovm_error_templates.txt`: 730 unique message templates extracted from the gnovm and gno.land sources (a rough extraction; the generator in 2.1 does it properly).
